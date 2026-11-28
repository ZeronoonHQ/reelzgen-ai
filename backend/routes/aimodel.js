// api/generate-ai-model.js
import { createClient } from '@supabase/supabase-js';
import axios from 'axios';
import FormData from 'form-data';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from "../config/supabase.js";

// Stability AI API configuration
const STABILITY_API_KEY = process.env.STABILITY_API_KEY;

// Stability AI v2beta endpoint
const STABILITY_API_ENDPOINT = 'https://api.stability.ai/v2beta/stable-image/generate/ultra';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        // Extract user ID from the request (assuming authenticated with Supabase)
        // const { user } = await supabase.auth.api.getUserByCookie(req);
        // if (!user) {
        //     return res.status(401).json({ error: 'Unauthorized' });
        // }

        // const userId = user.id;
        const {
            userId,
            prompt,
            negative_prompt = '',
            aspect_ratio = '1:1',
            seed = 0,
            style_preset = null
        } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        // Create initial database entry
        const modelId = uuidv4();
        const { data: model, error: insertError } = await supabase
            .from('ai_models')
            .insert({
                id: modelId,
                user_id: userId,
                prompt,
                negative_prompt,
                aspect_ratio,
                seed: seed || Math.floor(Math.random() * 4294967294),
                style_preset,
                status: 'processing'
            })
            .single();

        if (insertError) {
            console.error('Error creating model record:', insertError);
            return res.status(500).json({ error: 'Failed to create model record' });
        }

        // Return the model ID immediately, so frontend can show processing state
        res.status(200).json({
            success: true,
            modelId,
            message: 'AI model generation started'
        });

        // Begin async processing (after response is sent)
        generateImage(modelId, prompt, negative_prompt, aspect_ratio, seed, style_preset, userId)
            .catch(error => {
                console.error('Error in background image generation:', error);
                // Update the model status to failed
                supabase
                    .from('ai_models')
                    .update({ status: 'failed' })
                    .eq('id', modelId)
                    .then(() => {
                        console.log(`Updated model ${modelId} status to failed`);
                    });
            });

    } catch (error) {
        console.error('Error processing request:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}

async function generateImage(modelId, prompt, negative_prompt, aspect_ratio, seed, style_preset, userId) {
    try {
        // Create the form data object using axios's helper function
        let requestFormData = {};

        // Add all our parameters to the request object
        requestFormData.prompt = prompt;
        if (negative_prompt && negative_prompt.trim() !== '') {
            requestFormData.negative_prompt = negative_prompt;
        }
        if (aspect_ratio) {
            requestFormData.aspect_ratio = aspect_ratio;
        }
        if (seed && seed > 0) {
            requestFormData.seed = seed;
        }
        if (style_preset) {
            requestFormData.style_preset = style_preset;
        }
        requestFormData.output_format = 'png';

        console.log('Sending request to Stability AI with parameters:');
        console.log('- prompt:', prompt);
        console.log('- negative_prompt:', negative_prompt);
        console.log('- aspect_ratio:', aspect_ratio);
        console.log('- seed:', seed);
        console.log('- style_preset:', style_preset);
        console.log('Request payload:', requestFormData);

        // Use axios.postForm method which is designed specifically for form submissions
        const response = await axios.postForm(
            STABILITY_API_ENDPOINT,
            requestFormData,
            {
                headers: {
                    'Authorization': `Bearer ${STABILITY_API_KEY}`,
                    'Accept': 'application/json'
                }
            }
        );

        // Log the response structure to help debug
        console.log('API Response status:', response.status);
        console.log('API Response type:', typeof response.data);
        console.log('API Response structure:', JSON.stringify(response.data).slice(0, 500) + '...');

        let buffer;

        // The response appears to be in a different format than expected
        // Based on the logs, it's returning {image: "base64string"} instead of {artifacts: [{base64: "..."}]}
        if (response.data && response.data.image) {
            // Handle case where image is directly in the response
            console.log('Found image property in response');
            buffer = Buffer.from(response.data.image, 'base64');
        } else if (response.data && response.data.artifacts && response.data.artifacts.length > 0) {
            // Standard format with artifacts array (original expected format)
            console.log('Found artifacts in response');
            const base64Image = response.data.artifacts[0].base64;
            buffer = Buffer.from(base64Image, 'base64');
        } else if (Buffer.isBuffer(response.data)) {
            // Direct buffer response
            console.log('Response is already a buffer');
            buffer = response.data;
        } else {
            console.error('Could not find image data in response format:', Object.keys(response.data));
            throw new Error('No image data found in response');
        }

        console.log('Successfully extracted image data, buffer length:', buffer.length);

        // Check if the bucket exists and create it if it doesn't
        const bucketName = 'ai-models';
        const { data: buckets, error: bucketError } = await supabase
            .storage
            .listBuckets();

        if (bucketError) {
            console.error('Error fetching storage buckets:', bucketError);
            throw bucketError;
        }

        // Log available buckets
        console.log('Available storage buckets:', buckets.map(b => b.name));

        // Make sure the ai-models bucket exists
        const bucketExists = buckets.some(b => b.name === bucketName);

        if (!bucketExists) {
            console.log(`Bucket "${bucketName}" does not exist, creating it...`);

            try {
                const { error: createBucketError } = await supabase
                    .storage
                    .createBucket(bucketName, {
                        public: true, // Make bucket public
                        fileSizeLimit: 5242880 // 5MB limit
                    });

                if (createBucketError) {
                    console.error('Error creating bucket:', createBucketError);
                    throw createBucketError;
                }

                console.log(`Successfully created bucket "${bucketName}"`);
            } catch (err) {
                console.error('Failed to create bucket:', err);
                throw err;
            }
        }

        // Set up variables for image URLs
        let imagePublicUrl = '';
        let thumbnailPublicUrl = '';

        // Upload to Supabase Storage
        const folderPath = `${userId}`;
        const filename = `${folderPath}/${modelId}.png`;

        console.log(`Uploading image to ${bucketName}/${filename}`);

        try {
            const { error: uploadError } = await supabase.storage
                .from(bucketName)
                .upload(filename, buffer, {
                    contentType: 'image/png',
                    upsert: true
                });

            if (uploadError) {
                console.error('Error uploading image:', uploadError);
                throw uploadError;
            }

            console.log('Image uploaded successfully');

            // Get public URL for the uploaded image
            const { data: urlData } = supabase.storage
                .from(bucketName)
                .getPublicUrl(filename);

            if (!urlData || !urlData.publicUrl) {
                console.error('Failed to get public URL', urlData);
                throw new Error('Unable to get public URL for uploaded image');
            }

            imagePublicUrl = urlData.publicUrl;
            console.log('Image Public URL:', imagePublicUrl);

            // Create thumbnail for the gallery view
            const thumbnailFilename = `${folderPath}/${modelId}_thumb.png`;

            console.log(`Uploading thumbnail to ${bucketName}/${thumbnailFilename}`);

            const { error: thumbError } = await supabase.storage
                .from(bucketName)
                .upload(thumbnailFilename, buffer, {
                    contentType: 'image/png',
                    upsert: true
                });

            if (thumbError) {
                console.error('Error uploading thumbnail:', thumbError);
                throw thumbError;
            }

            console.log('Thumbnail uploaded successfully');

            const { data: thumbUrlData } = supabase.storage
                .from(bucketName)
                .getPublicUrl(thumbnailFilename);

            if (!thumbUrlData || !thumbUrlData.publicUrl) {
                console.error('Failed to get thumbnail URL', thumbUrlData);
                throw new Error('Unable to get public URL for thumbnail');
            }

            thumbnailPublicUrl = thumbUrlData.publicUrl;
            console.log('Thumbnail URL:', thumbnailPublicUrl);

            // Update the database record with the image URLs and completed status
            const { error: updateError } = await supabase
                .from('ai_models')
                .update({
                    image_url: imagePublicUrl,
                    thumbnail_url: thumbnailPublicUrl,
                    status: 'completed'
                })
                .eq('id', modelId);

            if (updateError) {
                console.error('Error updating database record:', updateError);
                throw updateError;
            }

            console.log(`Successfully updated database record for model ${modelId}`);
            console.log(`Image URL: ${imagePublicUrl}`);
            console.log(`Thumbnail URL: ${thumbnailPublicUrl}`);

            return true;
        } catch (storageError) {
            console.error('Storage operation failed:', storageError);
            throw storageError;
        }

    } catch (error) {
        console.error('Error generating image:', error);

        // Update status to failed
        await supabase
            .from('ai_models')
            .update({ status: 'failed' })
            .eq('id', modelId);
        throw error;
    }
}
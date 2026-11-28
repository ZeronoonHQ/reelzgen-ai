// productActorRoutes.js
import express from 'express';
import { supabase } from '../config/supabase.js';
import axios from 'axios';
import * as dotenv from 'dotenv';
import AWS from 'aws-sdk';
import { v4 as uuidv4 } from 'uuid';
import { optimizeScript } from '../utils/scriptOptimizer.js';

dotenv.config();

const router = express.Router();

const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

/**
 * Process a product actor request - generates a talking video
 * of an AI model holding a specific product
 */
export const generateProductActorVideo = async (req, res) => {
    try {
        const {
            userId,
            modelId,
            templateId,
            imageUrl, // The edited image with model holding product from ChatGPT
            productDescription,
            actorTalkContent, // What the actor should say
            actorActionSuggestion, // Optional action suggestions
            aiOptimizeScript = true, // New parameter with default value true
            videoDuration = 10 // Default video duration in seconds
        } = req.body;

        // Validate required fields
        if ((!modelId && !templateId) || !imageUrl || !actorTalkContent) {
            return res.status(400).json({
                error: 'Missing required parameters. Need model info, image, and talk content.'
            });
        }

        // Get info about the model/template being used
        let modelName, modelGender, modelType;

        if (templateId) {
            // Get template details
            const { data: template, error: templateError } = await supabase
                .from('model_templates')
                .select('*')
                .eq('id', templateId)
                .single();

            if (templateError || !template) {
                return res.status(404).json({ error: 'Template model not found' });
            }

            modelName = template.name;
            modelGender = template.gender || 'neutral';
            modelType = 'template';
        } else {
            // Get user model details
            const { data: model, error: modelError } = await supabase
                .from('ai_models')
                .select('*')
                .eq('id', modelId)
                .eq('user_id', userId)
                .single();

            if (modelError || !model) {
                return res.status(404).json({ error: 'AI model not found or unauthorized' });
            }

            modelName = model.name;
            modelGender = model.gender || 'neutral';
            modelType = 'custom';
        }

        // Optimize script if enabled
        let finalActorTalkContent = actorTalkContent;
        let scriptOptimized = false;

        if (aiOptimizeScript) {
            try {
                const charsPerSecond = 15; // Average speaking rate
                const maxCharCount = videoDuration * charsPerSecond;

                // If the script is longer than what fits in the video duration, optimize it
                if (actorTalkContent.length > maxCharCount) {
                    const optimizedScript = await optimizeScript(actorTalkContent, productDescription, maxCharCount);
                    finalActorTalkContent = optimizedScript || actorTalkContent; // Fallback to original if optimization fails
                    scriptOptimized = true;
                }
            } catch (optimizeError) {
                console.error('Error optimizing script:', optimizeError);
                // Continue with original script if optimization fails
            }
        }

        // Step 1: Create animation video using Kling API
        console.log('Generating talking video with Kling...');

        // Prepare the prompt for Kling
        const klingPrompt = actorActionSuggestion
            ? `Make the model speak and showcase the product naturally. ${actorActionSuggestion}`
            : 'Make the model speak and showcase the product naturally with appropriate head and hand movements';

        // Support for duration - Kling only supports 5 or 10 seconds
        const klingDuration = videoDuration <= 5 ? "5" : "10";

        // Make the request to Kling API
        const klingResponse = await axios.post(
            'https://api.aimlapi.com/v2/generate/video/kling/generation',
            {
                model: "kling-video/v1.6/pro/image-to-video",
                image_url: imageUrl,
                prompt: klingPrompt,
                duration: klingDuration,
                negative_prompt: "" // Optional - can be populated if needed
            },
            {
                headers: {
                    'Authorization': `Bearer ${process.env.AIMLAPI_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        // Extract the generation ID from Kling response
        const klingTaskId = klingResponse.data.id;

        console.log(`Kling generation task ID: ${klingTaskId}`);

        // Record the task in our database
        const { data: taskRecord, error: taskError } = await supabase
            .from('video_tasks')
            .insert({
                user_id: userId,
                model_id: templateId ? null : modelId,
                template_id: templateId || null,
                task_id: klingTaskId,
                prompt: klingPrompt,
                status: 'PENDING',
                is_template: !!templateId,
                task_type: 'product_actor',
                settings: {
                    productDescription,
                    actorTalkContent: finalActorTalkContent,
                    originalActorTalkContent: scriptOptimized ? actorTalkContent : null,
                    scriptOptimized,
                    actorActionSuggestion: actorActionSuggestion || null,
                    videoDuration
                }
            })
            .select()
            .single();

        console.log("We've inserted the data");
        console.log(taskRecord);

        if (taskError) {
            console.error('Error recording task:', taskError);
            return res.status(500).json({ error: 'Failed to record video task' });
        }

        // Return initial response to client
        res.status(200).json({
            message: 'Product actor video generation started',
            taskId: klingTaskId,
            recordId: taskRecord.id
        });

        // Continue processing asynchronously after responding to the client
        try {
            // Step 2: Poll Kling API until video is complete
            let klingOutput = null;
            let attemptCount = 0;
            const maxAttempts = 120; // 5 minutes with 5-second intervals

            console.log("Polling Kling API for results...");

            while (!klingOutput && attemptCount < maxAttempts) {
                await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 5 seconds between checks

                console.log("Checking Kling...");

                const klingStatusResponse = await axios.get(
                    `https://api.aimlapi.com/v2/generate/video/kling/generation?generation_id=${klingTaskId}`,
                    {
                        headers: {
                            'Authorization': `Bearer ${process.env.AIMLAPI_KEY}`
                        }
                    }
                );

                console.log(klingStatusResponse.data);
                console.log(`Kling status: ${klingStatusResponse.data.status}`);

                // Update the task status in our database
                const { error: updateError } = await supabase
                    .from('video_tasks')
                    .update({ status: klingStatusResponse.data.status.toUpperCase() })
                    .eq('id', taskRecord.id);

                if (updateError) {
                    console.error('Error updating task status:', updateError);
                }

                if (klingStatusResponse.data.status === 'completed') {
                    // Extract the video URL from status response
                    const videoUrl = klingStatusResponse.data.video.url;

                    if (videoUrl) {
                        klingOutput = videoUrl;
                        console.log(`Task successful, video URL: ${videoUrl}`);
                        break;
                    } else {
                        console.error('Task succeeded but no video URL found in output:', klingStatusResponse.data);
                    }
                } else if (klingStatusResponse.data.status === 'failed' ||
                    klingStatusResponse.data.status === 'rejected' ||
                    klingStatusResponse.data.status === 'error') {
                    // Update database with failure
                    await supabase
                        .from('video_tasks')
                        .update({
                            status: 'FAILED',
                            error_message: JSON.stringify(klingStatusResponse.data)
                        })
                        .eq('id', taskRecord.id);

                    console.error('Kling task failed:', klingStatusResponse.data);
                    return; // Exit the async function
                }

                attemptCount++;
            }

            if (!klingOutput) {
                // Timed out waiting for Kling
                await supabase
                    .from('video_tasks')
                    .update({
                        status: 'FAILED',
                        error_message: 'Timeout waiting for video generation'
                    })
                    .eq('id', taskRecord.id);

                console.error('Timed out waiting for Kling output');
                return; // Exit the async function
            }

            // Update database with processing status
            await supabase
                .from('video_tasks')
                .update({
                    status: 'PROCESSING',
                    video_url: klingOutput
                })
                .eq('id', taskRecord.id);

            // Step 3: Generate voice using ElevenLabs
            console.log('Generating voice with ElevenLabs...');

            console.log(process.env.ELEVENLABS_API_KEY);

            // Select appropriate voice based on model gender
            let voiceId = "XrExE9yKIg1WjnnlVkGX"; // Default voice (Rachel - female)

            if (modelGender.toLowerCase() === 'male') {
                voiceId = "XrExE9yKIg1WjnnlVkGX"; // Josh (male voice)
            } else if (modelGender.toLowerCase() === 'neutral') {
                voiceId = "XrExE9yKIg1WjnnlVkGX"; // Domi (neutral voice)
            }

            const voiceResponse = await axios.post(
                `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
                {
                    text: finalActorTalkContent,
                    model_id: "eleven_monolingual_v1",
                    voice_settings: {
                        stability: 0.5,
                        similarity_boost: 0.75
                    }
                },
                {
                    headers: {
                        'xi-api-key': process.env.ELEVENLABS_API_KEY,
                        'Content-Type': 'application/json',
                        'Accept': 'audio/mpeg'
                    },
                    responseType: 'arraybuffer'
                }
            );

            // Save audio file to temporary storage and get URL
            const audioBuffer = Buffer.from(voiceResponse.data);
            const audioFilename = `${Date.now()}-${userId}-audio.mp3`;

            // Upload audio to S3
            const audioUrl = await uploadToStorage(audioBuffer, audioFilename);

            // Step 4: Sync audio with video using Sync.so
            console.log('Synchronizing audio with Sync.so...');

            const syncResponse = await axios.post(
                "https://api.sync.so/v2/generate",
                {
                    model: "lipsync-1.9.0-beta",
                    options: {
                        output_format: "mp4"
                    },
                    input: [
                        {
                            type: "video",
                            url: klingOutput
                        },
                        {
                            type: "audio",
                            url: audioUrl
                        }
                    ]
                },
                {
                    headers: {
                        "x-api-key": process.env.SYNCSO_API_KEY,
                        "Content-Type": "application/json"
                    }
                }
            );

            const syncJobId = syncResponse.data.id;

            // Poll Sync.so until the job is complete
            let syncVideoUrl = null;
            let finalVideoUrl = null;
            attemptCount = 0;

            while (!syncVideoUrl && attemptCount < maxAttempts) {
                await new Promise(resolve => setTimeout(resolve, 5000));

                const syncStatusResponse = await axios.get(
                    `https://api.sync.so/v2/generate/${syncJobId}`,
                    {
                        headers: {
                            "x-api-key": process.env.SYNCSO_API_KEY
                        }
                    }
                );

                const syncStatus = syncStatusResponse.data;
                console.log(`Sync.so status: ${syncStatus.status}`);

                if (syncStatus.status === 'COMPLETED') {
                    syncVideoUrl = syncStatus.outputUrl;
                    break;
                } else if (syncStatus.status === 'FAILED' || syncStatus.status === 'REJECTED' || syncStatus.status === 'CANCELLED') {
                    // Update database with failure
                    await supabase
                        .from('video_tasks')
                        .update({
                            status: 'FAILED',
                            error_message: JSON.stringify(syncStatus)
                        })
                        .eq('id', taskRecord.id);

                    console.error('Sync.so job failed:', syncStatus);
                    return;
                }

                attemptCount++;
            }

            if (!syncVideoUrl) {
                // Timed out waiting for Sync.so
                await supabase
                    .from('video_tasks')
                    .update({
                        status: 'FAILED',
                        error_message: 'Timeout waiting for audio sync'
                    })
                    .eq('id', taskRecord.id);

                console.error('Timed out waiting for Sync.so output');
                return;
            }

            // Step 5: Upload the final video to S3 instead of using Sync.so URL directly
            console.log('Uploading final video to S3...');

            try {
                // Download video from Sync.so
                const videoResponse = await axios.get(syncVideoUrl, { responseType: 'arraybuffer' });
                const videoBuffer = Buffer.from(videoResponse.data);

                // Generate unique filename for the final video
                const finalVideoFilename = `product-actor-${uuidv4()}.mp4`;

                // Upload to S3
                finalVideoUrl = await uploadToStorage(videoBuffer, finalVideoFilename, 'video/mp4');

                console.log(`Final video uploaded to S3: ${finalVideoUrl}`);
            } catch (uploadError) {
                console.error('Error uploading final video to S3:', uploadError);

                // If upload fails, use the Sync.so URL as fallback
                finalVideoUrl = syncVideoUrl;
                console.log(`Using Sync.so URL as fallback: ${finalVideoUrl}`);
            }

            // Step 6: Save final video to creators collection
            console.log('Saving final product actor video...');

            const { data: creator, error: creatorError } = await supabase
                .from('creators')
                .insert([
                    {
                        user_id: userId,
                        video_url: finalVideoUrl,
                        thumbnail_url: imageUrl,
                        model_id: templateId ? null : modelId,
                        template_id: templateId || null,
                        prompt: productDescription,
                        created_at: new Date(),
                        settings: {
                            model: 'product_actor',
                            productDescription,
                            actorTalkContent: finalActorTalkContent,
                            originalActorTalkContent: scriptOptimized ? actorTalkContent : null,
                            scriptOptimized,
                            actorActionSuggestion: actorActionSuggestion || null,
                            isTemplate: !!templateId,
                            videoDuration
                        }
                    }
                ])
                .select();

            if (creatorError) {
                console.error('Error saving to creators:', creatorError);
            }

            // Update the task as completed
            await supabase
                .from('video_tasks')
                .update({
                    status: 'COMPLETED',
                    video_url: finalVideoUrl,
                    completed_at: new Date()
                })
                .eq('id', taskRecord.id);

            console.log('Product actor video generation completed successfully');

        } catch (processingError) {
            console.error('Error in async processing:', processingError);

            // Update database with error
            await supabase
                .from('video_tasks')
                .update({
                    status: 'FAILED',
                    error_message: processingError.toString()
                })
                .eq('id', taskRecord.id);
        }

    } catch (error) {
        console.error('Error generating product actor video:', error);
        return res.status(500).json({
            error: 'Failed to generate product actor video',
            details: error.message || error
        });
    }
};

// Helper function to upload file to storage (S3)
async function uploadToStorage(buffer, filename, contentType = 'audio/mpeg') {
    const params = {
        Bucket: process.env.S3_BUCKET,
        Key: filename,
        Body: buffer,
        ContentType: contentType
    };

    const uploaded = await s3.upload(params).promise();
    return uploaded.Location;
}

// Express route handler
router.post('/generate-product-actor', generateProductActorVideo);

export default router;
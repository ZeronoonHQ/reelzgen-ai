// server/controllers/slideshowController.js
import express from 'express';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { renderMediaOnLambda, getRenderProgress } from '@remotion/lambda/client';
import logger from '../utils/logger.js';
import { supabase } from '../config/supabase.js'

// Initialize S3 client
const s3 = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    }
});

// Leonardo API configuration
const leonardoApiKey = process.env.LEONARDO_API_KEY;
const leonardoBaseUrl = 'https://cloud.leonardo.ai/api/rest/v1';

// HeyGen API configuration
const heygenApiKey = process.env.HEYGEN_API_KEY;

// AWS Lambda configuration for Remotion
const remotionConfig = {
    region: process.env.AWS_REGION || 'us-east-1',
    functionName: process.env.REMOTION_FUNCTION_NAME || 'remotion-render-4-0-291-mem2048mb-disk2048mb-120sec',
    serveUrl: process.env.REMOTION_SERVE_URL
};

let renderId;
let bucketName;

/**
 * 1. Generate script using ChatGPT
 * @param {string} topic - User prompt for the slideshow
 * @param {string} title - Title of the slideshow
 * @returns {Promise<string>} - Generated script
 */
async function generateScript(topic, title) {
    try {
        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o',
                messages: [
                    {
                        role: 'system',
                        content: `You are an expert scriptwriter for an organic looking gen z ugc reel. Create engaging, factual narratives that flow naturally when spoken aloud.`
                    },
                    {
                        role: 'user',
                        content: `Write a short narration script for a fast-paced, under-1-minute slideshow titled "${title}", focused on ${topic}.

Keep it natural and organic looking, like you're casually explaining it to a friend.

Script should be around 30–45 seconds long when spoken.

Start with a hook to grab attention.

Then hit 4–5 key points quickly.

Wrap it up with a simple, relatable ending.

Use clear, conversational language—no fancy stuff.

Like a normal person making a reel, nothing professional

Add [SCENE BREAK] between each major part to show where the images should switch.

No extra notes or formatting—just the script with scene breaks.`
                    }
                ],
                temperature: 0.7,
                max_tokens: 1000
            },
            {
                headers: {
                    'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        return response.data.choices[0].message.content.trim();
    } catch (error) {
        logger.error('Error generating script:', error);
        throw new Error('Failed to generate script. Please try again.');
    }
}

/**
 * 2. Parse script into scenes
 * @param {string} script - The generated script with scene breaks
 * @returns {Array} - Array of scene objects with text and timing
 */
async function parseScriptIntoScenes(script) {
    // Split script by scene break markers
    const rawScenes = script.split('[SCENE BREAK]');

    // Clean up each scene text
    const scenes = rawScenes
        .map(scene => scene.trim())
        .filter(scene => scene.length > 0);

    // Calculate approximately how long each scene should be
    // Assuming average speaking rate of ~150 words per minute
    // and a total target of ~30 seconds
    const calculateDuration = (text) => {
        const wordCount = text.split(/\s+/).length;
        // Estimate: ~2.5 words per second (150 words/minute)
        return Math.max(3, Math.min(8, Math.ceil(wordCount / 2.5)));
    };

    // Create scene objects with timing
    let startTime = 0;
    const sceneObjects = [];

    for (const sceneText of scenes) {
        const duration = calculateDuration(sceneText);

        sceneObjects.push({
            caption: sceneText,
            startTime,
            duration
        });

        startTime += duration;
    }

    return sceneObjects;
}

/**
 * 3. Generate image prompts for each scene
 * @param {string} sceneText - The text for a scene
 * @param {boolean} isFirstScene - Whether this is the first scene
 * @returns {Promise<string>} - Generated image prompt
 */
async function generateImagePrompt(sceneText, isFirstScene) {
    try {
        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o',
                messages: [
                    {
                        role: 'system',
                        content: 'You create detailed image prompts for AI image generation based on text descriptions. Your prompts should be vivid and specific.'
                    },
                    {
                        role: 'user',
                        content: `Generate an image prompt for Leonardo AI based on this scene text: "${sceneText}".
            
            Requirements:
            1. Create a photoreal, ultra-realistic image prompt
            2. Include details about setting, mood, lighting, and composition
            3. ${isFirstScene ? '' : 'For consistency, avoid including people in the image'}
            3. ${isFirstScene ? 'If talking about a person, Try to show an ultra realistic person for visual illustraction' : ''}
            4. Keep it concise and focused
            5. Format: [adjectives] [subject] [details] [lighting] [style]
            
            Return only the image prompt text.`
                    }
                ],
                temperature: 0.7,
                max_tokens: 200
            },
            {
                headers: {
                    'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        return response.data.choices[0].message.content.trim();
    } catch (error) {
        logger.error('Error generating image prompt:', error);
        // Fallback prompt in case of error
        return isFirstScene
            ? `Photorealistic visualization of ${sceneText}, 8k, detailed`
            : `Photorealistic landscape or setting representing ${sceneText}, no people, 8k, detailed`;
    }
}

/**
 * 4. Generate images using Leonardo AI
 * @param {string} prompt - The image prompt
 * @returns {Promise<string>} - The URL of the generated image
 */
async function generateImage(prompt) {
    try {
        // First, initiate the generation
        const genResponse = await axios.post(
            `${leonardoBaseUrl}/generations`,
            {
                prompt,
                width: 720,
                height: 1280,
                alchemy: true,
                photoReal: true,
                photoRealVersion: 'v2',
                modelId: 'aa77f04e-3eec-4034-9c07-d0f619684628', // Leonardo Kino XL
                presetStyle: 'CINEMATIC',
                num_images: 1
            },
            {
                headers: {
                    'accept': 'application/json',
                    'content-type': 'application/json',
                    'authorization': `Bearer ${leonardoApiKey}`,
                }
            }
        );

        if (!genResponse.data || !genResponse.data.sdGenerationJob) {
            throw new Error('Invalid response from Leonardo AI');
        }

        const generationId = genResponse.data.sdGenerationJob.generationId;
        logger.info('Image generation started', { generationId });

        // Poll for completion
        let attempts = 0;
        const maxAttempts = 60;
        const pollingInterval = 5000; // 5 seconds

        while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, pollingInterval));

            const statusResponse = await axios.get(
                `${leonardoBaseUrl}/generations/${generationId}`,
                {
                    headers: {
                        'accept': 'application/json',
                        'authorization': `Bearer ${leonardoApiKey}`,
                    }
                }
            );

            const status = statusResponse.data.generations_by_pk.status;
            logger.info('Image generation status check', { generationId, status, attempt: attempts + 1 });

            if (status === 'COMPLETE') {
                const imageUrl = statusResponse.data.generations_by_pk.generated_images[0].url;

                // Download the image and upload to S3 for better control
                const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
                const s3Key = `narrated-slideshows/images/${uuidv4()}.png`;

                await s3.send(new PutObjectCommand({
                    Bucket: process.env.S3_BUCKET,
                    Key: s3Key,
                    Body: imageResponse.data,
                    ContentType: 'image/png',
                    CacheControl: 'max-age=31536000'
                }));

                return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;
            }

            if (status === 'FAILED') {
                throw new Error('Leonardo AI image generation failed');
            }

            attempts++;
        }

        throw new Error('Leonardo AI image generation timed out');
    } catch (error) {
        logger.error('Error generating image with Leonardo AI:', error);
        throw new Error('Failed to generate image. Please try again.');
    }
}

/**
 * 5. Generate talking avatar using HeyGen
 * @param {string} script - The full script to narrate
 * @param {string} avatarType - The type of avatar to use (default or female)
 * @param {string} slideshowId - The ID of the slideshow
 * @returns {Promise<string>} - The URL of the generated avatar video
 */
async function generateTalkingAvatar(script, avatarType, slideshowId) {
    // Development mode for testing
    const DEV_MODE = false;

    if (DEV_MODE) {
        logger.info('Using static test video for avatar in DEV_MODE', { slideshowId });

        // Use the provided video URL
        const staticVideoUrl = process.env.DEV_SAMPLE_AVATAR_URL;
        const testVideoKey = `test-assets/test-avatar-${slideshowId}.mp4`;

        try {
            // Download the video from the URL
            const videoResponse = await axios.get(staticVideoUrl, { responseType: 'arraybuffer' });

            // Upload to S3
            await s3.send(new PutObjectCommand({
                Bucket: process.env.S3_BUCKET,
                Key: testVideoKey,
                Body: videoResponse.data,
                ContentType: 'video/mp4',
                CacheControl: 'max-age=31536000'
            }));

            const s3VideoUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${testVideoKey}`;

            // Update database
            await supabase
                .from('narrated_slideshows')
                .update({
                    heygen_video_id: 'test_video_id',
                    heygen_status: 'completed',
                    avatar_url: s3VideoUrl
                })
                .eq('id', slideshowId);

            return s3VideoUrl;
        } catch (error) {
            logger.error('Error with test avatar video', error);
            // In case of error, return the original URL
            return staticVideoUrl;
        }
    }

    try {
        // Clean script for better avatar speaking
        const cleanedScript = script.replace(/\[.*?\]/g, '')
            .replace(/\s+/g, ' ')
            .trim();

        // Default avatar IDs - customize as needed
        // Using female avatar options for both for now, replace with actual IDs as needed
        const avatarId = avatarType === 'female' ? 'Briana_public_20240110' : 'Briana_public_20240110';
        const voiceId = avatarType === 'female' ? 'd9546fd289b744939b62f11b7fc71f55' : 'd9546fd289b744939b62f11b7fc71f55';

        // Generate video using HeyGen API
        const videoResponse = await axios.post(
            'https://api.heygen.com/v2/video/generate',
            {
                video_inputs: [
                    {
                        character: {
                            type: "avatar",
                            avatar_id: avatarId,
                            avatar_style: "closeUp"
                        },
                        voice: {
                            type: "text",
                            input_text: cleanedScript.substring(0, 2000), // Truncate if too long
                            voice_id: voiceId,
                            speed: 1.0
                        },
                        background: {
                            "type": "color",
                            "value": "#00FF00"  // Green screen background
                        }
                    }
                ],
                dimension: {
                    width: 1280,
                    height: 720
                },
                export_format: "mp4"
            },
            {
                headers: {
                    'X-Api-Key': heygenApiKey,
                    'Content-Type': 'application/json'
                }
            });

        const videoId = videoResponse.data.data.video_id;
        logger.info('Video generation started', { videoId, slideshowId });

        // Store the video ID in database
        await supabase
            .from('narrated_slideshows')
            .update({
                heygen_video_id: videoId,
                heygen_status: 'waiting'
            })
            .eq('id', slideshowId);

        // Poll for completion with timeout
        let attempts = 0;
        const maxAttempts = 60;
        const pollingInterval = 20000; // 20 seconds

        while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, pollingInterval));

            const statusResponse = await axios.get(
                `https://api.heygen.com/v1/video_status.get?video_id=${videoId}`,
                {
                    headers: {
                        'X-Api-Key': heygenApiKey
                    }
                }
            );

            const status = statusResponse.data.data.status;
            logger.info('Video status check', { videoId, status, attempt: attempts + 1 });

            if (status === 'completed') {
                const videoUrl = statusResponse.data.data.video_url;

                // Download and upload to S3 for better caching/control
                const videoResponse = await axios.get(videoUrl, { responseType: 'arraybuffer' });
                const s3Key = `narrated-slideshows/avatars/${slideshowId}/${uuidv4()}.mp4`;

                await s3.send(new PutObjectCommand({
                    Bucket: process.env.S3_BUCKET,
                    Key: s3Key,
                    Body: videoResponse.data,
                    ContentType: 'video/mp4',
                    CacheControl: 'max-age=31536000'
                }));

                const finalVideoUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;

                // Update database
                await supabase
                    .from('narrated_slideshows')
                    .update({
                        avatar_url: finalVideoUrl,
                        heygen_status: 'completed'
                    })
                    .eq('id', slideshowId);

                return finalVideoUrl;
            }

            if (status === 'failed') {
                throw new Error('HeyGen video generation failed');
            }

            attempts++;
        }

        throw new Error('HeyGen video generation timed out');
    } catch (error) {
        logger.error('Avatar generation error:', error);
        throw error;
    }
}

/**
 * 6. Render the slideshow with Remotion Lambda
 * @param {Object} slideshow - The slideshow data with scenes and avatar
 * @param {string} slideshowId - The ID of the slideshow record
 * @returns {Promise<Object>} - Information about the rendering job
 */
async function renderSlideshow(slideshow, slideshowId) {
    // Development mode for testing
    const DEV_MODE = false; // Set to true for development/testing

    if (DEV_MODE) {
        logger.info('Using static test video for final output in DEV_MODE', { slideshowId });

        // Use a static video URL for testing
        const staticVideoUrl = process.env.DEV_SAMPLE_OUTPUT_URL;

        try {
            // Update database with completed status
            await supabase
                .from('narrated_slideshows')
                .update({
                    status: 'completed',
                    output_url: staticVideoUrl,
                    remotion_render_id: 'dev_mode_render_id',
                    rendered_at: new Date().toISOString()
                })
                .eq('id', slideshowId);

            logger.info('DEV_MODE render completed', { slideshowId, outputUrl: staticVideoUrl });

            // Return a mock render result
            return {
                renderId: 'dev_mode_render_id',
                bucketName: process.env.REMOTION_BUCKET_NAME,
                outputUrl: staticVideoUrl
            };
        } catch (error) {
            logger.error('Error in DEV_MODE rendering', { slideshowId, error });
            throw error;
        }
    }

    try {
        logger.info('Starting Remotion rendering', { slideshowId });

        // Calculate total duration in frames (30fps)
        const fps = 30;
        let totalDuration = 0;

        if (slideshow.scenes && slideshow.scenes.length > 0) {
            const lastScene = slideshow.scenes[slideshow.scenes.length - 1];
            totalDuration = lastScene.startTime + lastScene.duration;
        } else {
            totalDuration = 30; // Default 30 seconds if no scenes
        }

        const durationInFrames = Math.ceil(totalDuration * fps);

        // const totalDurationInSeconds = calculateDuration(sampleSlideshow);
        const totalFrames = Math.ceil(totalDuration * fps);

        // Start rendering with Remotion Lambda
        const renderResult = await renderMediaOnLambda({
            region: remotionConfig.region,
            functionName: remotionConfig.functionName,
            serveUrl: remotionConfig.serveUrl,
            composition: 'SlideshowComposition',
            inputProps: { slideshow, explicitDurationInFrames: totalFrames },
            codec: 'h264',
            imageFormat: 'jpeg',
            framesPerLambda: 80,
            privacy: 'public',
            jpegQuality: 90,
            envVariables: {},
            framerate: fps,
            durationInFrames: totalFrames,
            outName: `slideshow-${slideshowId}.mp4`,
            chromiumOptions: {
                disableWebSecurity: true,
            },
            scale: 1,
            timeoutInMilliseconds: 300000, // 5 minutes
        });

        logger.info('Remotion rendering job created', {
            renderId: renderResult.renderId,
            bucketName: renderResult.bucketName
        });

        renderId = renderResult.renderId;
        bucketName = renderResult.bucketName;

        // Update the database with rendering information
        await supabase
            .from('narrated_slideshows')
            .update({
                remotion_render_id: renderResult.renderId,
                remotion_bucket: renderResult.bucketName,
                duration: totalDuration,
                status: 'processing'
            })
            .eq('id', slideshowId);

        return renderResult;
    } catch (error) {
        logger.error('Remotion rendering error:', error);

        // Update database with error
        await supabase
            .from('narrated_slideshows')
            .update({
                status: 'failed',
                error_message: error.message || 'Rendering failed'
            })
            .eq('id', slideshowId);

        throw error;
    }
}

/**
 * Main controller function to create a narrated slideshow
 */
async function createNarratedSlideshow(req, res) {
    const { title, prompt, userId, avatarType } = req.body;

    // Validate input
    if (!title || !prompt || !userId) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    let slideshowId;

    try {
        // 1. Create initial database record
        const { data: slideshow, error } = await supabase
            .from('narrated_slideshows')
            .insert({
                title,
                prompt,
                user_id: userId,
                avatar_type: avatarType || 'default',
                status: 'processing',
                created_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) throw error;

        slideshowId = slideshow.id;
        logger.info('Created slideshow record', { slideshowId });

        // Start the processing pipeline asynchronously
        processSlideshow(slideshowId, title, prompt, avatarType).catch(error => {
            logger.error('Error in slideshow processing pipeline', { slideshowId, error });
        });

        // Return immediately to client
        return res.status(200).json({
            success: true,
            message: 'Slideshow creation started',
            slideshowId
        });
    } catch (error) {
        logger.error('Error creating slideshow', error);

        // If we have a slideshow ID, update the record with error
        if (slideshowId) {
            await supabase
                .from('narrated_slideshows')
                .update({
                    status: 'failed',
                    error_message: error.message || 'Slideshow creation failed'
                })
                .eq('id', slideshowId);
        }

        return res.status(500).json({ error: error.message || 'Slideshow creation failed' });
    }
}

/**
 * Process the slideshow asynchronously after initial response to user
 */
async function processSlideshow(slideshowId, title, prompt, avatarType) {
    try {
        // Update database with processing status
        await supabase
            .from('narrated_slideshows')
            .update({
                status: 'processing',
                step: 'script_generation'
            })
            .eq('id', slideshowId);

        // 1. Generate script
        const script = await generateScript(prompt, title);
        logger.info('Script generated', { slideshowId, scriptLength: script.length });

        // 2. Parse script into scenes
        const scenes = await parseScriptIntoScenes(script);
        logger.info('Script parsed into scenes', { slideshowId, sceneCount: scenes.length });

        // Update database with script
        await supabase
            .from('narrated_slideshows')
            .update({
                script,
                step: 'image_generation'
            })
            .eq('id', slideshowId);

        // 3. Generate images for each scene
        for (let i = 0; i < scenes.length; i++) {
            const scene = scenes[i];

            // Generate image prompt
            const imagePrompt = await generateImagePrompt(scene.caption, i === 0);
            logger.info('Generated image prompt', { slideshowId, sceneIndex: i, imagePrompt });

            // Generate image
            const imageUrl = await generateImage(imagePrompt);
            logger.info('Generated image', { slideshowId, sceneIndex: i, imageUrl });

            // Add image URL to scene
            scenes[i].imageUrl = imageUrl;

            // Update progress in database
            await supabase
                .from('narrated_slideshows')
                .update({
                    progress: ((i + 1) / scenes.length) * 0.5, // 50% of progress is image generation
                    image_urls: scenes.map(s => s.imageUrl || null)
                })
                .eq('id', slideshowId);
        }

        // 4. Generate talking avatar
        await supabase
            .from('narrated_slideshows')
            .update({
                step: 'avatar_generation'
            })
            .eq('id', slideshowId);

        const avatarUrl = await generateTalkingAvatar(script, avatarType, slideshowId);
        logger.info('Avatar generated', { slideshowId, avatarUrl });

        // 5. Prepare slideshow data for Remotion
        const slideshow = {
            title,
            avatarUrl,
            audioUrl: '', // We'll use the audio from the avatar video
            scenes
        };

        // 6. Render with Remotion Lambda
        await supabase
            .from('narrated_slideshows')
            .update({
                step: 'video_rendering'
            })
            .eq('id', slideshowId);

        const renderResult = await renderSlideshow(slideshow, slideshowId);
        logger.info('Slideshow render job submitted', { slideshowId, renderId: renderResult.renderId });

        // Job is now being processed by Lambda, status will be updated by the status checker
    } catch (error) {
        logger.error('Error in slideshow processing pipeline', { slideshowId, error });

        // Update database with error
        await supabase
            .from('narrated_slideshows')
            .update({
                status: 'failed',
                error_message: error.message || 'Processing failed'
            })
            .eq('id', slideshowId);
    }
}


/**
 * Check the status of a slideshow
 */
async function getSlideshowStatus(req, res) {
    const { id } = req.params;
    // Development mode for testing
    const DEV_MODE = false; // Set to true for development/testing

    try {
        // First get the slideshow from database
        const { data: slideshow, error } = await supabase
            .from('narrated_slideshows')
            .select('*')
            .eq('id', id)
            .single();

        if (error) throw error;

        // If the slideshow is already completed or failed, return that status
        if (slideshow.status === 'completed' || slideshow.status === 'failed') {
            return res.json({
                status: slideshow.status,
                progress: 1.0,
                remotionStatus: 'complete',
                outputUrl: slideshow.output_url,
                error: slideshow.error_message
            });
        }

        // If we're in DEV_MODE and we've reached the video rendering step but don't have a result yet,
        // simulate completion after a short delay
        if (DEV_MODE && slideshow.step === 'video_rendering' && slideshow.remotion_render_id === 'dev_mode_render_id') {
            // Check if enough time has passed since the last update (simulate rendering time)
            const lastUpdate = new Date(slideshow.updated_at || slideshow.created_at);
            const timeSinceUpdate = Date.now() - lastUpdate.getTime();

            // If it's been more than 10 seconds since starting the render, mark as complete
            if (timeSinceUpdate > 10000) {
                const staticVideoUrl = process.env.DEV_SAMPLE_OUTPUT_URL;

                await supabase
                    .from('narrated_slideshows')
                    .update({
                        status: 'completed',
                        output_url: staticVideoUrl,
                        rendered_at: new Date().toISOString()
                    })
                    .eq('id', id);

                return res.json({
                    status: 'completed',
                    progress: 1.0,
                    remotionStatus: 'complete',
                    outputUrl: staticVideoUrl,
                    error: null
                });
            }

            // Still within the simulated rendering window
            return res.json({
                status: 'processing',
                progress: 0.7, // Arbitrary progress for DEV_MODE
                remotionStatus: 'rendering',
                error: null
            });
        }

        // If it's still in processing status, check with Remotion Lambda
        if (slideshow.status === 'processing' && slideshow.remotion_render_id) {
            try {
                // Skip actual Remotion check in DEV_MODE
                if (DEV_MODE) {
                    return res.json({
                        status: 'processing',
                        progress: 0.6, // Arbitrary progress for DEV_MODE
                        remotionStatus: 'rendering',
                        error: null
                    });
                }

                // Use the bucket stored in the database record if available, otherwise fall back to env variable
                const bucketName = process.env.REMOTION_BUCKET_NAME;

                // Check if we have a valid bucket name
                if (!bucketName) {
                    logger.warn('No bucket name available for render progress check', { slideshowId: id });
                    return res.json({
                        status: 'processing',
                        progress: slideshow.progress || 0,
                        remotionStatus: 'unknown',
                        error: null
                    });
                }

                // const bucketName = renderResult.bucketName

                const functionName = remotionConfig.functionName;

                const progress = await getRenderProgress({
                    renderId,
                    bucketName,
                    functionName,
                    region: "us-east-1"
                });

                // If rendering is done, update the database
                if (progress.done) {
                    await supabase
                        .from('narrated_slideshows')
                        .update({
                            status: 'completed',
                            output_url: progress.outputFile,
                            rendered_at: new Date().toISOString()
                        })
                        .eq('id', id);

                    return res.json({
                        status: 'completed',
                        progress: 1.0,
                        remotionStatus: 'complete',
                        outputUrl: progress.outputUrl,
                        error: null
                    });
                }

                // If there was a fatal error
                if (progress.fatalErrorEncountered) {
                    const errorMessage = progress.errors?.[0]?.message || 'Unknown rendering error';

                    await supabase
                        .from('narrated_slideshows')
                        .update({
                            status: 'failed',
                            error_message: errorMessage
                        })
                        .eq('id', id);

                    return res.json({
                        status: 'failed',
                        progress: progress.overallProgress,
                        remotionStatus: 'failed',
                        error: errorMessage
                    });
                }

                // Still processing
                return res.json({
                    status: 'processing',
                    progress: progress.overallProgress,
                    remotionStatus: progress.status,
                    error: null
                });
            } catch (renderError) {
                logger.error('Error checking Remotion render status', {
                    slideshowId: id,
                    error: renderError,
                    renderId: slideshow.remotion_render_id,
                    bucket: slideshow.remotion_bucket
                });

                // In DEV_MODE, simulate progress anyway
                if (DEV_MODE) {
                    return res.json({
                        status: 'processing',
                        progress: 0.5, // Arbitrary progress for DEV_MODE
                        remotionStatus: 'rendering',
                        error: null
                    });
                }

                // Still return the current status from database
                return res.json({
                    status: slideshow.status,
                    progress: slideshow.progress || 0,
                    remotionStatus: 'unknown',
                    error: null
                });
            }
        }

        // If it's in processing but hasn't reached rendering stage yet
        return res.json({
            status: 'processing',
            progress: slideshow.progress || 0,
            remotionStatus: slideshow.step || 'preparing',
            error: null
        });
    } catch (error) {
        logger.error('Error getting slideshow status', { slideshowId: id, error });
        return res.status(500).json({ error: error.message || 'Failed to get slideshow status' });
    }
}

/**
 * Get all slideshows for a user
 */
async function getUserSlideshows(req, res) {
    const { userId } = req.params;

    try {
        const { data, error } = await supabase
            .from('narrated_slideshows')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (error) throw error;

        return res.json(data);
    } catch (error) {
        logger.error('Error fetching user slideshows', { userId, error });
        return res.status(500).json({ error: error.message || 'Failed to fetch slideshows' });
    }
}

export {
    createNarratedSlideshow,
    getSlideshowStatus,
    getUserSlideshows
};
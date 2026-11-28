// services/remotionService.js
import { createClient } from '@supabase/supabase-js';
import axios from 'axios';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import AWS from 'aws-sdk';
import FormData from 'form-data';
import { fileURLToPath } from 'url';
import fs from 'fs-extra';
import { cleanScriptForAvatar, retryWithBackoff, updateSlideshowMetadata } from './slideshowHelpers.js';
import {getFunctions, renderMediaOnLambda, getRenderProgress} from '@remotion/lambda-client';

import { Buffer } from 'buffer';


// Get the directory name using ESM approach
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Environment variables
const openaiApiKey = process.env.OPENAI_API_KEY;
const stabilityApiKey = process.env.STABILITY_API_KEY;
const heygenApiKey = process.env.HEYGEN_API_KEY;
const remotionApiKey = process.env.REMOTION_API_KEY;
const remotionServeUrl = process.env.REMOTION_SERVE_URL; // Replace with your Remotion Lambda URL

// Initialize Supabase client
import { supabase } from '../config/supabase.js';

// Initialize AWS S3
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

// Temporary directory for file processing
const TEMP_DIR = path.join(__dirname, '../temp');
if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Add logger for consistent logging
const logger = {
    info: (message, data) => {
        console.log(`[REMOTION INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[REMOTION WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[REMOTION ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[REMOTION DEBUG] ${message}`, data || '');
    }
};

/**
 * Process slideshow with Remotion Lambda
 * @param {string} slideshowId - ID of the slideshow
 * @param {string} prompt - User prompt
 * @param {string} avatarType - Type of avatar
 */
async function processRemotionSlideshow(slideshowId, prompt, avatarType) {
    try {
        logger.info('Starting Remotion slideshow processing', { slideshowId, avatarType });

        // Step 1: Generate script using ChatGPT
        const script = await generateScript(prompt);
        logger.info('Script generated', { slideshowId, scriptLength: script.length });

        // Update database with the script
        await supabase
            .from('narrated_slideshows')
            .update({ script })
            .eq('id', slideshowId);

        // Step 2: Split script into scenes
        const scenes = splitScriptIntoScenes(script);
        logger.info('Script split into scenes', { slideshowId, sceneCount: scenes.length });

        // Step 3: Process each scene (generate images and store scene data)
        const sceneData = [];

        for (let i = 0; i < scenes.length; i++) {
            const scene = scenes[i];
            logger.info('Processing scene', { slideshowId, sceneIndex: i, sceneLength: scene.length });

            // Generate image prompt based on the scene content
            const imagePrompt = await generateImagePrompt(scene);

            // Generate image using Stability API
            const imageUrl = await generateImage(imagePrompt);
            logger.info('Image generated', { slideshowId, sceneIndex: i, imageUrl });

            // Calculate approximate timing (assuming ~3 words per second)
            const wordCount = scene.split(/\\s+/).length;
            const duration = Math.max(3, wordCount / 3); // Minimum 3 seconds per scene

            // Create scene record
            const sceneRecord = {
                slideshow_id: slideshowId,
                scene_order: i + 1,
                script_segment: scene,
                caption: scene,
                image_prompt: imagePrompt,
                image_url: imageUrl,
                start_time: sceneData.length > 0 ? sceneData[sceneData.length - 1].end_time : 0,
                end_time: (sceneData.length > 0 ? sceneData[sceneData.length - 1].end_time : 0) + duration
            };

            // Insert scene into database
            const { data: insertedScene, error } = await supabase
                .from('slideshow_scenes')
                .insert(sceneRecord)
                .select()
                .single();

            if (error) {
                logger.error('Error inserting scene', { slideshowId, sceneIndex: i, error });
                throw new Error('Failed to insert scene');
            }

            sceneData.push(insertedScene);
            logger.info('Scene processed and saved', { slideshowId, sceneIndex: i, sceneId: insertedScene.id });
        }

        try {
            // Step 4: Generate audio narration
            const audioUrl = await generateAudioNarration(script, slideshowId);
            logger.info('Audio narration generated', { slideshowId, audioUrl });

            // Step 5: Generate talking avatar video (optional - can be added to Remotion composition)
            let avatarVideoUrl = null;
            try {
                avatarVideoUrl = await generateTalkingAvatar(script, avatarType, slideshowId);
                logger.info('Avatar video generated', { slideshowId, avatarVideoUrl });
            } catch (avatarError) {
                logger.warn('Avatar generation failed, continuing without avatar', {
                    slideshowId,
                    error: avatarError.message
                });
                // We'll continue without the avatar
            }

            // Step 6: Create Remotion composition with all assets
            // Prepare Remotion input data
            const remotionInputData = {
                slideshow: {
                    id: slideshowId,
                    title: prompt.substring(0, 50), // Use truncated prompt as title
                    scenes: sceneData.map(scene => ({
                        imageUrl: scene.image_url,
                        caption: scene.caption,
                        startTime: scene.start_time,
                        endTime: scene.end_time,
                        duration: scene.end_time - scene.start_time
                    })),
                    audioUrl: audioUrl,
                    avatarUrl: avatarVideoUrl,
                    totalDuration: sceneData[sceneData.length - 1].end_time
                }
            };

            // Render with Remotion Lambda
            const outputUrl = await renderWithRemotionLambda(remotionInputData, slideshowId);
            logger.info('Remotion rendering completed', { slideshowId, outputUrl });

            // Step 7: Update database with the final video URL and status
            const totalDuration = sceneData[sceneData.length - 1].end_time;
            await supabase
                .from('narrated_slideshows')
                .update({
                    output_url: outputUrl,
                    status: 'completed',
                    duration: Math.ceil(totalDuration),
                    avatar_url: avatarVideoUrl,
                    audio_url: audioUrl,
                    error_message: null  // Clear any previous errors
                })
                .eq('id', slideshowId);

            logger.info('Slideshow processing completed successfully', { slideshowId });
        } catch (renderError) {
            // If rendering fails, we'll still try to salvage what we can
            logger.error(`Error in rendering for slideshow ${slideshowId}:`, renderError);

            // Update with error status
            await supabase
                .from('narrated_slideshows')
                .update({
                    status: 'failed',
                    error_message: `Rendering failed: ${renderError.message}`
                })
                .eq('id', slideshowId);

            throw renderError;
        }
    } catch (err) {
        logger.error(`Error processing slideshow ${slideshowId}:`, err);

        // Update status to failed
        try {
            await supabase
                .from('narrated_slideshows')
                .update({
                    status: 'failed',
                    error_message: `Processing failed: ${err.message}`
                })
                .eq('id', slideshowId);
        } catch (updateError) {
            logger.error(`Error updating failed status for slideshow ${slideshowId}:`, updateError);
        }

        // Re-throw the error for proper error handling upstream
        throw err;
    }
}

/**
 * Generate script using ChatGPT
 * @param {string} prompt - User prompt
 * @returns {Promise<string>} Generated script
 */
export async function generateScript(prompt) {
    try {
        logger.info('Generating conversational script', { prompt });

        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o',
                messages: [
                    {
                        role: 'system',
                        content: `You are a professional script writer for social media videos. 
                        
Create a conversational script for a narrated slideshow based on the user's prompt. The script should:

1. Sound natural and personal, like someone talking to their audience directly
2. Use first-person perspective and casual, engaging language
3. Avoid formal narration styles or phrases like "Narrator:" or "[Scene X]"
4. Flow naturally from one idea to the next without explicit scene breaks
5. Be divided into 3-5 logical segments that can be visualized as separate scenes
6. Each segment should be concise (2-3 sentences) and have a clear visual focus
7. Include casual transitions like "Now let's talk about..." or "What's amazing is..."
8. The entire script should be around 80-120 words

The final output should read like a personal story or social media post that someone would naturally record themselves saying.`
                    },
                    {
                        role: 'user',
                        content: `Create a conversational, personal-sounding script about: ${prompt}`
                    }
                ],
                temperature: 0.7,
                max_tokens: 500
            },
            {
                headers: {
                    'Authorization': `Bearer ${openaiApiKey}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const generatedScript = response.data.choices[0].message.content.trim();
        logger.info('Script generated successfully', { length: generatedScript.length });

        return generatedScript;
    } catch (err) {
        logger.error('Error generating script:', err);
        throw new Error('Failed to generate script');
    }
}

/**
 * Split script into scenes more naturally
 * @param {string} script - Full script
 * @returns {Array<string>} Array of scene texts
 */
export function splitScriptIntoScenes(script) {
    // First try to split by paragraph (preferred for natural flow)
    const paragraphs = script.split(/\n\n+/);
    if (paragraphs.length >= 4) {
        return paragraphs.filter(p => p.trim().length > 0);
    }

    // If script doesn't have paragraphs, try to split by natural sentence groupings
    const sentences = script.match(/[^.!?]+[.!?]+/g) || [];
    const scenes = [];
    let currentScene = '';
    let sentenceCount = 0;

    for (let i = 0; i < sentences.length; i++) {
        const sentence = sentences[i].trim();
        const isTransitionSentence = /^(So|Now|Let's|Moving on|Next|Then|What's|As you can see|That's why|This is how)/i.test(sentence);

        // Start a new scene if:
        // 1. We already have 2-3 sentences in the current scene, or
        // 2. This sentence appears to be a transition to a new topic
        if ((sentenceCount >= 2 && currentScene.length > 100) || (sentenceCount > 0 && isTransitionSentence)) {
            if (currentScene) {
                scenes.push(currentScene.trim());
                currentScene = sentence;
                sentenceCount = 1;
                continue;
            }
        }

        // Add sentence to current scene
        currentScene += (currentScene ? ' ' : '') + sentence;
        sentenceCount++;

        // If it's the last sentence, add as a scene
        if (i === sentences.length - 1 && currentScene) {
            scenes.push(currentScene.trim());
        }
    }

    // If we ended up with too few scenes, split the longer ones
    if (scenes.length < 4) {
        return redistributeScenes(scenes);
    }

    return scenes;
}

/**
 * Redistribute content to create more balanced scenes
 * @param {Array<string>} scenes - Initial scenes
 * @returns {Array<string>} Redistributed scenes
 */
function redistributeScenes(scenes) {
    const sentences = [];

    // Extract all sentences
    scenes.forEach(scene => {
        const scenesSentences = scene.match(/[^.!?]+[.!?]+/g) || [];
        sentences.push(...scenesSentences.map(s => s.trim()));
    });

    // Calculate target number of sentences per scene
    const targetScenesCount = Math.min(7, Math.max(5, Math.ceil(sentences.length / 2)));
    const sentencesPerScene = Math.ceil(sentences.length / targetScenesCount);

    // Create new scenes
    const newScenes = [];
    let currentScene = '';
    let currentCount = 0;

    sentences.forEach((sentence, index) => {
        currentScene += (currentScene ? ' ' : '') + sentence;
        currentCount++;

        const isLastSentence = index === sentences.length - 1;
        const sceneIsFull = currentCount >= sentencesPerScene;

        if (sceneIsFull || isLastSentence) {
            newScenes.push(currentScene);
            currentScene = '';
            currentCount = 0;
        }
    });

    return newScenes;
}

/**
 * Generate image prompt based on scene content
 * @param {string} sceneText - Text of the scene
 * @returns {Promise<string>} Image generation prompt
 */
export async function generateImagePrompt(scene, isFirstScene) {
    try {
        // For the first scene, we allow people to be in the image
        if (isFirstScene) {
            // Original prompt generation that might include people
            const response = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-4o',
                    messages: [
                        {
                            role: 'system',
                            content: 'You are an AI that generates image prompts for Stable Diffusion based on text descriptions. Output just the prompt, nothing else.'
                        },
                        {
                            role: 'user',
                            content: `Generate an image prompt for Stable Diffusion that captures the essence of this scene: "${scene}", very ultra realistic for a live story. Include details about setting, mood, lighting, but keep it concise.`
                        }
                    ],
                    max_tokens: 100
                },
                {
                    headers: {
                        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            return response.data.choices[0].message.content.trim();
        }
        // For subsequent scenes, explicitly exclude people
        else {
            const response = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-4o',
                    messages: [
                        {
                            role: 'system',
                            content: 'You are an AI that generates image prompts for Stable Diffusion based on text descriptions. Output just the prompt, nothing else.'
                        },
                        {
                            role: 'user',
                            content: `Generate an image prompt for Stable Diffusion that captures the essence of this scene: "${scene}". Include details about setting, mood, lighting`
                        }
                    ],
                    max_tokens: 100
                },
                {
                    headers: {
                        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            return response.data.choices[0].message.content.trim();
        }
    } catch (error) {
        logger.error('Error generating image prompt:', error);
        // Fallback prompt in case of error
        return isFirstScene
            ? `A beautiful scene depicting ${scene}`
            : `A beautiful landscape scene depicting ${scene}, no people`;
    }
}

export async function generateImage(imagePrompt) {
    try {

        // Create form data
        const formData = new FormData();
        formData.append('prompt', imagePrompt);
        formData.append('output_format', 'png');
        formData.append('aspect_ratio', '9:16');

        // Make the request with binary response type
        const response = await axios.post(
            'https://api.stability.ai/v2beta/stable-image/generate/ultra',
            formData,
            {
                validateStatus: undefined,
                responseType: 'arraybuffer',  // Important for binary data
                headers: {
                    'Authorization': `Bearer ${process.env.STABILITY_API_KEY}`,
                    'Accept': 'image/*'  // Request direct image bytes
                },
            }
        );

        // Check response status
        if (response.status !== 200) {
            // Convert buffer to string for error message
            const errorMessage = Buffer.from(response.data).toString();
            throw new Error(`API returned status code ${response.status}: ${errorMessage}`);
        }

        // response.data is already binary data
        const buffer = Buffer.from(response.data);
        const s3Key = `narrated-slideshows/images/${uuidv4()}.png`;

        const params = {
            Bucket: process.env.S3_BUCKET,
            Key: s3Key,
            Body: buffer,
            ContentType: 'image/png',
        };

        await s3.upload(params).promise();

        return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;
    } catch (err) {
        console.error('Error generating image:', err);
        throw new Error('Failed to generate image');
    }
}

/**
 * Generate audio narration using TTS API
 * @param {string} script - Full script
 * @param {string} slideshowId - ID of the slideshow
 * @returns {Promise<string>} URL of the generated audio
 */
async function generateAudioNarration(script, slideshowId) {
    try {
        logger.info('Generating audio narration', { slideshowId });

        // Clean script for better TTS
        const cleanedScript = cleanScriptForAvatar(script);

        // Use OpenAI's TTS API for high-quality narration
        const response = await axios.post(
            'https://api.openai.com/v1/audio/speech',
            {
                model: 'tts-1-hd',
                input: cleanedScript,
                voice: 'echo', // Use a clear, professional voice
                response_format: 'mp3'
            },
            {
                headers: {
                    'Authorization': `Bearer ${openaiApiKey}`,
                    'Content-Type': 'application/json'
                },
                responseType: 'arraybuffer'
            }
        );

        // Upload the audio to S3
        const s3Key = `narrated-slideshows/audio/${slideshowId}/${uuidv4()}.mp3`;

        const params = {
            Bucket: process.env.S3_BUCKET,
            Key: s3Key,
            Body: response.data,
            ContentType: 'audio/mpeg'
        };

        await s3.upload(params).promise();

        // Return the public URL
        const audioUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;
        logger.info('Audio generation completed', { slideshowId, audioUrl });

        return audioUrl;
    } catch (err) {
        logger.error('Error generating audio narration:', err);
        throw new Error('Failed to generate audio narration');
    }
}

/**
 * Generate talking avatar video using HeyGen API
 * @param {string} script - Full script
 * @param {string} avatarType - Type of avatar
 * @param {string} slideshowId - ID of the slideshow
 * @returns {Promise<string>} URL of the generated avatar video
 */
async function generateTalkingAvatar(script, avatarType, slideshowId) {
    try {
        logger.info('Generating talking avatar', { avatarType, slideshowId });

        // Default avatar IDs based on type
        const avatarId = avatarType === 'female' ? 'Sophie_public' : 'Sophie_public';
        const voiceId = avatarType === 'female' ? 'c430ac49505d4e598f21dc320347f7ca' : '1bd001e7e50f421d891986aad5158bc8';

        // Clean script for better avatar speaking
        const cleanedScript = cleanScriptForAvatar(script);

        // If script is too long, truncate it
        const finalScript = cleanedScript.length > 2000
            ? cleanedScript.substring(0, 1950) + '...'
            : cleanedScript;

        // Generate video using the HeyGen API with retries
        const videoResponse = await retryWithBackoff(
            async () => {
                return await axios.post(
                    'https://api.heygen.com/v2/video/generate',
                    {
                        video_inputs: [
                            {
                                character: {
                                    type: "avatar",
                                    avatar_id: avatarId,
                                    avatar_style: "normal"
                                },
                                voice: {
                                    type: "text",
                                    input_text: finalScript,
                                    voice_id: voiceId,
                                    speed: 1.0
                                }
                            }
                        ],
                        dimension: {
                            width: 1280,
                            height: 720
                        }
                    },
                    {
                        headers: {
                            'X-Api-Key': heygenApiKey,
                            'Content-Type': 'application/json'
                        }
                    }
                );
            },
            {
                maxRetries: 3,
                description: 'HeyGen video generation'
            }
        );

        const videoId = videoResponse.data.data.video_id;
        logger.info('Video generation started', { videoId, slideshowId });

        // Store the video ID in the database for later retrieval
        await updateSlideshowMetadata(slideshowId, {
            heygen_video_id: videoId,
            heygen_status: 'waiting'
        });

        // Instead of waiting for completion (which might timeout),
        // we'll check a few times and then return a placeholder.
        // The background processor will update it later.
        let videoUrl = null;
        let attempts = 0;
        const maxAttempts = 5;

        while (attempts < maxAttempts) {
            try {
                await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds

                const statusResponse = await axios.get(
                    `https://api.heygen.com/v1/video_status.get?video_id=${videoId}`,
                    {
                        headers: {
                            'X-Api-Key': heygenApiKey
                        }
                    }
                );

                const status = statusResponse.data.data.status;
                logger.info('Video generation status check', { videoId, slideshowId, status, attempt: attempts + 1 });

                if (status === 'completed') {
                    videoUrl = statusResponse.data.data.video_url;

                    // Download and upload to S3 for better reliability
                    const videoResponse = await axios.get(videoUrl, { responseType: 'arraybuffer' });
                    const s3Key = `narrated-slideshows/avatars/${slideshowId}/${uuidv4()}.mp4`;

                    const params = {
                        Bucket: process.env.S3_BUCKET,
                        Key: s3Key,
                        Body: videoResponse.data,
                        ContentType: 'video/mp4'
                    };

                    await s3.upload(params).promise();
                    const finalVideoUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;

                    // Update database with the video URL
                    await updateSlideshowMetadata(slideshowId, {
                        heygen_status: 'completed',
                        avatar_url: finalVideoUrl
                    });

                    return finalVideoUrl;
                }

                if (status === 'failed') {
                    throw new Error('HeyGen video generation failed');
                }

                attempts++;
            } catch (error) {
                logger.error('Error checking video status', { videoId, slideshowId, error, attempt: attempts + 1 });
                attempts++;
            }
        }

        // If we get here, we've run out of attempts but the video isn't ready yet
        // We'll let the background processor handle it later
        logger.warn('Video generation still in progress, will be handled by background processor', { videoId, slideshowId });

        // Return placeholder and let background processor update it later
        return null;
    } catch (err) {
        logger.error('Error generating talking avatar:', err);
        throw new Error('Failed to generate talking avatar');
    }
}

export async function renderWithRemotionLambda(inputData, contentId, type = 'slideshow') {
    if (type === 'broll') {
        return renderBrollWithRemotionLambda(inputData, contentId);
    } else {
        return renderSlideshowWithRemotionLambda(inputData, contentId);
    }
}

/**
 * Render the slideshow using Remotion Lambda
 * @param {Object} inputData - Input data for Remotion
 * @param {string} slideshowId - ID of the slideshow
 * @returns {Promise<string>} URL of the rendered video
 */
// async function renderWithRemotionLambda(inputData, slideshowId) {
//     try {
//         logger.info('Starting Remotion Lambda rendering', { slideshowId });
//
//         // Create a composition configuration
//         const composition = {
//             id: `slideshow-${slideshowId}`,
//             width: 1920,
//             height: 1080,
//             fps: 30,
//             durationInFrames: Math.ceil(inputData.slideshow.totalDuration * 30), // 30fps
//             props: inputData
//         };
//
//         // Prepare request to Remotion Lambda
//         const response = await axios.post(
//             `${remotionServeUrl}/api/render`,
//             {
//                 composition,
//                 serveUrl: remotionServeUrl,
//                 codec: 'h264',
//                 imageFormat: 'jpeg',
//                 crf: 23,
//                 envVariables: {
//                     SLIDESHOW_ID: slideshowId
//                 }
//             },
//             {
//                 headers: {
//                     'Authorization': `Bearer ${remotionApiKey}`,
//                     'Content-Type': 'application/json'
//                 }
//             }
//         );
//
//         const renderId = response.data.id;
//         logger.info('Remotion rendering job started', { slideshowId, renderId });
//
//         // Poll for completion
//         let status = 'queued';
//         let outputUrl = null;
//
//         while (status !== 'done' && status !== 'error') {
//             await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
//
//             const statusResponse = await axios.get(
//                 `${remotionServeUrl}/api/render/${renderId}`,
//                 {
//                     headers: {
//                         'Authorization': `Bearer ${remotionApiKey}`
//                     }
//                 }
//             );
//
//             status = statusResponse.data.status;
//             logger.info('Remotion rendering status', { slideshowId, renderId, status });
//
//             // Update progress in database for user feedback
//             await updateSlideshowMetadata(slideshowId, {
//                 remotion_status: status,
//                 remotion_progress: statusResponse.data.progress || 0
//             });
//
//             if (status === 'done') {
//                 outputUrl = statusResponse.data.outputUrl;
//
//                 // Download and re-upload to S3 for better control and persistence
//                 const videoResponse = await axios.get(outputUrl, { responseType: 'arraybuffer' });
//                 const s3Key = `narrated-slideshows/${slideshowId}/${uuidv4()}-final.mp4`;
//
//                 const params = {
//                     Bucket: process.env.S3_BUCKET,
//                     Key: s3Key,
//                     Body: videoResponse.data,
//                     ContentType: 'video/mp4'
//                 };
//
//                 await s3.upload(params).promise();
//                 const finalUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;
//
//                 logger.info('Remotion rendering completed and uploaded', { slideshowId, finalUrl });
//                 return finalUrl;
//             }
//
//             if (status === 'error') {
//                 throw new Error(`Remotion rendering failed: ${statusResponse.data.error || 'Unknown error'}`);
//             }
//         }
//
//         throw new Error('Remotion rendering failed to complete');
//     } catch (err) {
//         logger.error('Error with Remotion Lambda rendering:', err);
//         throw new Error(`Failed to render with Remotion: ${err.message}`);
//     }
// }

/**
 * Process broll voiceover with Remotion Lambda
 * @param {string} taskId - ID of the task
 * @param {string} videoUrl - URL of the source video
 * @param {string} audioUrl - URL of the generated audio
 * @param {string} script - Voiceover script
 * @param {string} title - Title of the video
 * @returns {Promise<string>} URL of the rendered video
 */

async function processBrollVoiceover(taskId, videoUrl, audioUrl, script, title = 'Broll + Voiceover') {
    try {
        logger.info('Starting broll voiceover processing', { taskId });

        // Prepare Remotion input data
        const remotionInputData = {
            broll: {
                id: taskId,
                title: title,
                videoUrl: videoUrl,
                audioUrl: audioUrl,
                script: script,
                showCaption: false // Can be toggled if needed
            }
        };

        // Render with Remotion Lambda
        const outputUrl = await renderBrollWithRemotionLambda(remotionInputData, taskId);
        logger.info('Broll rendering completed', { taskId, outputUrl });

        return outputUrl;
    } catch (err) {
        logger.error(`Error processing broll voiceover ${taskId}:`, err);
        throw err;
    }
}

/**
 * Render broll video with Remotion Lambda
 * @param {Object} inputData - Input data for Remotion
 * @param {string} brollId - ID of the broll task
 * @returns {Promise<string>} URL of the rendered video
 */
async function renderBrollWithRemotionLambda(inputData, brollId) {
    try {
        logger.info('Starting Broll Remotion Lambda rendering', { brollId });

        // Import the Remotion Lambda client
        const { renderMediaOnLambda, getRenderProgress } = await import('@remotion/lambda-client');

        // Calculate video duration from input data if available
        const videoDuration = inputData.broll?.duration || 30;

        // Use the official SDK
        const functionName = process.env.REMOTION_FUNCTION_NAME || "remotion-render-4-0-291-mem2048mb-disk2048mb-120sec";

        const { renderId, bucketName } = await renderMediaOnLambda({
            region: 'us-east-1',
            functionName,
            serveUrl: remotionServeUrl,
            composition: 'broll', // Use the exact name as defined in your React code
            inputProps: {
                ...inputData,
                broll: {
                    ...inputData.broll,
                    duration: videoDuration // Make sure duration is passed as a prop
                }
            },
            codec: 'h264',
            imageFormat: 'jpeg',
            maxRetries: 1,
            framesPerLambda: 20,
            privacy: 'public',
            durationInFrames: Math.ceil(videoDuration * 30), // Set duration here as well
        });

        console.log(inputData)
        console.log(videoDuration)

        logger.info('Broll Remotion rendering job started', { brollId, renderId });

        // Poll for completion
        let attempts = 0;
        const maxAttempts = 60; // 5 minutes with 5 second intervals

        while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 5000));
            attempts++;

            const progress = await getRenderProgress({
                renderId,
                bucketName,
                functionName,
                region: 'us-east-1',
            });

            logger.info('Broll Remotion rendering status', {
                brollId,
                renderId,
                progress: progress.overallProgress,
                done: progress.done
            });

            // Update progress in database
            await supabase
                .from('broll_voiceovers')
                .update({
                    remotion_status: progress.done ? 'done' : 'rendering',
                    remotion_progress: progress.overallProgress * 100 || 0
                })
                .eq('id', brollId);

            if (progress.done) {
                const outputUrl = progress.outputUrl || progress.outputFile;
                logger.info('Broll Remotion rendering completed', { brollId, outputUrl });

                return outputUrl;
            }

            if (progress.fatalErrorEncountered) {
                throw new Error(`Broll Remotion rendering failed: ${JSON.stringify(progress.errors)}`);
            }
        }

        throw new Error('Broll Remotion rendering timed out');
    } catch (err) {
        logger.error('Error with Broll Remotion Lambda rendering:', err);
        throw new Error(`Failed to render Broll with Remotion: ${err.message}`);
    }
}

/**
 * Render slideshow with Remotion Lambda (your existing implementation)
 * @param {Object} inputData - Input data for Remotion
 * @param {string} slideshowId - ID of the slideshow
 * @returns {Promise<string>} URL of the rendered video
 */
async function renderSlideshowWithRemotionLambda(inputData, slideshowId) {
    try {
        logger.info('Starting Slideshow Remotion Lambda rendering', { slideshowId });

        // Create a composition configuration
        const composition = {
            id: `slideshow-${slideshowId}`,
            width: 1920,
            height: 1080,
            fps: 30,
            durationInFrames: Math.ceil(inputData.slideshow.totalDuration * 30), // 30fps
            props: inputData
        };

        // Prepare request to Remotion Lambda
        const response = await axios.post(
            `${remotionServeUrl}/api/render`,
            {
                composition,
                serveUrl: remotionServeUrl,
                codec: 'h264',
                imageFormat: 'jpeg',
                crf: 23,
                envVariables: {
                    SLIDESHOW_ID: slideshowId
                }
            },
            {
                headers: {
                    'Authorization': `Bearer ${remotionApiKey}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const renderId = response.data.id;
        logger.info('Slideshow Remotion rendering job started', { slideshowId, renderId });

        // Poll for completion
        let status = 'queued';
        let outputUrl = null;

        while (status !== 'done' && status !== 'error') {
            await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds

            const statusResponse = await axios.get(
                `${remotionServeUrl}/api/render/${renderId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${remotionApiKey}`
                    }
                }
            );

            status = statusResponse.data.status;
            logger.info('Slideshow Remotion rendering status', { slideshowId, renderId, status });

            // Update progress in database for user feedback
            await updateSlideshowMetadata(slideshowId, {
                remotion_status: status,
                remotion_progress: statusResponse.data.progress || 0
            });

            if (status === 'done') {
                outputUrl = statusResponse.data.outputUrl;

                // Download and re-upload to S3 for better control and persistence
                const videoResponse = await axios.get(outputUrl, { responseType: 'arraybuffer' });
                const s3Key = `narrated-slideshows/${slideshowId}/${uuidv4()}-final.mp4`;

                const params = {
                    Bucket: process.env.S3_BUCKET,
                    Key: s3Key,
                    Body: videoResponse.data,
                    ContentType: 'video/mp4'
                };

                await s3.upload(params).promise();
                const finalUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;

                logger.info('Slideshow Remotion rendering completed and uploaded', { slideshowId, finalUrl });
                return finalUrl;
            }

            if (status === 'error') {
                throw new Error(`Slideshow Remotion rendering failed: ${statusResponse.data.error || 'Unknown error'}`);
            }
        }

        throw new Error('Slideshow Remotion rendering failed to complete');
    } catch (err) {
        logger.error('Error with Slideshow Remotion Lambda rendering:', err);
        throw new Error(`Failed to render Slideshow with Remotion: ${err.message}`);
    }
}

async function processBrollTask(taskId) {
    try {
        logger.info('Processing broll task', { taskId });

        // Fetch the task details
        const { data: task, error: fetchError } = await supabase
            .from('broll_voiceovers')
            .select('*')
            .eq('id', taskId)
            .single();

        if (fetchError || !task) {
            logger.error('Error fetching task:', fetchError);
            throw new Error('Failed to fetch task');
        }

        // Step 1: Generate the audio voiceover
        logger.info('Generating audio voiceover', { taskId });

        // Get voice details
        const { data: voiceData, error: voiceError } = await supabase
            .from('voice_options')
            .select('*')
            .eq('id', task.voice_id)
            .single();

        if (voiceError || !voiceData) {
            logger.error('Error fetching voice details:', voiceError);
            throw new Error('Failed to fetch voice details');
        }

        // Create audio with Eleven Labs
        const audioResponse = await axios.post(
            `https://api.elevenlabs.io/v1/text-to-speech/${voiceData.provider_voice_id}`,
            {
                text: task.script,
                model_id: "eleven_monolingual_v1",
                voice_settings: {
                    stability: voiceData.stability || 0.5,
                    similarity_boost: voiceData.similarity_boost || 0.75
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

        // Upload the audio to S3
        const s3Key = `broll/${task.user_id}/${taskId}/audio.mp3`;
        const audioS3Params = {
            Bucket: process.env.S3_BUCKET,
            Key: s3Key,
            Body: audioResponse.data,
            ContentType: 'audio/mpeg'
        };

        const audioS3Response = await s3.upload(audioS3Params).promise();
        const audioUrl = audioS3Response.Location;
        logger.info('Audio voiceover generated and uploaded', { taskId, audioUrl });

        // Update database with audio URL
        await supabase
            .from('broll_voiceovers')
            .update({
                audio_url: audioUrl
            })
            .eq('id', taskId);

        // Step 2: Create Remotion composition with video and audio
        logger.info('Creating Remotion composition', { taskId });

        // Use the dedicated broll Remotion function
        const outputUrl = await processBrollVoiceover(
            taskId,
            task.video_url,
            audioUrl,
            task.script,
            task.title
        );

        logger.info('Broll processing completed', { taskId, outputUrl });

        // Step 3: Update database with the final video URL and status
        await supabase
            .from('broll_voiceovers')
            .update({
                output_url: outputUrl,
                status: 'completed',
                error_message: null  // Clear any previous errors
            })
            .eq('id', taskId);

        logger.info('Broll processing completed successfully', { taskId });
        return outputUrl;
    } catch (err) {
        logger.error(`Error processing broll task ${taskId}:`, err);

        // Update status to failed
        try {
            await supabase
                .from('broll_voiceovers')
                .update({
                    status: 'failed',
                    error_message: `Processing failed: ${err.message}`
                })
                .eq('id', taskId);
        } catch (updateError) {
            logger.error(`Error updating failed status for task ${taskId}:`, updateError);
        }

        // Re-throw the error for proper error handling upstream
        throw err;
    }
}

export {
    processRemotionSlideshow,
    processBrollVoiceover,
    processBrollTask,
    renderBrollWithRemotionLambda,
    renderSlideshowWithRemotionLambda
};
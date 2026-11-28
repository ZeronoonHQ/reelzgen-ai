// services/slideshowService.js
import { createClient } from '@supabase/supabase-js';
import axios from 'axios';
// import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { v4 as uuidv4 } from 'uuid';
import AWS from 'aws-sdk';
import ffmpeg from 'fluent-ffmpeg';
import FormData from 'form-data';
import { fileURLToPath } from 'url';
import fs from 'fs-extra';

// Get the directory name using ESM approach
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure promisify for exec
const execPromise = promisify(exec);

const openaiApiKey = process.env.OPENAI_API_KEY;
const stabilityApiKey = process.env.STABILITY_API_KEY;
const heygenApiKey = process.env.HEYGEN_API_KEY;

// Initialize Supabase client
import {supabase} from '../config/supabase.js'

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

// Add this near the top of your slideshowService.js file
const logger = {
    info: (message, data) => {
        console.log(`[SLIDESHOW INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[SLIDESHOW WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[SLIDESHOW ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[SLIDESHOW DEBUG] ${message}`, data || '');
    }
};

/**
 * Clean script for better avatar speaking
 * @param {string} script - Original script
 * @returns {string} Cleaned script
 */
function cleanScriptForAvatar(script) {
    if (!script) {
        return '';
    }

    // Remove any special formatting that might confuse the API
    let cleanedScript = script
        // Remove scene markers
        .replace(/\[Scene \d+:.*?\]/g, '')
        .replace(/\[Visual:.*?\]/g, '')
        .replace(/Narrator: /g, '')
        // Remove extra quotes
        .replace(/"{2,}/g, '"')
        .replace(/"{2,}/g, '"')
        // Normalize spacing
        .replace(/\s+/g, ' ')
        .trim();

    // Break long scripts into smaller chunks if needed
    if (cleanedScript.length > 800) {
        // Split by sentences but preserve them together
        const sentences = cleanedScript.match(/[^.!?]+[.!?]+/g) || [];
        cleanedScript = sentences.join(' ');
    }

    // If script is too long for HeyGen (over 2000 chars), truncate it
    if (cleanedScript.length > 2000) {
        const sentences = cleanedScript.match(/[^.!?]+[.!?]+/g) || [];
        let shortenedScript = '';

        for (const sentence of sentences) {
            if ((shortenedScript.length + sentence.length) < 1950) {
                shortenedScript += sentence + ' ';
            } else {
                break;
            }
        }

        cleanedScript = shortenedScript.trim();
        logger.warn('Script was too long and has been truncated', {
            originalLength: script.length,
            truncatedLength: cleanedScript.length
        });
    }

    return cleanedScript;
}

/**
 * Helper function to clean up temporary files
 * @param {Array<string>} imagePaths - Array of image paths to clean up
 * @param {Array<string>} otherFiles - Array of other files/dirs to clean up
 */
function cleanupTempFiles(imagePaths, otherFiles = []) {
    // Clean up image files
    for (const path of imagePaths) {
        try {
            if (fs.existsSync(path)) {
                fs.unlinkSync(path);
            }
        } catch (e) {
            logger.error(`Failed to delete temp image ${path}:`, e);
        }
    }

    // Clean up other files/directories
    for (const item of otherFiles) {
        try {
            if (fs.existsSync(item)) {
                if (fs.lstatSync(item).isDirectory()) {
                    // This is a simple approach; for production, consider using fs-extra
                    const files = fs.readdirSync(item);
                    for (const file of files) {
                        const filePath = path.join(item, file);
                        if (fs.lstatSync(filePath).isFile()) {
                            fs.unlinkSync(filePath);
                        }
                    }
                    fs.rmdirSync(item);
                } else {
                    fs.unlinkSync(item);
                }
            }
        } catch (e) {
            logger.error(`Failed to delete temp file ${item}:`, e);
        }
    }
}


/**
 * Modified process slideshow function that includes these changes
 */
async function processSlideshow(slideshowId, prompt, avatarType) {
    try {
        logger.info('Starting slideshow processing', { slideshowId, avatarType });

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
            const wordCount = scene.split(/\s+/).length;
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
            // Step 4: Generate talking avatar video using HeyGen API
            // Pass slideshowId as a parameter to the function
            const avatarVideoUrl = await generateTalkingAvatar(script, avatarType, slideshowId);
            logger.info('Avatar video generated', { slideshowId, avatarVideoUrl });

            // Step 5: Create slideshow video from images and captions (using fixed method)
            const slideshowVideoPath = await createSlideshowVideo(sceneData);
            logger.info('Slideshow video created', { slideshowId, slideshowVideoPath });

            // Step 6: Composite avatar and slideshow video
            const finalVideoPath = await compositeVideos(slideshowVideoPath, avatarVideoUrl);
            logger.info('Videos composited', { slideshowId, finalVideoPath });

            // Step 7: Upload final video to S3
            const s3Key = `narrated-slideshows/${slideshowId}/${uuidv4()}.mp4`;
            const outputUrl = await uploadToS3(finalVideoPath, s3Key);
            logger.info('Final video uploaded', { slideshowId, outputUrl });

            // Step 8: Update database with the final video URL and status
            const totalDuration = sceneData[sceneData.length - 1].end_time;
            await supabase
                .from('narrated_slideshows')
                .update({
                    output_url: outputUrl,
                    status: 'completed',
                    duration: Math.ceil(totalDuration),
                    avatar_url: avatarVideoUrl,  // Store avatar URL separately for future use
                    error_message: null  // Clear any previous errors
                })
                .eq('id', slideshowId);

            // Clean up temporary files
            try {
                fs.unlinkSync(slideshowVideoPath);
                fs.unlinkSync(finalVideoPath);
            } catch (cleanupError) {
                logger.error('Error cleaning up temp files', { slideshowId, error: cleanupError });
                // Non-fatal error, continue execution
            }

            logger.info('Slideshow processing completed successfully', { slideshowId });
        } catch (avatarError) {
            // If avatar generation fails, we can still create a slideshow without the avatar
            logger.error('Avatar generation failed, continuing with slideshow only', {
                slideshowId,
                error: avatarError.message
            });

            // Create and upload slideshow without avatar
            const slideshowVideoPath = await createSlideshowVideo(sceneData);
            logger.info('Slideshow video created (without avatar)', { slideshowId, slideshowVideoPath });

            // Upload slideshow directly
            const s3Key = `narrated-slideshows/${slideshowId}/${uuidv4()}.mp4`;
            const outputUrl = await uploadToS3(slideshowVideoPath, s3Key);
            logger.info('Slideshow uploaded (without avatar)', { slideshowId, outputUrl });

            // Update database with the video URL and status
            const totalDuration = sceneData[sceneData.length - 1].end_time;
            await supabase
                .from('narrated_slideshows')
                .update({
                    output_url: outputUrl,
                    status: 'completed',
                    duration: Math.ceil(totalDuration),
                    avatar_error: 'Avatar generation is still in progress and will be added when ready.'
                })
                .eq('id', slideshowId);

            // Clean up temporary file
            try {
                fs.unlinkSync(slideshowVideoPath);
            } catch (cleanupError) {
                logger.error('Error cleaning up temp file', { slideshowId, error: cleanupError });
                // Non-fatal error, continue execution
            }

            logger.info('Slideshow processing completed without avatar', { slideshowId });
        }
    } catch (err) {
        logger.error(`Error processing slideshow ${slideshowId}:`, err);

        // Determine if the slideshow has scenes that can be salvaged
        try {
            const { data: scenes } = await supabase
                .from('slideshow_scenes')
                .select('*')
                .eq('slideshow_id', slideshowId)
                .order('scene_order', { ascending: true });

            if (scenes && scenes.length > 0) {
                // We have scenes, so we can try to salvage the slideshow
                logger.info('Attempting to salvage slideshow with existing scenes', {
                    slideshowId,
                    sceneCount: scenes.length
                });

                // Create slideshow from existing scenes
                const slideshowVideoPath = await createSlideshowVideo(scenes);
                const s3Key = `narrated-slideshows/${slideshowId}/${uuidv4()}-salvaged.mp4`;
                const outputUrl = await uploadToS3(slideshowVideoPath, s3Key);

                // Update with salvaged video
                await supabase
                    .from('narrated_slideshows')
                    .update({
                        output_url: outputUrl,
                        status: 'completed',
                        duration: Math.ceil(scenes[scenes.length - 1].end_time),
                        error_message: 'Some errors occurred during processing, but a basic slideshow was created.'
                    })
                    .eq('id', slideshowId);

                try {
                    fs.unlinkSync(slideshowVideoPath);
                } catch (cleanupError) {
                    logger.error('Error cleaning up temp file during salvage', { slideshowId, error: cleanupError });
                }

                logger.info('Slideshow salvaged with basic version', { slideshowId, outputUrl });
            } else {
                // No scenes to salvage, mark as failed
                updateSlideshowStatus(slideshowId, 'failed');
            }
        } catch (salvageError) {
            logger.error('Error salvaging slideshow', { slideshowId, error: salvageError });
            updateSlideshowStatus(slideshowId, 'failed');
        }

        // Re-throw the error for proper error handling upstream
        throw err;
    }
}

/**
 * Update slideshow status
 * @param {string} slideshowId - ID of the slideshow
 * @param {string} status - New status
 */
async function updateSlideshowStatus(slideshowId, status) {
    await supabase
        .from('narrated_slideshows')
        .update({ status })
        .eq('id', slideshowId);
}

/**
 * Generate script using ChatGPT
 * @param {string} prompt - User prompt
 * @returns {Promise<string>} Generated script
 */
/**
 * Generate a conversational script using ChatGPT
 * @param {string} prompt - User prompt
 * @returns {Promise<string>} Generated script
 */
/**
 * Generate a conversational script using ChatGPT
 * @param {string} prompt - User prompt
 * @returns {Promise<string>} Generated script
 */
async function generateScript(prompt) {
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
5. Be divided into 5-7 logical segments that can be visualized as separate scenes
6. Each segment should be concise (2-3 sentences) and have a clear visual focus
7. Include casual transitions like "Now let's talk about..." or "What's amazing is..."
8. The entire script should be around 100-150 words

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
function splitScriptIntoScenes(script) {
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
async function generateImagePrompt(sceneText) {
    try {
        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o',
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert at creating image generation prompts. For the given scene text, create a detailed visual prompt that would work well with AI image generation. Focus on visual elements, style, mood, and composition. Keep the prompt concise (25-40 words) but descriptive, it must include that the iamges must look extra realistic, like a live experience.'
                    },
                    {
                        role: 'user',
                        content: `Create an ultra realistic image generation prompt for this scene: ${sceneText}`
                    }
                ],
                temperature: 0.7,
                max_tokens: 100
            },
            {
                headers: {
                    'Authorization': `Bearer ${openaiApiKey}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        return response.data.choices[0].message.content.trim();
    } catch (err) {
        console.error('Error generating image prompt:', err);
        throw new Error('Failed to generate image prompt');
    }
}

/**
 * Generate image using Stability API
 * @param {string} imagePrompt - Prompt for image generation
 * @returns {Promise<string>} URL of the generated image
 */
async function generateImage(imagePrompt) {
    try {
        const response = await axios.post(
            'https://api.stability.ai/v2beta/stable-image/generate/ultra',
            {
                text_prompts: [
                    {
                        text: imagePrompt,
                        weight: 1
                    }
                ],
                cfg_scale: 7,
                height: 1024,
                width: 1024,
                samples: 1,
                steps: 30
            },
            {
                headers: {
                    'Authorization': `Bearer ${stabilityApiKey}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                responseType: 'json'
            }
        );

        // Get the base64 image from the response
        const base64Image = response.data.artifacts[0].base64;

        // Upload the image to S3
        const buffer = Buffer.from(base64Image, 'base64');
        const s3Key = `narrated-slideshows/images/${uuidv4()}.png`;

        const params = {
            Bucket: process.env.S3_BUCKET,
            Key: s3Key,
            Body: buffer,
            ContentType: 'image/png',
            // ACL: 'public-read'
        };

        await s3.upload(params).promise();

        // Return the public URL
        return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;
    } catch (err) {
        console.error('Error generating image:', err);
        throw new Error('Failed to generate image');
    }
}

/**
 * Generate talking avatar video using HeyGen API with improved timeout handling
 * @param {string} script - Full script
 * @param {string} avatarType - Type of avatar
 * @param {string} slideshowId - ID of the slideshow (added as parameter)
 * @returns {Promise<string>} URL of the generated avatar video
 */
async function generateTalkingAvatar(script, avatarType, slideshowId) {
    try {
        logger.info('Generating talking avatar', { avatarType, slideshowId });

        // Default avatar IDs
        const avatarId = avatarType === 'female' ? 'Abigail_expressive_2024112501' : 'Abigail_expressive_2024112501';
        const voiceId = avatarType === 'female' ? 'c430ac49505d4e598f21dc320347f7ca' : 'c430ac49505d4e598f21dc320347f7ca';

        // Generate video using the v2 endpoint
        logger.info('Calling HeyGen v2 video generation API');
        const videoResponse = await axios.post(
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
                            input_text: script,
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

        const videoId = videoResponse.data.data.video_id;
        logger.info('Video generation started', { videoId, slideshowId });

        // Store the video ID in the database for later retrieval
        // This way, even if the current process times out, we can check the status later
        await updateSlideshowMetadata(slideshowId, {
            heygen_video_id: videoId,
            heygen_status: 'waiting'
        });

        // Attempt to wait for video completion with an extended timeout
        const result = await waitForVideoCompletion(videoId, slideshowId, 10 * 60 * 3000); // 10 minutes max wait

        if (result.completed && result.videoUrl) {
            // Video completed successfully within the timeout
            return await processAndUploadVideo(result.videoUrl);
        } else {
            // Video is still processing, but we'll continue with just the slideshow for now
            // The next refresh or background job can check if the video is ready
            logger.warn('Video still processing after timeout, continuing without avatar', { videoId, slideshowId });
            throw new Error('Video generation is taking longer than expected. The slideshow will update automatically when ready.');
        }
    } catch (err) {
        logger.error('Error generating talking avatar:', err);
        throw new Error('Failed to generate talking avatar');
    }
}

/**
 * Wait for video completion with timeout
 * @param {string} videoId - HeyGen video ID
 * @param {string} slideshowId - Slideshow ID for database updates
 * @param {number} maxWaitTime - Maximum wait time in milliseconds
 * @returns {Promise<{completed: boolean, videoUrl: string|null}>} Result object
 */
async function waitForVideoCompletion(videoId, slideshowId, maxWaitTime) {
    const startTime = Date.now();
    let videoUrl = null;

    // Check status in increasing intervals to reduce API calls
    const checkIntervals = [3000, 5000, 10000, 15000, 20000]; // 3s, 5s, 10s, 15s, then 20s between checks
    let intervalIndex = 0;

    while (Date.now() - startTime < maxWaitTime) {
        try {
            const statusResponse = await axios.get(
                `https://api.heygen.com/v1/video_status.get?video_id=${videoId}`,
                {
                    headers: {
                        'X-Api-Key': heygenApiKey
                    }
                }
            );

            const status = statusResponse.data.data.status;
            logger.info('Video generation status', {
                videoId,
                slideshowId,
                status,
                elapsedTime: Math.round((Date.now() - startTime)/1000) + 's'
            });

            // Store status in database for tracking
            await updateSlideshowMetadata(slideshowId, { heygen_status: status });

            if (status === 'completed') {
                videoUrl = statusResponse.data.data.video_url;
                return { completed: true, videoUrl };
            }

            if (status === 'failed') {
                logger.error('Video generation failed', { videoId, slideshowId });
                return { completed: false, videoUrl: null };
            }

            // Choose next interval
            const waitTime = checkIntervals[Math.min(intervalIndex, checkIntervals.length - 1)];
            intervalIndex++;

            // Wait before next check
            await new Promise(resolve => setTimeout(resolve, waitTime));
        } catch (error) {
            logger.error('Error checking video status', { videoId, slideshowId, error });
            await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10s on error
        }
    }

    // Timeout reached
    return { completed: false, videoUrl: null };
}

/**
 * Process and upload completed video
 * @param {string} videoUrl - URL of the generated video
 * @returns {Promise<string>} S3 URL of the processed video
 */
async function processAndUploadVideo(videoUrl) {
    logger.info('Downloading generated video', { videoUrl });
    const videoResponse = await axios.get(videoUrl, { responseType: 'arraybuffer' });
    const videoPath = path.join(TEMP_DIR, `${uuidv4()}-avatar.mp4`);
    fs.writeFileSync(videoPath, videoResponse.data);

    // Upload the video to S3
    const s3Key = `narrated-slideshows/avatars/${uuidv4()}.mp4`;
    logger.info('Uploading video to S3', { s3Key });

    const params = {
        Bucket: process.env.S3_BUCKET,
        Key: s3Key,
        Body: fs.createReadStream(videoPath),
        ContentType: 'video/mp4'
    };

    await s3.upload(params).promise();

    // Clean up temp file
    fs.unlinkSync(videoPath);

    logger.info('Avatar video upload complete');
    return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;
}

/**
 * Update slideshow metadata for tracking
 * @param {string} slideshowId - Slideshow ID
 * @param {Object} metadata - Metadata to update
 */
async function updateSlideshowMetadata(slideshowId, metadata) {
    try {
        await supabase
            .from('narrated_slideshows')
            .update(metadata)
            .eq('id', slideshowId);
    } catch (error) {
        logger.error('Error updating slideshow metadata', { slideshowId, error });
    }
}

/**
 * Create slideshow video from images and captions
 * @param {Array<Object>} scenes - Array of scene data
 * @returns {Promise<string>} Path to the generated video file
 */
/**
 * Create slideshow video from images and captions
 * @param {Array<Object>} scenes - Array of scene data
 * @returns {Promise<string>} Path to the generated video file
 */
async function createSlideshowVideo(scenes) {
    const outputPath = path.join(TEMP_DIR, `${uuidv4()}-slideshow.mp4`);
    const tempImagePaths = []; // Track downloaded images for cleanup
    const tempFiles = []; // Track all temporary files for cleanup

    try {
        // Create a temporary directory for this slideshow if it doesn't exist
        const slideshowTempDir = path.join(TEMP_DIR, `slideshow-${uuidv4()}`);
        if (!fs.existsSync(slideshowTempDir)) {
            fs.mkdirSync(slideshowTempDir, { recursive: true });
        }
        tempFiles.push(slideshowTempDir); // Add to cleanup list

        // Create a concat file with image inputs and durations
        const concatFilePath = path.join(slideshowTempDir, 'concat.txt');
        let concatContent = '';

        // Process each scene
        for (let i = 0; i < scenes.length; i++) {
            const scene = scenes[i];

            // Download the image
            const imageResponse = await axios.get(scene.image_url, { responseType: 'arraybuffer' });
            const imagePath = path.join(slideshowTempDir, `scene-${i+1}.png`);
            fs.writeFileSync(imagePath, imageResponse.data);
            tempImagePaths.push(imagePath); // Keep track of the image path

            // Calculate duration for this image
            const duration = scene.end_time - scene.start_time;

            // Add to concat file
            concatContent += `file '${imagePath.replace(/\\/g, '/')}'\n`;
            concatContent += `duration ${duration}\n`;

            // Add the last image again without duration if this is the last scene
            if (i === scenes.length - 1) {
                concatContent += `file '${imagePath.replace(/\\/g, '/')}'\n`;
            }
        }

        // Write the concat file
        fs.writeFileSync(concatFilePath, concatContent);
        tempFiles.push(concatFilePath); // Add to cleanup list

        // Use FFmpeg to create the slideshow using the concat demuxer
        return new Promise((resolve, reject) => {
            ffmpeg()
                .input(concatFilePath)
                .inputOptions(['-f', 'concat', '-safe', '0'])
                .outputOptions([
                    '-vsync', 'vfr',
                    '-pix_fmt', 'yuv420p',
                    '-c:v', 'libx264',
                    '-preset', 'medium',
                    '-crf', '23'
                ])
                .output(outputPath)
                .on('error', (err) => {
                    logger.error('Error creating slideshow video:', err);

                    // Clean up temp files on error
                    cleanupTempFiles(tempImagePaths, tempFiles);

                    reject(new Error('Failed to create slideshow video'));
                })
                .on('end', () => {
                    logger.info('Slideshow video created successfully', { outputPath });

                    // Clean up temp files on success
                    cleanupTempFiles(tempImagePaths, tempFiles);

                    resolve(outputPath);
                })
                .run();
        });
    } catch (err) {
        // Clean up any downloaded images if we encountered an error before starting ffmpeg
        cleanupTempFiles(tempImagePaths, tempFiles);

        logger.error('Error in createSlideshowVideo:', err);
        throw new Error('Failed to create slideshow video');
    }
}


/**
 * Composite avatar and slideshow video
 * @param {string} slideshowPath - Path to the slideshow video
 * @param {string} avatarUrl - URL of the avatar video
 * @returns {Promise<string>} Path to the final composite video
 */
async function compositeVideos(slideshowPath, avatarUrl) {
    const outputPath = path.join(TEMP_DIR, `${uuidv4()}-final.mp4`);

    try {
        // Download the avatar video
        const avatarResponse = await axios.get(avatarUrl, { responseType: 'arraybuffer' });
        const avatarPath = path.join(TEMP_DIR, `${uuidv4()}-avatar-dl.mp4`);
        fs.writeFileSync(avatarPath, avatarResponse.data);

        // Extract avatar dimensions
        const { stdout: avatarInfo } = await execPromise(`ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of json ${avatarPath}`);
        const avatarData = JSON.parse(avatarInfo);
        const avatarWidth = avatarData.streams[0].width;
        const avatarHeight = avatarData.streams[0].height;

        // Scale down avatar to 1/4 the size of the video (positioned in bottom-left)
        const scaledWidth = Math.floor(avatarWidth / 4);
        const scaledHeight = Math.floor(avatarHeight / 4);

        // Use FFmpeg to composite the videos
        return new Promise((resolve, reject) => {
            ffmpeg(slideshowPath)
                .input(avatarPath)
                .complexFilter([
                    `[1:v]scale=${scaledWidth}:${scaledHeight}[avatar]`,
                    `[0:v][avatar]overlay=10:main_h-overlay_h-10[outv]`
                ])
                .map('[outv]')
                .output(outputPath)
                .on('error', (err) => {
                    console.error('Error compositing videos:', err);
                    reject(new Error('Failed to composite videos'));
                })
                .on('end', () => {
                    // Clean up the downloaded avatar file
                    fs.unlinkSync(avatarPath);
                    resolve(outputPath);
                })
                .run();
        });
    } catch (err) {
        console.error('Error in compositeVideos:', err);
        throw new Error('Failed to composite videos');
    }
}

/**
 * Upload file to S3
 * @param {string} filePath - Path to the file
 * @param {string} key - S3 key
 * @returns {Promise<string>} Public URL of the uploaded file
 */
async function uploadToS3(filePath, key) {
    const fileStream = fs.createReadStream(filePath);

    const params = {
        Bucket: process.env.S3_BUCKET,
        Key: key,
        Body: fileStream,
        ContentType: 'video/mp4',
        // ACL: 'public-read'
    };

    await s3.upload(params).promise();

    return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${key}`;
}

export {
    processSlideshow,
    updateSlideshowStatus
};
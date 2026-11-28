// services/ecommerceSlideShowService.js
import { supabase } from '../config/supabase.js';
import axios from 'axios';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import AWS from 'aws-sdk';
import { fileURLToPath } from 'url';
import fs from 'fs-extra';
import os from 'os';
import { spawn } from 'child_process';
import ffmpegPath from 'ffmpeg-static';
import { exec } from 'child_process';
import { promisify } from 'util';


import FormData from 'form-data';
import { Buffer } from 'buffer';



// Promisify exec
const execPromise = promisify(exec);

// Get directory name
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Environment variables
const openaiApiKey = process.env.OPENAI_API_KEY;
const stabilityApiKey = process.env.STABILITY_API_KEY;
const heygenApiKey = process.env.HEYGEN_API_KEY;
const awsRegion = process.env.AWS_REGION || 'us-east-1';

// Initialize AWS S3
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: awsRegion
});

// Temporary directory for file processing
const TEMP_DIR = path.join(os.tmpdir(), 'ecommerce-slideshow-temp');
if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Logger
const logger = {
    info: (message, data) => {
        console.log(`[ECOM_SLIDESHOW INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[ECOM_SLIDESHOW WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[ECOM_SLIDESHOW ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[ECOM_SLIDESHOW DEBUG] ${message}`, data || '');
    }
};

/**
 * Main function to process an e-commerce slideshow
 * @param {string} slideshowId - The ID of the slideshow
 * @param {Object} slideshowData - The slideshow data including product details
 * @param {File} productImageFile - The uploaded product image file
 */
async function processEcommerceSlideshow(slideshowId, slideshowData, productImageFile) {
    try {
        logger.info('Starting e-commerce slideshow processing', { slideshowId });

        // Update slideshow status to processing
        await updateSlideshowStatus(slideshowId, 'processing');

        // Extract data
        const { title, productDescription, storyIdea, avatarType, userId } = slideshowData;

        // Step 1: Upload product image to S3
        const productImageUrl = await uploadProductImage(productImageFile, slideshowId);
        logger.info('Product image uploaded', { slideshowId, productImageUrl });

        // Update database with image URL
        await supabase
            .from('ecommerce_slideshows')
            .update({ product_image_url: productImageUrl })
            .eq('id', slideshowId);

        // Step 2: Generate story-driven script that organically incorporates the product
        const script = await generateEcommerceScript(productDescription, storyIdea, avatarType);
        logger.info('E-commerce script generated', { slideshowId, scriptLength: script.length });

        // Update database with script
        await supabase
            .from('ecommerce_slideshows')
            .update({ script })
            .eq('id', slideshowId);

        // Step 3: Split script into scenes
        const scenes = splitScriptIntoScenes(script);
        logger.info('Script split into scenes', { slideshowId, sceneCount: scenes.length });

        // Step 4: Generate talking avatar video first (this is the audio source)
        logger.info('Generating avatar video', { slideshowId, avatarType });
        const avatarUrl = await generateTalkingAvatar(script, avatarType, slideshowId);

        if (!avatarUrl) {
            throw new Error('Avatar generation failed - cannot proceed without audio source');
        }

        logger.info('Avatar video generated successfully', { slideshowId, avatarUrl });

        // Step 5: Process each scene (generate images for each scene)
        const sceneData = [];
        let currentTime = 0;

        // Calculate where to insert the product scene - typically towards the end
        // We'll place it as the second-to-last scene for a natural conclusion
        const productSceneIndex = Math.max(scenes.length - 2, Math.floor(scenes.length * 0.7));

        for (let i = 0; i < scenes.length; i++) {
            const scene = scenes[i];
            logger.info('Processing scene', { slideshowId, sceneIndex: i });

            // If this is the designated product scene, use the uploaded product image
            // Otherwise, generate a new image based on the scene content
            let imageUrl;
            let imagePrompt;

            if (i === productSceneIndex) {
                imageUrl = productImageUrl;
                imagePrompt = "User-provided product image";
                logger.info('Using product image for scene', { slideshowId, sceneIndex: i });
            } else {
                // Generate image prompt and image
                imagePrompt = await generateImagePrompt(scene, i === scenes.length - 1);
                imageUrl = await generateImage(imagePrompt);
                logger.info('Generated scene image', { slideshowId, sceneIndex: i, imageUrl });
            }

            // Calculate timing based on word count
            const wordCount = scene.split(/\\s+/).length;
            const duration = Math.max(3, wordCount / 2.5); // Assuming 2.5 words per second

            // Create scene record
            const sceneRecord = {
                slideshow_id: slideshowId,
                scene_order: i + 1,
                script_segment: scene,
                caption: scene,
                image_prompt: imagePrompt,
                image_url: imageUrl,
                start_time: currentTime,
                end_time: currentTime + duration,
                duration: duration,
                is_product_scene: i === productSceneIndex
            };

            currentTime += duration;
            sceneData.push(sceneRecord);

            // Insert scene into database
            const { error } = await supabase
                .from('ecommerce_slideshow_scenes')
                .insert({
                    slideshow_id: slideshowId,
                    scene_order: i + 1,
                    script_segment: scene,
                    caption: scene,
                    image_prompt: imagePrompt,
                    image_url: imageUrl,
                    start_time: sceneRecord.start_time,
                    end_time: sceneRecord.end_time,
                    is_product_scene: i === productSceneIndex
                });

            if (error) {
                throw new Error(`Failed to insert scene: ${error.message}`);
            }
        }

        // Step 6: Create subtitle file for the video
        const subtitlesPath = await createSubtitlesFile(script, slideshowId);

        // Step 7: Render with FFmpeg
        const outputUrl = await renderEcommerceVideo(sceneData, avatarUrl, subtitlesPath, slideshowId, title);

        // Step 8: Update database with final result
        await supabase
            .from('ecommerce_slideshows')
            .update({
                output_url: outputUrl,
                status: 'completed',
                duration: Math.ceil(currentTime),
                avatar_url: avatarUrl,
                error_message: null
            })
            .eq('id', slideshowId);

        logger.info('E-commerce slideshow completed successfully', { slideshowId, outputUrl });
        return { outputUrl };

    } catch (error) {
        logger.error(`Error processing slideshow ${slideshowId}:`, error);

        // Update status to failed
        await supabase
            .from('ecommerce_slideshows')
            .update({
                status: 'failed',
                error_message: `Processing failed: ${error.message}`
            })
            .eq('id', slideshowId);

        throw error;
    }
}

/**
 * Upload product image to S3
 * @param {File} imageFile - The product image file
 * @param {string} slideshowId - The slideshow ID
 * @returns {Promise<string>} The S3 URL of the uploaded image
 */
async function uploadProductImage(imageFile, slideshowId) {
    try {
        const fileBuffer = await fs.readFile(imageFile.path);
        const fileExtension = path.extname(imageFile.originalname);
        const s3Key = `ecommerce-slideshows/${slideshowId}/product${fileExtension}`;

        const uploadParams = {
            Bucket: process.env.S3_BUCKET,
            Key: s3Key,
            Body: fileBuffer,
            ContentType: imageFile.mimetype
        };

        await s3.upload(uploadParams).promise();
        return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;
    } catch (error) {
        logger.error('Error uploading product image:', error);
        throw new Error(`Failed to upload product image: ${error.message}`);
    }
}

/**
 * Generate script tailored for e-commerce storytelling
 * @param {string} productDescription - Description of the product
 * @param {string} storyIdea - The story angle or narrative idea
 * @param {string} avatarType - Type of avatar/narrator
 * @returns {Promise<string>} The generated script
 */
async function generateEcommerceScript(productDescription, storyIdea, avatarType) {
    try {
        // Define tone based on avatar type
        let tone = "conversational and friendly";

        if (avatarType === 'professional') {
            tone = "professional and authoritative";
        } else if (avatarType === 'enthusiastic') {
            tone = "enthusiastic and energetic";
        } else if (avatarType === 'casual') {
            tone = "casual and relatable";
        }

        logger.info('Generating e-commerce script', { tone });

        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o',
                messages: [
                    {
                        role: 'system',
                        content: `You are an expert e-commerce copywriter who creates compelling narratives that naturally incorporate products.
                        
Create a conversational script for a narrated slideshow that tells a story which organically leads to featuring the product. The script should:

1. Start with a valuable, engaging story based on the provided story idea - this should take up about 70% of the script
2. Naturally transition to discussing the product in a way that feels organic to the story
3. Briefly highlight key product features and benefits
4. End with a soft, non-pushy call to action
5. Use a ${tone} tone throughout
6. Be divided into 5-7 logical segments that can be visualized as separate scenes
7. Each segment should be 2-3 sentences and have a clear visual focus
8. The entire script should be around 250-300 words
9. Do NOT use explicit marketing phrases like "Buy now!" or "Limited time offer!"
10. The script should feel like valuable content first, with the product as a natural solution

The final output should read like an authentic, helpful story that happens to feature the product, not an obvious advertisement.`
                    },
                    {
                        role: 'user',
                        content: `
Product Description: ${productDescription}

Story Idea: ${storyIdea}

Please create a conversational, story-driven script that provides valuable content first and naturally incorporates the product.`
                    }
                ],
                temperature: 0.7,
                max_tokens: 800
            },
            {
                headers: {
                    'Authorization': `Bearer ${openaiApiKey}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const generatedScript = response.data.choices[0].message.content.trim();
        return generatedScript;
    } catch (err) {
        logger.error('Error generating e-commerce script:', err);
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
 * Generate image prompt based on scene content with e-commerce focus
 * @param {string} sceneText - Text of the scene
 * @param {boolean} isLastScene - Whether this is the final scene (for CTA imagery)
 * @returns {Promise<string>} Image generation prompt
 */
async function generateImagePrompt(sceneText, isLastScene = false) {
    try {
        // For the final scene/CTA, use a specific prompt style
        const systemPrompt = isLastScene
            ? 'You are an expert at creating image generation prompts for e-commerce content. Create a prompting that shows people enjoying the benefits of a product (without showing the actual product). Focus on lifestyle benefits, happiness, and satisfaction - ideal for a call-to-action closing scene.'
            : 'You are an expert at creating image generation prompts for storytelling. Create a detailed visual prompt that would work well with AI image generation. Focus on visual elements, style, mood, and composition that supports the narrative. Keep the prompt concise (25-40 words) but descriptive.';

        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o',
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    {
                        role: 'user',
                        content: `Create an image generation prompt for this scene: ${sceneText}`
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
        logger.error('Error generating image prompt:', err);
        throw new Error('Failed to generate image prompt');
    }
}

/**
 * Generate image using Stability API
 * @param {string} imagePrompt - The prompt for image generation
 * @returns {Promise<string>} URL of the generated image
 */
export async function generateImage(imagePrompt) {
    try {

        // Create form data
        const formData = new FormData();
        formData.append('prompt', imagePrompt);
        formData.append('output_format', 'png');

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
 * Generate talking avatar using HeyGen API
 * @param {string} script - Full script
 * @param {string} avatarType - Type of avatar
 * @param {string} slideshowId - ID of the slideshow
 * @returns {Promise<string>} URL of the generated avatar video
 */
async function generateTalkingAvatar(script, avatarType, slideshowId) {
    try {
        // Clean script for better avatar speaking
        const cleanedScript = script.replace(/\[.*?\]/g, '')
            .replace(/\s+/g, ' ')
            .trim();

        // Map avatar type to specific avatars and voices
        let avatarId;
        let voiceId;

        // Customize avatar based on selected type
        switch(avatarType) {
            case 'female':
                avatarId = 'Anna_expressive_public';
                voiceId = '330290724a1b470fb63153f34d4c0183';
                break;
            case 'casual':
                avatarId = 'Annie_expressive_public';
                voiceId = '330290724a1b470fb63153f34d4c0183';
                break;
            case 'enthusiastic':
                avatarId = 'Annie_expressive_public';
                voiceId = '330290724a1b470fb63153f34d4c0183';
                break;
            default: // default/professional male
                avatarId = 'Annie_expressive_public';
                voiceId = '330290724a1b470fb63153f34d4c0183';
        }

        // Generate video using HeyGen API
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
                            input_text: cleanedScript.substring(0, 2000), // Truncate if too long
                            voice_id: voiceId,
                            speed: 1.0
                        }
                    }
                ],
                dimension: {
                    width: 1280,  // Portrait orientation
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

        // Store the video ID in database
        await supabase
            .from('ecommerce_slideshows')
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
                const s3Key = `ecommerce-slideshows/avatars/${slideshowId}/${uuidv4()}.mp4`;

                await s3.upload({
                    Bucket: process.env.S3_BUCKET,
                    Key: s3Key,
                    Body: videoResponse.data,
                    ContentType: 'video/mp4',
                    CacheControl: 'max-age=31536000'
                }).promise();

                const finalVideoUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;

                // Update database
                await supabase
                    .from('ecommerce_slideshows')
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
 * Create SRT subtitles file from script
 * @param {string} script - Full script
 * @param {string} slideshowId - ID of the slideshow
 * @returns {Promise<string>} Path to the subtitles file
 */
async function createSubtitlesFile(script, slideshowId) {
    try {
        const tempDir = path.join(TEMP_DIR, slideshowId);
        await fs.ensureDir(tempDir);

        const subtitlesPath = path.join(tempDir, 'subtitles.srt');
        const sentences = script.match(/[^.!?]+[.!?]+/g) || [];

        let srtContent = '';
        let subtitleIndex = 1;
        let currentTime = 0;

        for (let i = 0; i < sentences.length; i++) {
            const sentence = sentences[i].trim();
            if (!sentence) continue;

            const wordCount = sentence.split(/\s+/).length;
            const duration = Math.max(1.5, wordCount / 2.5); // Words per second

            const startTime = formatSrtTime(currentTime);
            currentTime += duration;
            const endTime = formatSrtTime(currentTime);

            srtContent += `${subtitleIndex}\n`;
            srtContent += `${startTime} --> ${endTime}\n`;
            srtContent += `${sentence}\n\n`;

            subtitleIndex++;
        }

        await fs.writeFile(subtitlesPath, srtContent);
        return subtitlesPath;
    } catch (error) {
        logger.error('Failed to create subtitles file:', error);
        throw new Error(`Failed to create subtitles: ${error.message}`);
    }
}

/**
 * Format time for SRT files (HH:MM:SS,mmm)
 * @param {number} seconds - Time in seconds
 * @returns {string} Formatted time string
 */
function formatSrtTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds * 1000) % 1000);

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
}

/**
 * Render e-commerce video with FFmpeg
 * @param {Array} scenes - Scene data
 * @param {string} avatarUrl - URL of the avatar video
 * @param {string} subtitlesPath - Path to the subtitles file
 * @param {string} slideshowId - ID of the slideshow
 * @param {string} title - Title of the slideshow
 * @returns {Promise<string>} URL of the rendered video
 */
async function renderEcommerceVideo(scenes, avatarUrl, subtitlesPath, slideshowId, title = 'Product Story') {
    try {
        logger.info('Starting e-commerce video rendering', { slideshowId });

        // Create temp directory
        const tempDir = path.join(TEMP_DIR, slideshowId);
        await fs.ensureDir(tempDir);

        // Download avatar video
        const avatarPath = path.join(tempDir, 'avatar.mp4');
        logger.info('Downloading avatar video', { avatarUrl });
        const avatarResponse = await axios.get(avatarUrl, { responseType: 'arraybuffer' });
        await fs.writeFile(avatarPath, Buffer.from(avatarResponse.data));

        // Get avatar video duration
        const { stdout: durationOutput } = await execPromise(`${ffmpegPath} -i "${avatarPath}" 2>&1 | grep "Duration"`, { shell: true });
        const durationMatch = durationOutput.match(/Duration: (\d{2}):(\d{2}):(\d{2}.\d{2})/);

        if (!durationMatch) {
            throw new Error('Could not determine avatar video duration');
        }

        const hours = parseInt(durationMatch[1]);
        const minutes = parseInt(durationMatch[2]);
        const seconds = parseFloat(durationMatch[3]);
        const totalDuration = hours * 3600 + minutes * 60 + seconds;

        logger.info('Avatar video duration', { totalDuration });

        // Download all the scene images
        const imageDownloads = scenes.map(async (scene, index) => {
            const imagePath = path.join(tempDir, `scene_${index}.jpg`);
            const imageResponse = await axios.get(scene.image_url, { responseType: 'arraybuffer' });
            await fs.writeFile(imagePath, Buffer.from(imageResponse.data));
            return { ...scene, imagePath };
        });

        const scenesWithLocalImages = await Promise.all(imageDownloads);

        // Calculate timing for each image based on total duration
        const adjustedScenes = adjustSceneDurations(scenesWithLocalImages, totalDuration);

        // Create slideshow input file for FFmpeg concat
        const inputFile = path.join(tempDir, 'slides.txt');
        let inputFileContent = '';

        adjustedScenes.forEach(scene => {
            inputFileContent += `file '${scene.imagePath}'\n`;
            inputFileContent += `duration ${scene.adjustedDuration}\n`;
        });

        // Add the last image again (required by FFmpeg concat)
        if (adjustedScenes.length > 0) {
            inputFileContent += `file '${adjustedScenes[adjustedScenes.length - 1].imagePath}'\n`;
        }

        await fs.writeFile(inputFile, inputFileContent);

        // Create base slideshow
        const slideShowBase = path.join(tempDir, 'slideshow_base.mp4');

        // Run FFmpeg to create base slideshow in widescreen format (16:9)
        logger.info('Creating base slideshow');
        await new Promise((resolve, reject) => {
            const ffmpeg = spawn(ffmpegPath, [
                '-y',
                '-f', 'concat',
                '-safe', '0',
                '-i', inputFile,
                '-c:v', 'libx264',
                '-pix_fmt', 'yuv420p',
                '-r', '30',
                '-vf', 'fps=30,format=yuv420p,scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1',
                slideShowBase
            ]);

            ffmpeg.stderr.on('data', (data) => {
                const message = data.toString();
                if (message.includes('Error') || message.includes('error')) {
                    logger.error('FFmpeg error:', message);
                }
            });

            ffmpeg.on('close', (code) => {
                if (code === 0) {
                    resolve();
                } else {
                    reject(new Error(`FFmpeg base slideshow creation failed with code ${code}`));
                }
            });
        });

        // Create title image with text
        const titlePath = path.join(tempDir, 'title.png');
        const cleanTitle = title.replace(/'/g, "'\\''") || 'Product Story';

        await new Promise((resolve, reject) => {
            const ffmpeg = spawn(ffmpegPath, [
                '-y',
                '-f', 'lavfi',
                '-i', `color=c=black:s=1920x1080:d=0.1`,
                '-vf', `drawtext=text='${cleanTitle}':fontcolor=white:fontsize=72:x=(w-text_w)/2:y=(h-text_h)/2`,
                '-frames:v', '1',
                titlePath
            ]);

            ffmpeg.stderr.on('data', (data) => {
                const message = data.toString();
                logger.info(`Title creation: ${message}`);
            });

            ffmpeg.on('close', (code) => {
                if (code === 0) {
                    resolve();
                } else {
                    // If title creation fails, create a simpler version as fallback
                    logger.warn(`Title creation failed with code ${code}, trying fallback method`);
                    const fallbackFfmpeg = spawn(ffmpegPath, [
                        '-y',
                        '-f', 'lavfi',
                        '-i', `color=c=black:s=1920x1080:d=0.1`,
                        '-frames:v', '1',
                        titlePath
                    ]);

                    fallbackFfmpeg.on('close', (fallbackCode) => {
                        if (fallbackCode === 0) {
                            resolve();
                        } else {
                            reject(new Error(`Title creation failed with both methods, codes ${code} and ${fallbackCode}`));
                        }
                    });
                }
            });
        });

        // Create enhanced product scene if applicable
        // Find the product scene
        const productScene = adjustedScenes.find(scene => scene.is_product_scene);
        let productSceneEnhanced = null;

        if (productScene) {
            logger.info('Creating enhanced product scene overlay');
            const productEnhancedPath = path.join(tempDir, 'product_enhanced.png');

            try {
                // Create an enhanced product image with soft glow/vignette
                await new Promise((resolve, reject) => {
                    const ffmpeg = spawn(ffmpegPath, [
                        '-y',
                        '-i', productScene.imagePath,
                        '-vf', 'gblur=sigma=1.5:steps=1,vignette=angle=PI/4,eq=brightness=0.1:contrast=1.2',
                        productEnhancedPath
                    ]);

                    ffmpeg.on('close', (code) => {
                        if (code === 0) {
                            productSceneEnhanced = productEnhancedPath;
                            resolve();
                        } else {
                            logger.warn(`Product enhancement failed with code ${code}, will use original image`);
                            resolve();
                        }
                    });
                });
            } catch (error) {
                logger.warn('Error enhancing product image, will use original', error);
            }
        }

        // Fix subtitle timing
        const adjustedSubtitlesPath = await adjustSubtitleTiming(subtitlesPath, 0.5);

        // Final output with avatar overlay and subtitles
        const outputPath = path.join(tempDir, 'final.mp4');

        // Determine avatar position and size for a 16:9 video
        const avatarWidth = 320;
        const avatarHeight = 360;
        const avatarX = 50;  // From left edge
        const avatarY = 1080 - avatarHeight - 50;  // From top, positioned at bottom

        // Run FFmpeg to create final video
        logger.info('Creating final video with avatar and subtitles');
        await new Promise((resolve, reject) => {
            // Start with a filter_complex that places the title for 3 seconds
            let filterComplex = `[0:v][2:v]overlay=0:0:enable='between(t,0,3)'[bg];`;

            // Scale the avatar
            filterComplex += `[1:v]scale=${avatarWidth}:${avatarHeight}[avatar];`;

            // Place avatar at the bottom left
            filterComplex += `[bg][avatar]overlay=${avatarX}:${avatarY}[subbase];`;

            // Add subtitles
            filterComplex += `[subbase]subtitles=${adjustedSubtitlesPath.replace(/\\/g, '/').replace(/:/g, '\\:')}:force_style='FontSize=24,Alignment=2,BorderStyle=3,Outline=1,Shadow=1,MarginV=25'[outv]`;

            const ffmpeg = spawn(ffmpegPath, [
                '-y',
                '-i', slideShowBase,       // Background slideshow
                '-i', avatarPath,          // Avatar video with audio
                '-i', titlePath,           // Title image
                '-filter_complex', filterComplex,
                // Map streams
                '-map', '[outv]',
                '-map', '1:a',
                // Encoding settings
                '-c:v', 'libx264',
                '-c:a', 'aac',
                '-shortest',
                '-preset', 'medium',
                '-crf', '23',
                outputPath
            ]);

            ffmpeg.stderr.on('data', (data) => {
                const message = data.toString();
                logger.debug(message);
            });

            ffmpeg.on('close', (code) => {
                if (code === 0) {
                    resolve();
                } else {
                    reject(new Error(`FFmpeg final video creation failed with code ${code}`));
                }
            });
        });

        // Upload final video to S3
        const s3Key = `ecommerce-slideshows/${slideshowId}/${uuidv4()}-final.mp4`;
        const fileContent = await fs.readFile(outputPath);

        await s3.upload({
            Bucket: process.env.S3_BUCKET,
            Key: s3Key,
            Body: fileContent,
            ContentType: 'video/mp4',
            CacheControl: 'max-age=31536000'
        }).promise();

        // Clean up temp files
        try {
            await fs.remove(tempDir);
        } catch (cleanupError) {
            logger.warn('Cleanup error, continuing anyway:', cleanupError);
        }

        return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;
    } catch (error) {
        logger.error('E-commerce video rendering error:', error);
        throw error;
    }
}

/**
 * Adjust subtitle timing to reduce delay
 * @param {string} subtitlesPath - Path to the subtitles file
 * @param {number} offsetSeconds - Number of seconds to adjust
 * @returns {Promise<string>} Path to the adjusted subtitles file
 */
async function adjustSubtitleTiming(subtitlesPath, offsetSeconds) {
    const content = await fs.readFile(subtitlesPath, 'utf8');
    const adjustedPath = subtitlesPath.replace('.srt', '_adjusted.srt');

    // Parse and adjust each timestamp
    const adjustedContent = content.replace(
        /(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})/g,
        (match, startTime, endTime) => {
            const adjustedStart = subtractTimeOffset(startTime, offsetSeconds);
            const adjustedEnd = subtractTimeOffset(endTime, offsetSeconds);
            return `${adjustedStart} --> ${adjustedEnd}`;
        }
    );

    await fs.writeFile(adjustedPath, adjustedContent);
    return adjustedPath;
}

/**
 * Subtract seconds from SRT timestamp
 * @param {string} timestamp - SRT timestamp
 * @param {number} offsetSeconds - Number of seconds to subtract
 * @returns {string} Adjusted timestamp
 */
function subtractTimeOffset(timestamp, offsetSeconds) {
    const [hours, minutes, secondsMs] = timestamp.split(':');
    const [seconds, ms] = secondsMs.split(',');

    let totalSeconds = parseInt(hours) * 3600 + parseInt(minutes) * 60 + parseInt(seconds) - offsetSeconds;

    // Ensure we don't go negative
    totalSeconds = Math.max(0, totalSeconds);

    const newHours = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
    const newMinutes = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
    const newSeconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0');

    return `${newHours}:${newMinutes}:${newSeconds},${ms}`;
}

/**
 * Adjust scene durations to match the avatar video duration
 * @param {Array} scenes - Scene data
 * @param {number} totalDuration - Total duration in seconds
 * @returns {Array} Adjusted scene data
 */
function adjustSceneDurations(scenes, totalDuration) {
    // Calculate total of original durations
    const originalTotalDuration = scenes.reduce((total, scene) => total + scene.duration, 0);

    // Calculate adjustment factor
    const adjustmentFactor = totalDuration / originalTotalDuration;

    // Adjust each scene duration
    return scenes.map(scene => ({
        ...scene,
        adjustedDuration: scene.duration * adjustmentFactor
    }));
}

/**
 * Update slideshow status in database
 * @param {string} slideshowId - ID of the slideshow
 * @param {string} status - Status to update
 * @param {string} errorMessage - Optional error message
 */
async function updateSlideshowStatus(slideshowId, status, errorMessage = null) {
    const updateData = { status };
    if (errorMessage) {
        updateData.error_message = errorMessage;
    }

    await supabase
        .from('ecommerce_slideshows')
        .update(updateData)
        .eq('id', slideshowId);
}

export {
    processEcommerceSlideshow,
    updateSlideshowStatus
};
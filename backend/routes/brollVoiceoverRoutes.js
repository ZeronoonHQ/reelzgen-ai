// brollVoiceoverRoutes.js
import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import AWS from 'aws-sdk';
import axios from 'axios';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import { supabase } from '../config/supabase.js';
import { generateScript, renderWithRemotionLambda, processBrollVoiceover } from '../services/videoProcessorAdapter.js';

const router = express.Router();

// Environment variables
const openaiApiKey = process.env.OPENAI_API_KEY;
const elevenlabsApiKey = process.env.ELEVENLABS_API_KEY;
const s3Bucket = process.env.S3_BUCKET;

// Get the directory name
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Temporary directory for file processing
const TEMP_DIR = path.join(__dirname, '../temp');
if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Initialize AWS S3
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

// Logger utility
const logger = {
    info: (message, data) => {
        console.log(`[BROLL VOICEOVER INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[BROLL VOICEOVER WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[BROLL VOICEOVER ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[BROLL VOICEOVER DEBUG] ${message}`, data || '');
    }
};

/**
 * @api {get} /api/broll/voices Get available voices
 * @apiName GetVoices
 * @apiGroup BrollVoiceover
 * @apiDescription Get a list of available voices for voiceovers
 *
 * @apiQuery {String} userId User ID
 */
router.get('/voices', async (req, res) => {
    try {
        const { userId } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // Fetch available voices from the database
        const { data, error } = await supabase
            .from('voice_options')
            .select('*')
            .eq('is_active', true)
            .order('name');

        if (error) {
            logger.error('Error fetching voices:', error);
            throw new Error('Failed to fetch voices');
        }

        return res.json(data);
    } catch (error) {
        logger.error('Error in GET /voices:', error);
        return res.status(500).json({
            error: 'Failed to fetch voices',
            message: error.message
        });
    }
});

/**
 * @api {post} /api/broll/enhance-script Enhance script with AI
 * @apiName EnhanceScript
 * @apiGroup BrollVoiceover
 * @apiDescription Use AI to enhance and improve a voiceover script
 *
 * @apiBody {String} userId User ID
 * @apiBody {String} script Original script
 * @apiBody {Number} duration Video duration in seconds
 * @apiBody {String} context Context or title of the video
 */
router.post('/enhance-script', async (req, res) => {
    try {
        const { userId, script, duration = 30, context = 'video' } = req.body;

        if (!userId || !script) {
            return res.status(400).json({ error: 'Missing required parameters: userId and script are required' });
        }

        logger.info('Enhancing script', { userId, scriptLength: script.length, duration, context });

        // Call OpenAI API to enhance the script
        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o',
                messages: [
                    {
                        role: 'system',
                        content: `You are a professional voiceover script editor. 
                        
Your task is to enhance and improve the provided script for a video voiceover. The enhancement should:

1. Make the script flow naturally and sound conversational
2. Ensure it fits within the video duration (approximately ${duration} seconds, about ${Math.floor(duration/4)}-${Math.ceil(duration/3)} words)
3. Add engagement through appropriate tone and pacing
4. Maintain the original message and key points
5. Correct any grammar or wording issues
6. Optimize for clarity and impact
7. Add appropriate transitions between ideas if needed
8. Format for easy reading by a voice actor
9. Context: This is for a ${context} video

Provide only the enhanced script, without explanations or comments.`
                    },
                    {
                        role: 'user',
                        content: script
                    }
                ],
                temperature: 0.7,
                max_tokens: 1000
            },
            {
                headers: {
                    'Authorization': `Bearer ${openaiApiKey}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const enhancedScript = response.data.choices[0].message.content.trim();
        logger.info('Script enhanced successfully', { originalLength: script.length, enhancedLength: enhancedScript.length });

        return res.json({ enhancedScript });
    } catch (error) {
        logger.error('Error enhancing script:', error);
        return res.status(500).json({
            error: 'Failed to enhance script',
            message: error.message
        });
    }
});

/**
 * @api {post} /api/broll/generate Generate broll video with voiceover
 * @apiName GenerateBroll
 * @apiGroup BrollVoiceover
 * @apiDescription Generate a video with the original broll and an AI generated voiceover
 *
 * @apiBody {String} userId User ID
 * @apiBody {String} videoUrl URL of the uploaded video
 * @apiBody {String} title Title of the video
 * @apiBody {String} voiceId Voice ID to use
 * @apiBody {String} script Voiceover script
 * @apiBody {Number} duration Video duration in seconds
 */
router.post('/generate', async (req, res) => {
    try {
        const { userId, videoUrl, title, voiceId, script, duration = 30 } = req.body;

        if (!userId || !videoUrl || !voiceId || !script) {
            return res.status(400).json({
                error: 'Missing required parameters: userId, videoUrl, voiceId, and script are required'
            });
        }

        // Generate a task ID
        const taskId = uuidv4();
        logger.info('Starting broll generation task', { taskId, userId });

        // Create record in database
        const { data: brollRecord, error: insertError } = await supabase
            .from('broll_voiceovers')
            .insert({
                id: taskId,
                user_id: userId,
                title: title || 'Untitled Broll Video',
                status: 'processing',
                video_url: videoUrl,
                script: script,
                voice_id: voiceId,
                duration: duration
            })
            .select()
            .single();

        if (insertError) {
            logger.error('Error creating broll record:', insertError);
            throw new Error('Failed to create broll record');
        }

        // Start the generation process in the background
        processBrollTask(taskId).catch(error => {
            logger.error(`Error processing broll task ${taskId}:`, error);
        });

        return res.json({
            taskId,
            message: 'Broll generation task started successfully'
        });
    } catch (error) {
        logger.error('Error starting broll generation:', error);
        return res.status(500).json({
            error: 'Failed to start broll generation',
            message: error.message
        });
    }
});

/**
 * @api {get} /api/broll/status/:taskId Get task status
 * @apiName GetTaskStatus
 * @apiGroup BrollVoiceover
 * @apiDescription Get the status of a broll generation task
 *
 * @apiParam {String} taskId Task ID
 * @apiQuery {String} userId User ID
 */
router.get('/status/:taskId', async (req, res) => {
    try {
        const { taskId } = req.params;
        const { userId } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // Fetch task status
        const { data, error } = await supabase
            .from('broll_voiceovers')
            .select('*')
            .eq('id', taskId)
            .eq('user_id', userId)
            .single();

        if (error) {
            logger.error('Error fetching task status:', error);
            throw new Error('Failed to fetch task status');
        }

        if (!data) {
            return res.status(404).json({ error: 'Task not found' });
        }

        // Map database status to API response
        let apiStatus;
        switch (data.status) {
            case 'pending':
            case 'processing':
                apiStatus = 'PROCESSING';
                break;
            case 'completed':
                apiStatus = 'COMPLETED';
                break;
            case 'failed':
                apiStatus = 'FAILED';
                break;
            default:
                apiStatus = 'UNKNOWN';
        }

        return res.json({
            taskId,
            status: apiStatus,
            progress: data.remotion_progress || 0,
            output_video_url: data.output_url,
            error_message: data.error_message
        });
    } catch (error) {
        logger.error('Error getting task status:', error);
        return res.status(500).json({
            error: 'Failed to get task status',
            message: error.message
        });
    }
});

/**
 * @api {post} /api/broll/cancel/:taskId Cancel task
 * @apiName CancelTask
 * @apiGroup BrollVoiceover
 * @apiDescription Cancel a running broll generation task
 *
 * @apiParam {String} taskId Task ID
 * @apiBody {String} userId User ID
 */
router.post('/cancel/:taskId', async (req, res) => {
    try {
        const { taskId } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // Update task status to cancelled
        const { error } = await supabase
            .from('broll_voiceovers')
            .update({
                status: 'failed',
                error_message: 'Task cancelled by user'
            })
            .eq('id', taskId)
            .eq('user_id', userId);

        if (error) {
            logger.error('Error cancelling task:', error);
            throw new Error('Failed to cancel task');
        }

        // Note: In a production system, you would also need to cancel any running jobs
        // in your task queue or processing system

        return res.json({
            taskId,
            message: 'Task cancelled successfully'
        });
    } catch (error) {
        logger.error('Error cancelling task:', error);
        return res.status(500).json({
            error: 'Failed to cancel task',
            message: error.message
        });
    }
});

/**
 * Process a broll voiceover generation task
 * @param {string} taskId - ID of the task
 */
export async function processBrollTask(taskId) {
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

        // Step 2: Create video with broll and audio using the video processor adapter
        logger.info('Processing video with audio', { taskId });

        // Use the video processor adapter instead of Remotion directly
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

export default router;
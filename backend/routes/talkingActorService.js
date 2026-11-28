// talkingActorService.js
import { supabase } from '../config/supabase.js';
import axios from 'axios';
import * as dotenv from 'dotenv';
import AWS from 'aws-sdk';
import { v4 as uuidv4 } from 'uuid';
import { optimizeScript } from '../utils/scriptOptimizer.js';

dotenv.config();

// Initialize AWS S3
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

class TalkingActorService {
    /**
     * Generate a talking actor video
     * @param {Object} params - Video generation parameters
     * @returns {Promise<Object>} - Task information
     */
    async generateVideo(params) {
        const {
            userId,
            actorId,
            voiceId,
            script,
            optimizeScript = true,
            webhookUrl = null,
            maxDuration = null // If provided, will limit script length
        } = params;

        try {
            // Validate required fields
            if (!userId || !actorId || !voiceId || !script) {
                throw new Error('Missing required parameters: userId, actorId, voiceId, and script are required');
            }

            // Get actor details
            const { data: actor, error: actorError } = await supabase
                .from('actors')
                .select('*')
                .eq('id', actorId)
                .single();

            if (actorError || !actor) {
                throw new Error(`Actor not found: ${actorError?.message || 'Unknown error'}`);
            }

            // Get voice details
            const { data: voice, error: voiceError } = await supabase
                .from('voice_options')
                .select('*')
                .eq('id', voiceId)
                .single();

            if (voiceError || !voice) {
                throw new Error(`Voice not found: ${voiceError?.message || 'Unknown error'}`);
            }

            // Check for premium content access if needed
            if (actor.usage_rights !== 'free' || voice.is_premium) {
                const { data: user, error: userError } = await supabase
                    .from('users')
                    .select('subscription_tier')
                    .eq('id', userId)
                    .single();

                if (userError || !user) {
                    throw new Error('User not found');
                }

                if (user.subscription_tier !== 'premium' && (actor.usage_rights !== 'free' || voice.is_premium)) {
                    throw new Error('Premium subscription required for this content');
                }
            }

            // Optimize script if needed
            let finalScript = script;
            let scriptOptimized = false;

            if (optimizeScript) {
                try {
                    // Calculate maximum script length based on video duration
                    const actorDuration = maxDuration || actor.video_duration;
                    const charsPerSecond = 15; // Average speaking rate
                    const maxCharCount = actorDuration * charsPerSecond;

                    // If the script is longer than what fits in the video duration, optimize it
                    if (script.length > maxCharCount) {
                        const optimizedScript = await optimizeScript(script, actor.description, maxCharCount);
                        if (optimizedScript) {
                            finalScript = optimizedScript;
                            scriptOptimized = true;
                        }
                    }
                } catch (optimizeError) {
                    console.error('Error optimizing script:', optimizeError);
                    // Continue with original script
                }
            }

            // Create a task record
            const { data: task, error: taskError } = await supabase
                .from('talking_actor_tasks')
                .insert({
                    user_id: userId,
                    actor_id: actorId,
                    voice_id: voiceId,
                    script: finalScript,
                    original_script: scriptOptimized ? script : null,
                    script_optimized: scriptOptimized,
                    status: 'PENDING',
                    input_video_url: actor.file_path,
                    settings: {
                        actor_name: actor.name,
                        voice_name: voice.name,
                        max_duration: maxDuration || actor.video_duration
                    },
                    webhook_url: webhookUrl
                })
                .select()
                .single();

            if (taskError) {
                throw new Error(`Failed to create task: ${taskError.message}`);
            }

            // Return initial response
            return {
                taskId: task.id,
                status: 'PENDING',
                message: 'Talking actor video generation started'
            };
        } catch (error) {
            console.error('Error initializing talking actor generation:', error);
            throw error;
        }
    }

    /**
     * Process a talking actor video generation task
     * @param {string} taskId - Task ID to process
     * @returns {Promise<void>}
     */
    async processTask(taskId) {
        try {
            // Get the task
            const { data: task, error: taskError } = await supabase
                .from('talking_actor_tasks')
                .select(`
                    *,
                    actors (*),
                    voice_options (*)
                `)
                .eq('id', taskId)
                .single();

            if (taskError || !task) {
                throw new Error(`Task not found: ${taskError?.message || 'Unknown error'}`);
            }

            // Update task status to PROCESSING
            await supabase
                .from('talking_actor_tasks')
                .update({ status: 'PROCESSING' })
                .eq('id', taskId);

            // Generate voice using ElevenLabs
            console.log(`Generating voice with ElevenLabs for task ${taskId}...`);

            const voiceResponse = await axios.post(
                `https://api.elevenlabs.io/v1/text-to-speech/${task.voice_options.provider_voice_id}`,
                {
                    text: task.script,
                    model_id: "eleven_monolingual_v1",
                    voice_settings: {
                        stability: task.voice_options.stability || 0.5,
                        similarity_boost: task.voice_options.similarity_boost || 0.75,
                        style_weight: task.voice_options.style_weight || 0.5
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

            // Save audio file to S3
            const audioBuffer = Buffer.from(voiceResponse.data);
            const audioFilename = `talking-actor-audio-${taskId}.mp3`;
            const audioUrl = await this.uploadToStorage(audioBuffer, audioFilename);

            // Update task with audio URL
            await supabase
                .from('talking_actor_tasks')
                .update({ audio_url: audioUrl })
                .eq('id', taskId);

            // Sync audio with video using Sync.so
            console.log(`Synchronizing audio with video for task ${taskId}...`);

            const syncResponse = await axios.post(
                "https://api.sync.so/v2/generate",
                {
                    model: "lipsync-2",
                    options: {
                        output_format: "mp4"
                    },
                    input: [
                        {
                            type: "video",
                            url: task.input_video_url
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

            // Update task with Sync.so job ID
            await supabase
                .from('talking_actor_tasks')
                .update({ task_id: syncJobId })
                .eq('id', taskId);

            // Poll Sync.so until complete
            let syncVideoUrl = null;
            let attemptCount = 0;
            const maxAttempts = 120; // 10 minutes with 5-second intervals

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
                console.log(`Sync.so status for task ${taskId}: ${syncStatus.status}`);

                if (syncStatus.status === 'COMPLETED') {
                    syncVideoUrl = syncStatus.outputUrl;
                    break;
                } else if (syncStatus.status === 'FAILED' || syncStatus.status === 'REJECTED' || syncStatus.status === 'CANCELLED') {
                    // Update task as failed
                    await supabase
                        .from('talking_actor_tasks')
                        .update({
                            status: 'FAILED',
                            error_message: JSON.stringify(syncStatus)
                        })
                        .eq('id', taskId);

                    // If webhook URL is provided, notify of failure
                    if (task.webhook_url) {
                        try {
                            await axios.post(task.webhook_url, {
                                taskId: taskId,
                                status: 'FAILED',
                                error: JSON.stringify(syncStatus)
                            });
                        } catch (webhookError) {
                            console.error(`Failed to send webhook notification for task ${taskId}:`, webhookError);
                        }
                    }

                    throw new Error(`Sync.so job failed: ${JSON.stringify(syncStatus)}`);
                }

                attemptCount++;
            }

            if (!syncVideoUrl) {
                // Timed out
                await supabase
                    .from('talking_actor_tasks')
                    .update({
                        status: 'FAILED',
                        error_message: 'Timeout waiting for audio sync'
                    })
                    .eq('id', taskId);

                // If webhook URL is provided, notify of timeout
                if (task.webhook_url) {
                    try {
                        await axios.post(task.webhook_url, {
                            taskId: taskId,
                            status: 'FAILED',
                            error: 'Timeout waiting for audio sync'
                        });
                    } catch (webhookError) {
                        console.error(`Failed to send webhook notification for task ${taskId}:`, webhookError);
                    }
                }

                throw new Error('Timed out waiting for Sync.so output');
            }

            // Upload final video to S3
            try {
                // Download video from Sync.so
                const videoResponse = await axios.get(syncVideoUrl, { responseType: 'arraybuffer' });
                const videoBuffer = Buffer.from(videoResponse.data);

                // Generate unique filename for the final video
                const finalVideoFilename = `talking-actor-${taskId}.mp4`;

                // Upload to S3
                const finalVideoUrl = await this.uploadToStorage(videoBuffer, finalVideoFilename, 'video/mp4');

                // Update task with final video URL
                await supabase
                    .from('talking_actor_tasks')
                    .update({
                        status: 'COMPLETED',
                        output_video_url: finalVideoUrl,
                        completed_at: new Date()
                    })
                    .eq('id', taskId);

                // Create a user video record
                await supabase
                    .from('user_videos')
                    .insert({
                        user_id: task.user_id,
                        task_id: taskId,
                        title: `${task.actors.name} - Talking Actor Video`,
                        description: task.script.substring(0, 100) + (task.script.length > 100 ? '...' : ''),
                        video_url: finalVideoUrl,
                        thumbnail_url: task.actors.thumbnail_path,
                        actor_id: task.actor_id,
                        voice_id: task.voice_id,
                        script: task.script,
                        duration: task.settings.max_duration || task.actors.video_duration,
                        settings: {
                            original_script: task.original_script,
                            script_optimized: task.script_optimized,
                            voice_name: task.voice_options.name,
                            actor_name: task.actors.name
                        }
                    });

                // If webhook URL is provided, notify of success
                if (task.webhook_url) {
                    try {
                        await axios.post(task.webhook_url, {
                            taskId: taskId,
                            status: 'COMPLETED',
                            videoUrl: finalVideoUrl
                        });
                    } catch (webhookError) {
                        console.error(`Failed to send webhook notification for task ${taskId}:`, webhookError);
                    }
                }

                console.log(`Talking actor video generation completed for task ${taskId}`);
            } catch (uploadError) {
                console.error(`Error processing final video for task ${taskId}:`, uploadError);

                // Update task as failed
                await supabase
                    .from('talking_actor_tasks')
                    .update({
                        status: 'FAILED',
                        error_message: uploadError.toString()
                    })
                    .eq('id', taskId);

                // If webhook URL is provided, notify of failure
                if (task.webhook_url) {
                    try {
                        await axios.post(task.webhook_url, {
                            taskId: taskId,
                            status: 'FAILED',
                            error: uploadError.toString()
                        });
                    } catch (webhookError) {
                        console.error(`Failed to send webhook notification for task ${taskId}:`, webhookError);
                    }
                }

                throw uploadError;
            }
        } catch (error) {
            console.error(`Error processing talking actor task ${taskId}:`, error);

            // Update task as failed if not already updated
            await supabase
                .from('talking_actor_tasks')
                .update({
                    status: 'FAILED',
                    error_message: error.toString()
                })
                .eq('id', taskId)
                .eq('status', 'PROCESSING');

            throw error;
        }
    }

    /**
     * Upload a file to S3 storage
     * @param {Buffer} buffer - File buffer
     * @param {string} filename - Filename
     * @param {string} contentType - Content type
     * @returns {Promise<string>} - URL of uploaded file
     */
    async uploadToStorage(buffer, filename, contentType = 'audio/mpeg') {
        const params = {
            Bucket: process.env.S3_BUCKET,
            Key: filename,
            Body: buffer,
            ContentType: contentType
        };

        const uploaded = await s3.upload(params).promise();
        return uploaded.Location;
    }

    /**
     * Get task status
     * @param {string} taskId - Task ID
     * @returns {Promise<Object>} - Task status information
     */
    async getTaskStatus(taskId) {
        const { data, error } = await supabase
            .from('talking_actor_tasks')
            .select(`
                id,
                status,
                created_at,
                completed_at,
                error_message,
                output_video_url,
                settings
            `)
            .eq('id', taskId)
            .single();

        if (error) {
            throw new Error(`Task not found: ${error.message}`);
        }

        return data;
    }

    /**
     * List tasks for a user
     * @param {string} userId - User ID
     * @param {Object} options - Filter options
     * @returns {Promise<Array>} - List of tasks
     */
    async listUserTasks(userId, options = {}) {
        const {
            status = null,
            limit = 20,
            offset = 0,
            sortBy = 'created_at',
            sortDirection = 'desc'
        } = options;

        let query = supabase
            .from('talking_actor_tasks')
            .select(`
                id,
                status,
                created_at,
                completed_at,
                error_message,
                output_video_url,
                settings,
                actors (id, name, thumbnail_path),
                voice_options (id, name)
            `)
            .eq('user_id', userId);

        // Apply status filter if provided
        if (status) {
            query = query.eq('status', status);
        }

        // Apply sorting
        query = query.order(sortBy, { ascending: sortDirection === 'asc' });

        // Apply pagination
        query = query.range(offset, offset + limit - 1);

        const { data, error } = await query;

        if (error) {
            throw new Error(`Failed to list tasks: ${error.message}`);
        }

        return data;
    }

    /**
     * Cancel a task
     * @param {string} taskId - Task ID to cancel
     * @param {string} userId - User ID (for authorization)
     * @returns {Promise<boolean>} - Success status
     */
    async cancelTask(taskId, userId) {
        // First check if the task exists and belongs to the user
        const { data: task, error: taskError } = await supabase
            .from('talking_actor_tasks')
            .select('id, user_id, status, task_id')
            .eq('id', taskId)
            .eq('user_id', userId)
            .single();

        if (taskError || !task) {
            throw new Error('Task not found or unauthorized');
        }

        // Only allow cancellation of pending or processing tasks
        if (task.status !== 'PENDING' && task.status !== 'PROCESSING') {
            throw new Error(`Cannot cancel task with status: ${task.status}`);
        }

        // If there's a Sync.so job ID, try to cancel it
        if (task.task_id && task.status === 'PROCESSING') {
            try {
                await axios.delete(
                    `https://api.sync.so/v2/generate/${task.task_id}`,
                    {
                        headers: {
                            "x-api-key": process.env.SYNCSO_API_KEY
                        }
                    }
                );
            } catch (syncError) {
                console.error(`Error cancelling Sync.so job for task ${taskId}:`, syncError);
                // Continue with local cancellation even if the API call fails
            }
        }

        // Update task status to CANCELLED
        const { error: updateError } = await supabase
            .from('talking_actor_tasks')
            .update({
                status: 'CANCELLED',
                error_message: 'Task cancelled by user'
            })
            .eq('id', taskId);

        if (updateError) {
            throw new Error(`Failed to cancel task: ${updateError.message}`);
        }

        return true;
    }

    /**
     * Get available voices
     * @param {Object} filters - Filter options
     * @returns {Promise<Array>} - List of voices
     */
    async getVoices(filters = {}) {
        const {
            gender = null,
            isPremium = null,
            limit = 100
        } = filters;

        let query = supabase
            .from('voice_options')
            .select('*')
            .eq('is_active', true);

        if (gender) {
            query = query.eq('gender', gender);
        }

        if (isPremium !== null) {
            query = query.eq('is_premium', isPremium);
        }

        query = query.limit(limit);

        const { data, error } = await query;

        if (error) {
            throw new Error(`Failed to get voices: ${error.message}`);
        }

        return data;
    }

    /**
     * Get script templates
     * @param {Object} filters - Filter options
     * @returns {Promise<Array>} - List of script templates
     */
    async getScriptTemplates(filters = {}) {
        const {
            category = null,
            isPremium = null,
            limit = 20
        } = filters;

        let query = supabase
            .from('script_templates')
            .select('*');

        if (category) {
            query = query.eq('category', category);
        }

        if (isPremium !== null) {
            query = query.eq('is_premium', isPremium);
        }

        query = query.limit(limit);

        const { data, error } = await query;

        if (error) {
            throw new Error(`Failed to get script templates: ${error.message}`);
        }

        return data;
    }
}

export { TalkingActorService };
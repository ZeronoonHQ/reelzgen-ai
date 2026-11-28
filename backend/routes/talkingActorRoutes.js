// talkingActorRoutes.js
import express from 'express';
import { TalkingActorService } from './talkingActorService.js';
import { supabase } from '../config/supabase.js';

const router = express.Router();
const talkingActorService = new TalkingActorService();

// Middleware to check if user has access to premium content
const checkPremiumAccess = async (req, res, next) => {
    try {
        // Get userId from request body instead of auth
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ error: 'Missing userId in request' });
        }

        const { data: user, error } = await supabase
            .from('users')
            .select('subscription_tier')
            .eq('id', userId)
            .single();

        if (error) {
            return res.status(404).json({ error: 'User not found' });
        }

        req.isPremiumUser = user.subscription_tier === 'premium';
        next();
    } catch (error) {
        console.error('Error checking premium access:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * @api {post} /api/talking-actor/generate Generate talking actor video
 * @apiName GenerateTalkingActor
 * @apiGroup TalkingActor
 * @apiDescription Generate a video of an actor talking with synchronized lip movements
 *
 * @apiParam {String} userId ID of the user making the request
 * @apiParam {String} actorId ID of the actor to use
 * @apiParam {String} voiceId ID of the voice to use
 * @apiParam {String} script The text for the actor to speak
 * @apiParam {Boolean} [optimizeScript=true] Whether to optimize the script for the video duration
 * @apiParam {String} [webhookUrl] Optional URL for webhook notifications
 * @apiParam {Number} [maxDuration] Optional maximum duration in seconds
 */
router.post('/generate', async (req, res) => {
    try {
        const { userId, actorId, voiceId, script, optimizeScript, webhookUrl, maxDuration } = req.body;

        // Validate required fields
        if (!userId || !actorId || !voiceId || !script) {
            return res.status(400).json({
                error: 'Missing required parameters: userId, actorId, voiceId, and script are required'
            });
        }

        // Check access to premium content if needed
        if (!req.isPremiumUser) {
            // Check if the actor is premium
            const { data: actor } = await supabase
                .from('actors')
                .select('usage_rights')
                .eq('id', actorId)
                .single();

            // if (actor && actor.usage_rights !== 'free') {
            //     return res.status(403).json({ error: 'Premium subscription required for this actor' });
            // }

            // Check if the voice is premium
            const { data: voice } = await supabase
                .from('voice_options')
                .select('is_premium')
                .eq('id', voiceId)
                .single();

            // if (voice && voice.is_premium) {
            //     return res.status(403).json({ error: 'Premium subscription required for this voice' });
            // }
        }

        // Initialize video generation
        const result = await talkingActorService.generateVideo({
            userId,
            actorId,
            voiceId,
            script,
            optimizeScript: optimizeScript !== false, // Default to true
            webhookUrl,
            maxDuration
        });

        // Start processing task asynchronously
        talkingActorService.processTask(result.taskId).catch(error => {
            console.error(`Error processing task ${result.taskId}:`, error);
        });

        return res.status(200).json(result);
    } catch (error) {
        console.error('Error generating talking actor video:', error);
        return res.status(500).json({ error: error.message || 'Failed to generate talking actor video' });
    }
});

/**
 * @api {get} /api/talking-actor/status/:taskId Get task status
 * @apiName GetTaskStatus
 * @apiGroup TalkingActor
 * @apiDescription Get the status of a talking actor video generation task
 *
 * @apiParam {String} taskId Task ID to check
 * @apiParam {String} userId ID of the user making the request (in query)
 */
router.get('/status/:taskId', async (req, res) => {
    try {
        const { taskId } = req.params;
        const { userId } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing userId in request' });
        }

        // First verify the task belongs to the user
        const { data: task, error } = await supabase
            .from('talking_actor_tasks')
            .select('user_id')
            .eq('id', taskId)
            .single();

        if (error || !task) {
            return res.status(404).json({ error: 'Task not found' });
        }

        if (task.user_id !== userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const status = await talkingActorService.getTaskStatus(taskId);
        return res.status(200).json(status);
    } catch (error) {
        console.error('Error getting task status:', error);
        return res.status(500).json({ error: error.message || 'Failed to get task status' });
    }
});

/**
 * @api {get} /api/talking-actor/tasks List user tasks
 * @apiName ListTasks
 * @apiGroup TalkingActor
 * @apiDescription List talking actor video generation tasks for the current user
 *
 * @apiParam {String} userId ID of the user making the request
 * @apiParam {String} [status] Optional status filter
 * @apiParam {Number} [limit=20] Number of items to return
 * @apiParam {Number} [offset=0] Offset for pagination
 * @apiParam {String} [sortBy=created_at] Field to sort by
 * @apiParam {String} [sortDirection=desc] Sort direction (asc/desc)
 */
router.get('/tasks', async (req, res) => {
    try {
        const { userId, status, limit, offset, sortBy, sortDirection } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing userId in request' });
        }

        const tasks = await talkingActorService.listUserTasks(userId, {
            status,
            limit: limit ? parseInt(limit) : 20,
            offset: offset ? parseInt(offset) : 0,
            sortBy: sortBy || 'created_at',
            sortDirection: sortDirection || 'desc'
        });

        return res.status(200).json(tasks);
    } catch (error) {
        console.error('Error listing tasks:', error);
        return res.status(500).json({ error: error.message || 'Failed to list tasks' });
    }
});

/**
 * @api {post} /api/talking-actor/cancel/:taskId Cancel task
 * @apiName CancelTask
 * @apiGroup TalkingActor
 * @apiDescription Cancel a talking actor video generation task
 *
 * @apiParam {String} taskId Task ID to cancel
 * @apiParam {String} userId ID of the user making the request (in body)
 */
router.post('/cancel/:taskId', async (req, res) => {
    try {
        const { taskId } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ error: 'Missing userId in request' });
        }

        const result = await talkingActorService.cancelTask(taskId, userId);
        return res.status(200).json({ success: result });
    } catch (error) {
        console.error('Error cancelling task:', error);
        return res.status(500).json({ error: error.message || 'Failed to cancel task' });
    }
});

/**
 * @api {get} /api/talking-actor/voices Get available voices
 * @apiName GetVoices
 * @apiGroup TalkingActor
 * @apiDescription Get available voices for talking actor videos
 *
 * @apiParam {String} userId ID of the user making the request
 * @apiParam {String} [gender] Optional gender filter
 * @apiParam {Boolean} [isPremium] Optional premium filter
 */
router.get('/voices', async (req, res) => {
    try {
        const { userId, gender, isPremium } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing userId in request' });
        }

        // Check if user is premium
        const { data: user, error } = await supabase
            .from('users')
            .select('subscription_tier')
            .eq('id', userId)
            .single();

        if (error) {
            return res.status(404).json({ error: 'User not found' });
        }

        // const isPremiumUser = user.subscription_tier === 'premium';
        const isPremiumUser = true;

        // Non-premium users can only see non-premium voices
        const filters = {
            gender: gender || null,
            isPremium: isPremiumUser ? (isPremium === 'true') : false
        };

        const voices = await talkingActorService.getVoices(filters);
        return res.status(200).json(voices);
    } catch (error) {
        console.error('Error getting voices:', error);
        return res.status(500).json({ error: error.message || 'Failed to get voices' });
    }
});

/**
 * @api {get} /api/talking-actor/templates Get script templates
 * @apiName GetScriptTemplates
 * @apiGroup TalkingActor
 * @apiDescription Get script templates for talking actor videos
 *
 * @apiParam {String} userId ID of the user making the request
 * @apiParam {String} [category] Optional category filter
 */
router.get('/templates', async (req, res) => {
    try {
        const { userId, category } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing userId in request' });
        }

        // Check if user is premium
        const { data: user, error } = await supabase
            .from('users')
            .select('subscription_tier')
            .eq('id', userId)
            .single();

        if (error) {
            return res.status(404).json({ error: 'User not found' });
        }

        // const isPremiumUser = user.subscription_tier === 'premium';
        const isPremiumUser = true;

        const filters = {
            category: category || null,
            isPremium: isPremiumUser ? null : false // Non-premium users can only see non-premium templates
        };

        const templates = await talkingActorService.getScriptTemplates(filters);
        return res.status(200).json(templates);
    } catch (error) {
        console.error('Error getting script templates:', error);
        return res.status(500).json({ error: error.message || 'Failed to get script templates' });
    }
});

/**
 * @api {get} /api/talking-actor/videos Get user videos
 * @apiName GetUserVideos
 * @apiGroup TalkingActor
 * @apiDescription Get user's completed talking actor videos
 *
 * @apiParam {String} userId ID of the user making the request
 * @apiParam {Boolean} [isStarred] Optional filter for starred videos
 * @apiParam {Number} [limit=20] Number of items to return
 * @apiParam {Number} [offset=0] Offset for pagination
 */
router.get('/videos', async (req, res) => {
    try {
        const { userId, isStarred, limit, offset } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing userId in request' });
        }

        let query = supabase
            .from('user_videos')
            .select(`
                id,
                title,
                description,
                video_url,
                thumbnail_url,
                created_at,
                is_starred,
                view_count,
                actors (id, name),
                voice_options (id, name)
            `)
            .eq('user_id', userId);

        if (isStarred !== undefined) {
            query = query.eq('is_starred', isStarred === 'true');
        }

        query = query.order('created_at', { ascending: false })
            .range(
                offset ? parseInt(offset) : 0,
                (offset ? parseInt(offset) : 0) + (limit ? parseInt(limit) : 20) - 1
            );

        const { data, error } = await query;

        if (error) {
            throw new Error(`Failed to get videos: ${error.message}`);
        }

        return res.status(200).json(data);
    } catch (error) {
        console.error('Error getting user videos:', error);
        return res.status(500).json({ error: error.message || 'Failed to get user videos' });
    }
});

/**
 * @api {post} /api/talking-actor/videos/:id/star Toggle star status
 * @apiName ToggleStarVideo
 * @apiGroup TalkingActor
 * @apiDescription Toggle the starred status of a user video
 *
 * @apiParam {String} id Video ID to toggle star status
 * @apiParam {String} userId ID of the user making the request (in body)
 */
router.post('/videos/:id/star', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ error: 'Missing userId in request' });
        }

        // Get current star status
        const { data: video, error } = await supabase
            .from('user_videos')
            .select('is_starred')
            .eq('id', id)
            .eq('user_id', userId)
            .single();

        if (error || !video) {
            return res.status(404).json({ error: 'Video not found' });
        }

        // Toggle star status
        const newStarStatus = !video.is_starred;

        const { error: updateError } = await supabase
            .from('user_videos')
            .update({ is_starred: newStarStatus })
            .eq('id', id)
            .eq('user_id', userId);

        if (updateError) {
            throw new Error(`Failed to update star status: ${updateError.message}`);
        }

        return res.status(200).json({ isStarred: newStarStatus });
    } catch (error) {
        console.error('Error toggling star status:', error);
        return res.status(500).json({ error: error.message || 'Failed to toggle star status' });
    }
});

export default router;
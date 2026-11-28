import { renderUGCVideo } from '../services/renderService.js';
import logger from '../utils/logger.js';
import { supabase } from '../config/supabase.js';

/**
 * API handler for triggering UGC video renders
 * Mounted at POST /trigger-render
 */
export default async function handler(req, res) {
    // Only allow POST requests
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    // Get auth token from header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        logger.warn('Missing or invalid authorization header');
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const token = authHeader.substring(7); // Remove "Bearer " prefix

    try {
        // Extract parameters from request body
        const { videoId, userId } = req.body;

        if (!videoId || !userId) {
            logger.warn('Missing required parameters', { videoId, userId });
            return res.status(400).json({ error: 'Missing required parameters' });
        }

        // Verify user authentication
        logger.info('Verifying user authentication', { userId });
        const { data: authData, error: authError } = await supabase.auth.getUser(token);

        if (authError || !authData.user || authData.user.id !== userId) {
            logger.error('Authentication failed', {
                userId,
                authError,
                tokenValid: !!authData.user,
                tokenMatch: authData.user ? authData.user.id === userId : false
            });
            return res.status(401).json({ error: 'Unauthorized' });
        }

        // Fetch video data from database
        logger.info('Fetching video data', { videoId, userId });
        const { data: videoData, error: videoError } = await supabase
            .from('ugc_videos')
            .select(`
        *,
        templates:ugc_templates(*),
        creators:creators(*, ai_models(*))
      `)
            .eq('id', videoId)
            .eq('user_id', userId)
            .single();

        if (videoError || !videoData) {
            logger.error('Error fetching video data', { videoId, error: videoError });
            return res.status(404).json({ error: 'Video not found' });
        }

        // Determine the correct video URL source based on template or creator
        let avatarVideoUrl;
        if (videoData.template_id) {
            avatarVideoUrl = videoData.templates.video_url;
            logger.debug('Using template video URL', {
                templateId: videoData.template_id,
                url: avatarVideoUrl?.substring(0, 40) + '...' // Truncate for logging
            });
        } else if (videoData.creator_id) {
            // Get the video URL directly from the creator
            avatarVideoUrl = videoData.creators.video_url;

            // Fallback to ai_models.video_url if the creator doesn't have a direct video URL
            if (!avatarVideoUrl && videoData.creators.ai_models) {
                avatarVideoUrl = videoData.creators.ai_models.video_url;
            }

            logger.debug('Using creator video URL', {
                creatorId: videoData.creator_id,
                url: avatarVideoUrl?.substring(0, 40) + '...' // Truncate for logging
            });
        } else {
            logger.error('No valid video source found', { videoId });
            return res.status(400).json({ error: 'No valid video source found' });
        }

        if (!avatarVideoUrl) {
            logger.error('Video URL is undefined', { videoId });
            return res.status(400).json({ error: 'Video URL is undefined' });
        }

        // Start the render process asynchronously
        logger.info('Starting render process', { videoId });

        // We don't want to await the full render as it might take a while
        // Just kick off the process and return success response
        renderUGCVideo({
            videoId,
            userId,
            hookText: videoData.hook_text,
            avatarVideoUrl,
            textPosition: videoData.text_position || 'bottom'
        }).catch(error => {
            logger.error('Async render process failed', { videoId, error: error.message });
        });

        // Return immediate success response
        return res.status(200).json({
            success: true,
            message: 'Render process started',
            videoId
        });

    } catch (error) {
        logger.error('Exception in trigger-render endpoint', { error: error.message, stack: error.stack });
        return res.status(500).json({ error: 'Internal server error' });
    }
}
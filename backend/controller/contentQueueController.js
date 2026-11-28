// server/controllers/contentQueueController.js
import express from 'express';
import { supabase } from '../config/supabase.js';
import logger from '../utils/logger.js';
import { ContentScheduler } from '../services/contentScheduler.js';

const router = express.Router();
const contentScheduler = new ContentScheduler();

/**
 * Get content queue items for a user
 * @route GET /api/content/queue
 */
export const getContentQueue = async (req, res) => {
    try {
        const { userId, status, limit = 20, offset = 0 } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // Build query
        let query = supabase
            .from('content_queue')
            .select(`
        *,
        automations (id, name, account_name, account_type)
      `)
            .eq('user_id', userId)
            .order('scheduled_date', { ascending: false })
            .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

        // Add status filter if provided
        if (status) {
            query = query.eq('status', status);
        }

        const { data, error, count } = await query;

        if (error) {
            logger.error('Error fetching content queue:', error);
            return res.status(500).json({ error: 'Failed to fetch content queue' });
        }

        return res.json({
            items: data || [],
            total: count || 0
        });
    } catch (error) {
        logger.error('Exception in getContentQueue:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Get a single content queue item
 * @route GET /api/content/queue/:id
 */
export const getContentQueueItem = async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        const { data, error } = await supabase
            .from('content_queue')
            .select(`
        *,
        automations (id, name, account_name, account_type)
      `)
            .eq('id', id)
            .eq('user_id', userId)
            .single();

        if (error) {
            logger.error(`Error fetching content queue item ${id}:`, error);
            return res.status(404).json({ error: 'Content queue item not found' });
        }

        return res.json(data);
    } catch (error) {
        logger.error('Exception in getContentQueueItem:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Approve a content queue item
 * @route POST /api/content/queue/:id/approve
 */
export const approveContent = async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // First check if the item exists and is pending approval
        const { data: item, error: fetchError } = await supabase
            .from('content_queue')
            .select('*')
            .eq('id', id)
            .eq('user_id', userId)
            .eq('status', 'pending_approval')
            .single();

        if (fetchError || !item) {
            logger.error(`Error fetching content queue item ${id} for approval:`, fetchError);
            return res.status(404).json({ error: 'Content queue item not found or not pending approval' });
        }

        // Update the queue item status
        const { error: updateError } = await supabase
            .from('content_queue')
            .update({
                status: 'completed',
                updated_at: new Date().toISOString()
            })
            .eq('id', id);

        if (updateError) {
            logger.error(`Error updating content queue item ${id}:`, updateError);
            return res.status(500).json({ error: 'Failed to approve content' });
        }

        // Add to generated content collection
        const { data: content, error: contentError } = await supabase
            .from('generated_content')
            .insert({
                user_id: userId,
                automation_id: item.automation_id,
                queue_id: id,
                content_type: item.post_type,
                video_url: item.video_url,
                status: 'ready'
            })
            .select()
            .single();

        if (contentError) {
            logger.error(`Error creating generated content for queue item ${id}:`, contentError);
            // Continue anyway, as the approval was successful
        }

        return res.json({
            success: true,
            message: 'Content approved successfully',
            contentId: content?.id
        });
    } catch (error) {
        logger.error('Exception in approveContent:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Reject a content queue item
 * @route POST /api/content/queue/:id/reject
 */
export const rejectContent = async (req, res) => {
    try {
        const { id } = req.params;
        const { userId, feedback } = req.body;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // First check if the item exists and is pending approval
        const { data: item, error: fetchError } = await supabase
            .from('content_queue')
            .select('*')
            .eq('id', id)
            .eq('user_id', userId)
            .eq('status', 'pending_approval')
            .single();

        if (fetchError || !item) {
            logger.error(`Error fetching content queue item ${id} for rejection:`, fetchError);
            return res.status(404).json({ error: 'Content queue item not found or not pending approval' });
        }

        // Update the queue item status
        const { error: updateError } = await supabase
            .from('content_queue')
            .update({
                status: 'rejected',
                error_message: feedback || 'Content rejected by user',
                updated_at: new Date().toISOString()
            })
            .eq('id', id);

        if (updateError) {
            logger.error(`Error updating content queue item ${id}:`, updateError);
            return res.status(500).json({ error: 'Failed to reject content' });
        }

        return res.json({
            success: true,
            message: 'Content rejected successfully'
        });
    } catch (error) {
        logger.error('Exception in rejectContent:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Regenerate content for a queue item
 * @route POST /api/content/queue/:id/regenerate
 */
export const regenerateContent = async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // First check if the item exists
        const { data: item, error: fetchError } = await supabase
            .from('content_queue')
            .select('*')
            .eq('id', id)
            .eq('user_id', userId)
            .single();

        if (fetchError || !item) {
            logger.error(`Error fetching content queue item ${id} for regeneration:`, fetchError);
            return res.status(404).json({ error: 'Content queue item not found' });
        }

        // Update the queue item status to queued
        const { error: updateError } = await supabase
            .from('content_queue')
            .update({
                status: 'queued',
                content_id: null,
                video_url: null,
                error_message: null,
                updated_at: new Date().toISOString()
            })
            .eq('id', id);

        if (updateError) {
            logger.error(`Error updating content queue item ${id}:`, updateError);
            return res.status(500).json({ error: 'Failed to queue content for regeneration' });
        }

        // Trigger the content generation process
        try {
            // Get the queue item again with fresh data
            const { data: freshItem } = await supabase
                .from('content_queue')
                .select('*')
                .eq('id', id)
                .single();

            // Get automation data
            const { data: automation } = await supabase
                .from('automations')
                .select('*')
                .eq('id', freshItem.automation_id)
                .single();

            // Get user data
            const { data: userData } = await supabase
                .from('users')
                .select('*')
                .eq('id', userId)
                .single();

            // Process the queue item
            await contentScheduler.generateContentForQueueItem(freshItem);

            return res.json({
                success: true,
                message: 'Content regeneration started successfully'
            });
        } catch (genError) {
            logger.error(`Error regenerating content for queue item ${id}:`, genError);

            // Update with error state
            await supabase
                .from('content_queue')
                .update({
                    status: 'failed',
                    error_message: 'Error starting regeneration: ' + genError.message,
                    updated_at: new Date().toISOString()
                })
                .eq('id', id);

            return res.status(500).json({ error: 'Failed to regenerate content' });
        }
    } catch (error) {
        logger.error('Exception in regenerateContent:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Get generated content for a user
 * @route GET /api/content/generated
 */
export const getGeneratedContent = async (req, res) => {
    try {
        const { userId, status, limit = 20, offset = 0 } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // Build query
        let query = supabase
            .from('generated_content')
            .select(`
        *,
        automations (id, name, account_name, account_type)
      `)
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

        // Add status filter if provided
        if (status) {
            query = query.eq('status', status);
        }

        const { data, error, count } = await query;

        if (error) {
            logger.error('Error fetching generated content:', error);
            return res.status(500).json({ error: 'Failed to fetch generated content' });
        }

        return res.json({
            items: data || [],
            total: count || 0
        });
    } catch (error) {
        logger.error('Exception in getGeneratedContent:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Manually trigger content generation for an automation
 * @route POST /api/content/generate
 */
export const triggerContentGeneration = async (req, res) => {
    try {
        const { userId, automationId } = req.body;

        if (!userId || !automationId) {
            return res.status(400).json({ error: 'Missing required parameters: userId and automationId' });
        }

        // Get the automation data
        const { data: automation, error: autoError } = await supabase
            .from('automations')
            .select('*')
            .eq('id', automationId)
            .eq('user_id', userId)
            .single();

        if (autoError || !automation) {
            logger.error(`Error fetching automation ${automationId}:`, autoError);
            return res.status(404).json({ error: 'Automation not found' });
        }

        // Create content immediately
        try {
            await contentScheduler.createContentFromAutomation(automation);

            return res.json({
                success: true,
                message: 'Content generation started successfully'
            });
        } catch (genError) {
            logger.error(`Error generating content for automation ${automationId}:`, genError);
            return res.status(500).json({ error: 'Failed to generate content' });
        }
    } catch (error) {
        logger.error('Exception in triggerContentGeneration:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Get content suggestions for a user
 * @route GET /api/content/suggestions
 */
export const getContentSuggestions = async (req, res) => {
    try {
        const { userId, startDate, endDate, limit = 50 } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'Missing required parameter: userId' });
        }

        // Build query
        let query = supabase
            .from('content_suggestions')
            .select('*')
            .eq('user_id', userId)
            .order('suggested_date', { ascending: true })
            .limit(parseInt(limit));

        // Add date range filters if provided
        if (startDate) {
            query = query.gte('suggested_date', startDate);
        }

        if (endDate) {
            query = query.lte('suggested_date', endDate);
        }

        const { data, error } = await query;

        if (error) {
            logger.error('Error fetching content suggestions:', error);
            return res.status(500).json({ error: 'Failed to fetch content suggestions' });
        }

        return res.json(data || []);
    } catch (error) {
        logger.error('Exception in getContentSuggestions:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Register API routes
 */
router.get('/queue', getContentQueue);
router.get('/queue/:id', getContentQueueItem);
router.post('/queue/:id/approve', approveContent);
router.post('/queue/:id/reject', rejectContent);
router.post('/queue/:id/regenerate', regenerateContent);
router.get('/generated', getGeneratedContent);
router.post('/generate', triggerContentGeneration);
router.get('/suggestions', getContentSuggestions);

export default router;
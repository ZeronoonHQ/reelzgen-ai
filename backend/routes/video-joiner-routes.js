// video-joiner-routes.js
import express from 'express';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import multer from 'multer';
import axios from 'axios';
import logger from '../utils/logger.js';
import { processVideoJoining } from '../services/video-joiner-processor.js';
import { supabase } from "../config/supabase.js";
import bodyParser from "body-parser";

const router = express.Router();

// Resolve __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Temporary directory for processing
const tempDir = path.join(__dirname, '../temp');
if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
}

// Setup multer for form-data parsing
const upload = multer();

/**
 * Process two videos and join them with optional transition
 * POST /api/video-joiner/process
 */
router.post('/process', upload.none(), async (req, res) => {
    try {
        // Log the request body to see what's being received
        console.log("Request body:", req.body);

        // Extract data from request body
        const userId = req.body.userId;
        const firstVideoUrl = req.body.firstVideoUrl;
        const secondVideoUrl = req.body.secondVideoUrl;
        const transition = req.body.transition || 'none';
        const title = req.body.title || 'Untitled Join Project';

        console.log("Processing params:", { userId, firstVideoUrl, secondVideoUrl, transition, title });

        // Validate required parameters
        if (!userId || !firstVideoUrl || !secondVideoUrl) {
            return res.status(400).json({
                success: false,
                error: 'Missing required parameters: userId, firstVideoUrl, and secondVideoUrl are required'
            });
        }

        // Create unique task ID
        const taskId = uuidv4();

        // Insert the task into Supabase
        const { data, error } = await supabase
            .from('video_join_projects')
            .insert([
                {
                    id: taskId,
                    user_id: userId,
                    title,
                    status: 'pending',
                    first_video_url: firstVideoUrl,
                    second_video_url: secondVideoUrl,
                    transition_type: transition
                }
            ])
            .select();

        if (error) {
            logger.error('Error creating video join project in database:', error);
            return res.status(500).json({
                success: false,
                error: 'Failed to create video join project in database'
            });
        }

        // Send response to client
        res.status(200).json({
            success: true,
            taskId,
            message: 'Video joining process started'
        });

        // Process in the background
        processVideoJoining({
            data: {
                taskId,
                userId,
                firstVideoUrl,
                secondVideoUrl,
                transition,
                title
            },
            supabase
        }).catch(error => {
            logger.error(`Background processing error: ${error.message}`);

            // Update the task status in Supabase to failed
            supabase
                .from('video_join_projects')
                .update({
                    status: 'failed',
                    error_message: error.message || 'Unknown error'
                })
                .eq('id', taskId)
                .then(({ error: updateError }) => {
                    if (updateError) {
                        logger.error('Error updating task status in database:', updateError);
                    }
                });
        });

        logger.info(`Video joining task created: ${taskId} for user: ${userId}`);

    } catch (error) {
        logger.error('Error creating video joining task', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to start video joining process'
        });
    }
});

/**
 * Check status of a video joining task
 * GET /api/video-joiner/status/:id
 */
router.get('/status/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.query;

        if (!id || !userId) {
            return res.status(400).json({
                success: false,
                error: 'Task ID and user ID are required'
            });
        }

        // Get the task from Supabase
        const { data: task, error } = await supabase
            .from('video_join_projects')
            .select('*')
            .eq('id', id)
            .eq('user_id', userId)
            .single();

        if (error) {
            logger.error('Error fetching task from database:', error);
            return res.status(404).json({
                success: false,
                error: 'Task not found'
            });
        }

        if (!task) {
            return res.status(404).json({
                success: false,
                error: 'Task not found'
            });
        }

        // Return task status
        return res.status(200).json({
            success: true,
            status: task.status,
            output_video_url: task.status === 'completed' ? task.output_video_url : null,
            error_message: task.error_message
        });

    } catch (error) {
        logger.error('Error checking task status', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to check task status'
        });
    }
});

/**
 * Get all video join projects for a user
 * GET /api/video-joiner/projects
 */
router.get('/projects', async (req, res) => {
    try {
        const { userId } = req.query;

        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'User ID is required'
            });
        }

        // Get all projects for the user from Supabase
        const { data: projects, error } = await supabase
            .from('video_join_projects')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (error) {
            logger.error('Error fetching projects from database:', error);
            return res.status(500).json({
                success: false,
                error: 'Failed to fetch projects'
            });
        }

        return res.status(200).json({
            success: true,
            projects
        });

    } catch (error) {
        logger.error('Error fetching projects', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to fetch projects'
        });
    }
});

/**
 * Delete a video join project
 * DELETE /api/video-joiner/projects/:id
 */
router.delete('/projects/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.body;

        if (!id || !userId) {
            return res.status(400).json({
                success: false,
                error: 'Project ID and user ID are required'
            });
        }

        // Delete the project from Supabase
        const { error } = await supabase
            .from('video_join_projects')
            .delete()
            .eq('id', id)
            .eq('user_id', userId);

        if (error) {
            logger.error('Error deleting project from database:', error);
            return res.status(500).json({
                success: false,
                error: 'Failed to delete project'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Project deleted successfully'
        });

    } catch (error) {
        logger.error('Error deleting project', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to delete project'
        });
    }
});

/**
 * Cancel a video joining task
 * POST /api/video-joiner/cancel/:id
 */
router.post('/cancel/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.body;

        if (!id || !userId) {
            return res.status(400).json({
                success: false,
                error: 'Task ID and user ID are required'
            });
        }

        // Update the task status in Supabase
        const { error } = await supabase
            .from('video_join_projects')
            .update({
                status: 'cancelled'
            })
            .eq('id', id)
            .eq('user_id', userId);

        if (error) {
            logger.error('Error updating task status in database:', error);
            return res.status(500).json({
                success: false,
                error: 'Failed to cancel task'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Task cancelled successfully'
        });

    } catch (error) {
        logger.error('Error cancelling task', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to cancel task'
        });
    }
});

export default router;
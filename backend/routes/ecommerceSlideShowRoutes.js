// routes/ecommerceSlideShowRoutes.js
import express from 'express';
import { supabase } from '../config/supabase.js';
import { v4 as uuidv4 } from 'uuid';
import multer from 'multer';
import path from 'path';
import os from 'os';
import fs from 'fs-extra';
import { processEcommerceSlideshow, updateSlideshowStatus } from '../services/ecommerceSlideShowService.js';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const tempDir = path.join(os.tmpdir(), 'ecommerce-slideshow-uploads');
        fs.ensureDirSync(tempDir);
        cb(null, tempDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB max size
    },
    fileFilter: (req, file, cb) => {
        // Only accept images
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'), false);
        }
    }
});

// Logger
const logger = {
    info: (message, data) => {
        console.log(`[ECOM_ROUTES INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[ECOM_ROUTES WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[ECOM_ROUTES ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[ECOM_ROUTES DEBUG] ${message}`, data || '');
    }
};

// Create a new e-commerce slideshow
router.post('/ecommerce-slideshows', upload.single('productImage'), async (req, res) => {
    try {
        const { title, productDescription, storyIdea, userId, avatarType } = req.body;
        const productImage = req.file;

        if (!title || !productDescription || !storyIdea || !userId || !productImage) {
            return res.status(400).json({
                error: 'Missing required fields. Please provide title, productDescription, storyIdea, userId, and productImage.'
            });
        }

        logger.info('Creating new e-commerce slideshow', { title, userId });

        // Create database record
        const slideshowId = uuidv4();
        const { error } = await supabase
            .from('ecommerce_slideshows')
            .insert({
                id: slideshowId,
                title,
                product_description: productDescription,
                story_idea: storyIdea,
                user_id: userId,
                avatar_type: avatarType || 'default',
                status: 'processing',
                created_at: new Date().toISOString()
            });

        if (error) {
            logger.error('Database insert error', error);
            return res.status(500).json({ error: 'Database error. Please try again.' });
        }

        // Process asynchronously
        processEcommerceSlideshow(slideshowId, req.body, productImage)
            .catch(error => {
                logger.error(`Error processing e-commerce slideshow ${slideshowId}:`, error);
                updateSlideshowStatus(slideshowId, 'failed', `Processing failed: ${error.message}`);
            });

        res.status(201).json({
            message: 'E-commerce slideshow creation started',
            slideshowId
        });
    } catch (error) {
        logger.error('Error creating e-commerce slideshow:', error);
        res.status(500).json({ error: 'An unexpected error occurred. Please try again.' });
    }
});

// Get e-commerce slideshow status
router.get('/ecommerce-slideshows/:id/status', async (req, res) => {
    try {
        const { id } = req.params;

        const { data, error } = await supabase
            .from('ecommerce_slideshows')
            .select('status, error_message, remotion_status, remotion_progress')
            .eq('id', id)
            .single();

        if (error) {
            logger.error('Error fetching slideshow status', error);
            return res.status(404).json({ error: 'Slideshow not found' });
        }

        res.json({
            status: data.status,
            error: data.error_message,
            remotionStatus: data.remotion_status,
            progress: data.remotion_progress
        });
    } catch (error) {
        logger.error('Error getting slideshow status:', error);
        res.status(500).json({ error: 'Failed to get slideshow status' });
    }
});

// Get all e-commerce slideshows for a user
router.get('/ecommerce-slideshows/user/:userId', async (req, res) => {
    try {
        const { userId } = req.params;

        const { data, error } = await supabase
            .from('ecommerce_slideshows')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (error) {
            logger.error('Error fetching user slideshows', error);
            return res.status(500).json({ error: 'Failed to fetch slideshows' });
        }

        res.json({ slideshows: data });
    } catch (error) {
        logger.error('Error getting user slideshows:', error);
        res.status(500).json({ error: 'Failed to get user slideshows' });
    }
});

// Get a specific e-commerce slideshow
router.get('/ecommerce-slideshows/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const { data, error } = await supabase
            .from('ecommerce_slideshows')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            logger.error('Error fetching slideshow', error);
            return res.status(404).json({ error: 'Slideshow not found' });
        }

        // Get the scenes for this slideshow
        const { data: scenes, error: scenesError } = await supabase
            .from('ecommerce_slideshow_scenes')
            .select('*')
            .eq('slideshow_id', id)
            .order('scene_order', { ascending: true });

        if (scenesError) {
            logger.error('Error fetching slideshow scenes', scenesError);
            return res.status(500).json({ error: 'Failed to fetch slideshow scenes' });
        }

        res.json({
            slideshow: data,
            scenes: scenes || []
        });
    } catch (error) {
        logger.error('Error getting slideshow details:', error);
        res.status(500).json({ error: 'Failed to get slideshow details' });
    }
});

export default router;
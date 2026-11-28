// routes/slideshowRoutes.js
import express from 'express';
import {supabase} from '../config/supabase.js';
import { processSlideshow } from '../services/slideshowService.js';

const router = express.Router();

// Get all slideshows for a user
router.get('/narrated-slideshows', async (req, res) => {
    try {
        const { userId } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'User ID is required' });
        }

        const { data, error } = await supabase
            .from('narrated_slideshows')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (error) {
            throw error;
        }

        return res.json(data || []);
    } catch (error) {
        console.error('Error fetching slideshows:', error);
        return res.status(500).json({ error: 'Failed to fetch slideshows' });
    }
});

// Get a single slideshow by ID
router.get('/narrated-slideshows/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const { data, error } = await supabase
            .from('narrated_slideshows')
            .select(`
                *,
                slideshow_scenes(*)
            `)
            .eq('id', id)
            .single();

        if (error) {
            return res.status(404).json({ error: 'Slideshow not found' });
        }

        return res.json(data);
    } catch (error) {
        console.error('Error fetching slideshow:', error);
        return res.status(500).json({ error: 'Failed to fetch slideshow' });
    }
});

// Create a new slideshow
router.post('/narrated-slideshows', async (req, res) => {
    try {
        const { prompt, userId, title, avatarType = 'default' } = req.body;

        if (!prompt || !userId || !title) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // Create a new record in the narrated_slideshows table
        const { data: slideshow, error } = await supabase
            .from('narrated_slideshows')
            .insert({
                user_id: userId,
                title,
                prompt,
                avatar_type: avatarType,
                status: 'processing'
            })
            .select()
            .single();

        if (error) {
            throw error;
        }

        // Start processing the slideshow asynchronously
        processSlideshow(slideshow.id, prompt, avatarType).catch(err => {
            console.error(`Error processing slideshow ${slideshow.id}:`, err);
            updateSlideshowStatus(slideshow.id, 'failed');
        });

        return res.status(201).json({
            id: slideshow.id,
            status: 'processing',
            message: 'Slideshow creation has started'
        });
    } catch (error) {
        console.error('Error creating slideshow:', error);
        return res.status(500).json({ error: 'Failed to create slideshow' });
    }
});

// Delete a slideshow
router.delete('/narrated-slideshows/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.query;

        if (!userId) {
            return res.status(400).json({ error: 'User ID is required' });
        }

        // Verify ownership
        const { data: slideshow, error: fetchError } = await supabase
            .from('narrated_slideshows')
            .select('user_id')
            .eq('id', id)
            .single();

        if (fetchError || !slideshow) {
            return res.status(404).json({ error: 'Slideshow not found' });
        }

        if (slideshow.user_id !== userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        // Delete the slideshow
        const { error: deleteError } = await supabase
            .from('narrated_slideshows')
            .delete()
            .eq('id', id);

        if (deleteError) {
            throw deleteError;
        }

        return res.json({ success: true });
    } catch (error) {
        console.error('Error deleting slideshow:', error);
        return res.status(500).json({ error: 'Failed to delete slideshow' });
    }
});

// Helper function to update slideshow status
async function updateSlideshowStatus(slideshowId, status) {
    await supabase
        .from('narrated_slideshows')
        .update({ status })
        .eq('id', slideshowId);
}

export default router;
// server/routes/slideshowRoutes.js
import express from 'express';
import * as slideshowController from '../services/slideshowController.js';

const router = express.Router();

/**
 * @route   POST /slide/narrated-slideshows
 * @desc    Create a new narrated slideshow
 * @access  Private
 */
router.post('/narrated-slideshows', slideshowController.createNarratedSlideshow);

/**
 * @route   GET /slide/narrated-slideshows/:id/status
 * @desc    Get the status of a slideshow
 * @access  Private
 */
router.get('/narrated-slideshows/:id/status', slideshowController.getSlideshowStatus);

/**
 * @route   GET /slide/narrated-slideshows/user/:userId
 * @desc    Get all slideshows for a user
 * @access  Private
 */
router.get('/narrated-slideshows/user/:userId', slideshowController.getUserSlideshows);

export default router;

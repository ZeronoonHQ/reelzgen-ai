// src/server/api/routes/renderRoutes.js
import express from 'express';
import { startRender, checkRenderProgress } from './editorRenderService.js';

const router = express.Router();

// Store render jobs in memory (in production, use a database)
const renderJobs = new Map();

/**
 * Start a new rendering job
 * POST /api/render/start
 */
router.post('/start', async (req, res) => {
    try {
        const { timelineData } = req.body;

        if (!timelineData || !timelineData.tracks) {
            return res.status(400).json({ error: 'Invalid timeline data' });
        }

        const renderInfo = await startRender(timelineData);

        renderJobs.set(renderInfo.renderId, {
            ...renderInfo,
            status: 'processing',
            progress: 0,
            startTime: new Date(),
            outputUrl: null,
        });

        res.status(200).json({
            renderId: renderInfo.renderId,
            message: 'Rendering started successfully',
        });
    } catch (error) {
        console.error('Render start error:', error);
        res.status(500).json({ error: 'Failed to start rendering' });
    }
});

/**
 * Check the progress of a rendering job
 * GET /api/render/progress/:renderId
 */
router.get('/progress/:renderId', async (req, res) => {
    try {
        const { renderId } = req.params;

        if (!renderJobs.has(renderId)) {
            return res.status(404).json({ error: 'Render job not found' });
        }

        const progress = await checkRenderProgress(renderId);

        const jobInfo = renderJobs.get(renderId);
        jobInfo.progress = progress.overallProgress;

        if (progress.done) {
            jobInfo.status = 'completed';
            jobInfo.outputUrl = progress.outputFile;
            jobInfo.completedAt = new Date();
        } else if (progress.fatalErrorEncountered) {
            jobInfo.status = 'failed';
            jobInfo.error = progress.errors;
        }

        renderJobs.set(renderId, jobInfo);

        res.status(200).json({
            renderId,
            status: jobInfo.status,
            progress: jobInfo.progress,
            outputUrl: jobInfo.outputUrl,
            error: jobInfo.error,
        });
    } catch (error) {
        console.error('Progress check error:', error);
        res.status(500).json({ error: 'Failed to check rendering progress' });
    }
});

/**
 * Get all render jobs
 * GET /api/render/jobs
 */
router.get('/jobs', (req, res) => {
    try {
        const jobs = Array.from(renderJobs.values()).map(job => ({
            renderId: job.renderId,
            status: job.status,
            progress: job.progress,
            startTime: job.startTime,
            completedAt: job.completedAt,
            outputUrl: job.outputUrl,
        }));

        res.status(200).json({ jobs });
    } catch (error) {
        console.error('Get jobs error:', error);
        res.status(500).json({ error: 'Failed to retrieve render jobs' });
    }
});

export default router;

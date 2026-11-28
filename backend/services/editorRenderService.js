// src/server/services/renderService.js
import { renderMediaOnLambda, getRenderProgress } from '@remotion/lambda-client';

// Lambda configuration
const LAMBDA_CONFIG = {
    functionName: process.env.REMOTION_FUNCTION_NAME || 'remotion-render-4-0-291-mem2048mb-disk2048mb-120sec',
    region: 'us-east-1',
    serveUrl: process.env.REMOTION_SERVE_URL,
    bucketName: process.env.REMOTION_BUCKET_NAME
};

/**
 * Start rendering a video on Remotion Lambda
 * @param {Object} timelineData - The editor timeline data
 * @returns {Promise<{renderId: string, bucketName: string}>} - The render job information
 */
export async function startRender(timelineData) {
    try {
        console.log('Starting render with timeline data:', JSON.stringify(timelineData));

        const renderResult = await renderMediaOnLambda({
            region: LAMBDA_CONFIG.region,
            functionName: LAMBDA_CONFIG.functionName,
            serveUrl: LAMBDA_CONFIG.serveUrl,
            composition: 'VideoEditor',
            inputProps: {
                tracks: timelineData.tracks
            },
            codec: 'h264',
            imageFormat: 'jpeg',
            maxRetries: 1,
            framesPerLambda: 20,
            privacy: 'public',
            outName: `video-${Date.now()}.mp4`,
        });

        console.log('Render started:', renderResult);
        return renderResult;
    } catch (error) {
        console.error('Failed to start rendering:', error);
        throw error;
    }
}

/**
 * Check the progress of a rendering job
 * @param {string} renderId - The ID of the render job
 * @returns {Promise<Object>} - The progress information
 */
export async function checkRenderProgress(renderId) {
    try {
        const progress = await getRenderProgress({
            renderId,
            bucketName: LAMBDA_CONFIG.bucketName,
            functionName: LAMBDA_CONFIG.functionName,
            region: LAMBDA_CONFIG.region,
        });

        return progress;
    } catch (error) {
        console.error('Failed to check render progress:', error);
        throw error;
    }
}

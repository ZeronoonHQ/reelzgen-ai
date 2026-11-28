import { getFunctions, renderMediaOnLambda, getRenderProgress } from '@remotion/lambda/client';
import logger from '../utils/logger.js';
import { supabase } from '../config/supabase.js';

/**
 * Renders a UGC video using Remotion Lambda and updates Supabase records
 *
 * @param {Object} params - Parameters for the render
 * @param {string} params.videoId - The ID of the video in the ugc_videos table
 * @param {string} params.userId - The user ID who is creating the video
 * @param {string} params.hookText - The hook text to display
 * @param {string} params.avatarVideoUrl - URL to the avatar video
 * @param {string} params.textPosition - Position of text (top, middle, bottom)
 * @returns {Promise<Object>} - Results of the render
 */
export const renderUGCVideo = async ({ videoId, userId, hookText, avatarVideoUrl, textPosition }) => {
    try {
        // Log render start
        logger.info('Starting UGC video render', {
            videoId,
            userId,
            textPosition,
            avatarVideoUrl: avatarVideoUrl.substring(0, 40) + '...' // Truncate for logging
        });

        // Update status to rendering
        const { error: statusError } = await supabase
            .from('ugc_videos')
            .update({
                status: 'rendering',
                updated_at: new Date().toISOString()
            })
            .eq('id', videoId);

        if (statusError) {
            logger.error('Error updating video status to rendering', { videoId, error: statusError });
            throw new Error(`Failed to update video status: ${statusError.message}`);
        }

        // Configure Remotion Lambda render
        const functionName = process.env.REMOTION_FUNCTION_NAME || "remotion-render-4-0-291-mem2048mb-disk2048mb-120sec";
        const region = 'us-east-1';

        // Start the render
        logger.info('Invoking Remotion Lambda render', { functionName, videoId });
        const { renderId, bucketName } = await renderMediaOnLambda({
            region,
            functionName,
            serveUrl: process.env.REMOTION_SERVE_URL,
            composition: 'UGCVideo',
            inputProps: {
                hookText,
                avatarVideoUrl,
                textPosition
            },
            codec: 'h264',
            imageFormat: 'jpeg',
            maxRetries: 3,
            framesPerLambda: 20,
            privacy: 'public',
        });

        logger.info('Render started successfully', { renderId, bucketName, videoId });

        // Poll for render progress
        let lastReportedProgress = 0;

        while (true) {
            await new Promise((resolve) => setTimeout(resolve, 3000)); // Check every 3 seconds

            const progress = await getRenderProgress({
                renderId,
                bucketName,
                functionName,
                region,
            });

            // Log progress if it changed significantly
            if (progress.overallProgress && Math.floor(progress.overallProgress * 100) >= lastReportedProgress + 10) {
                lastReportedProgress = Math.floor(progress.overallProgress * 100);
                logger.info(`Render progress: ${lastReportedProgress}%`, { videoId, renderId });

                // Update progress in database if desired
                await supabase
                    .from('ugc_videos')
                    .update({
                        render_progress: lastReportedProgress,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', videoId);
            }

            // Handle render completion
            if (progress.done) {
                logger.info('Render finished successfully', {
                    videoId,
                    outputUrl: progress.outputFile
                });

                // Update the UGC video record with output URL and mark as completed
                const { error: updateError } = await supabase
                    .from('ugc_videos')
                    .update({
                        status: 'completed',
                        output_url: progress.outputFile,
                        render_progress: 100,
                        completed_at: new Date().toISOString(),
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', videoId);

                if (updateError) {
                    logger.error('Error updating video record after completion', { videoId, error: updateError });
                    throw new Error(`Failed to update video record: ${updateError.message}`);
                }

                return {
                    success: true,
                    videoId,
                    renderId,
                    outputUrl: progress.outputFile
                };
            }

            // Handle render failures
            if (progress.fatalErrorEncountered) {
                logger.error('Fatal error encountered during render', {
                    videoId,
                    renderId,
                    errors: progress.errors
                });

                // Update the database with error status
                await supabase
                    .from('ugc_videos')
                    .update({
                        status: 'failed',
                        error_details: JSON.stringify(progress.errors),
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', videoId);

                throw new Error(`Render failed: ${JSON.stringify(progress.errors)}`);
            }
        }
    } catch (error) {
        logger.error('Exception in renderUGCVideo', { videoId, error: error.message, stack: error.stack });

        // Update video status to failed if not already updated
        try {
            await supabase
                .from('ugc_videos')
                .update({
                    status: 'failed',
                    error_details: error.message,
                    updated_at: new Date().toISOString()
                })
                .eq('id', videoId);
        } catch (dbError) {
            logger.error('Failed to update error status in database', { videoId, error: dbError });
        }

        throw error;
    }
};
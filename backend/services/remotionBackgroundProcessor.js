// services/remotionBackgroundProcessor.js
import { supabase } from '../config/supabase.js';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import AWS from 'aws-sdk';
import { fileURLToPath } from 'url';
import { cleanScriptForAvatar, retryWithBackoff, updateSlideshowMetadata, fetchSlideshow } from './slideshowHelpers.js';

// Get the directory name using ESM approach
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// API keys
const heygenApiKey = process.env.HEYGEN_API_KEY;
const remotionApiKey = process.env.REMOTION_API_KEY;
const remotionServeUrl = process.env.REMOTION_SERVE_URL || 'https://remotionlambda.example.com';

// Initialize AWS S3
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

// Temporary directory for file processing
const TEMP_DIR = path.join(__dirname, '../temp');
if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Create logger
const logger = {
    info: (message, data) => {
        // console.log(`[BACKGROUND INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[BACKGROUND WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[BACKGROUND ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[BACKGROUND DEBUG] ${message}`, data || '');
    }
};

// Start the background processing on a schedule
let processingInterval = null;

function startBackgroundProcessing() {
    // Process immediately on start
    processIncompleteSlideshows().catch(err => {
        logger.error('Error in initial background processing run', err);
    });

    // Then schedule to run every 2 minutes
    processingInterval = setInterval(() => {
        processIncompleteSlideshows().catch(err => {
            logger.error('Error in scheduled background processing run', err);
        });
    }, 2 * 60 * 1000); // 2 minutes

    logger.info('Background processing started on 2-minute interval');
}

function stopBackgroundProcessing() {
    if (processingInterval) {
        clearInterval(processingInterval);
        processingInterval = null;
        logger.info('Background processing stopped');
    }
}

// Export functions for use in other modules
export {
    startBackgroundProcessing,
    stopBackgroundProcessing,
    processIncompleteSlideshows
};

/**
 * Check for incomplete slideshows and process them
 */
async function processIncompleteSlideshows() {
    try {
        logger.info('Starting background processing of incomplete slideshows');

        // Check for HeyGen videos that need processing
        await checkPendingHeyGenVideos();

        // Check for Remotion renderings that need monitoring
        await checkPendingRemotionRenderings();

        // Check for failed slideshows that might need retry
        await checkFailedSlideshows();

        logger.info('Background processing completed');
    } catch (error) {
        logger.error('Error in background processing', error);
    }
}

/**
 * Check for pending HeyGen videos
 */
async function checkPendingHeyGenVideos() {
    // Get slideshows that have HeyGen video IDs but aren't completed
    const { data: pendingVideos, error } = await supabase
        .from('narrated_slideshows')
        .select('*')
        .not('heygen_video_id', 'is', null)
        .in('heygen_status', ['waiting', 'processing'])
        .order('created_at', { ascending: true });

    if (error) {
        logger.error('Error fetching pending HeyGen videos', error);
        return;
    }

    logger.info(`Found ${pendingVideos?.length || 0} slideshows with pending HeyGen videos`);

    // Process each slideshow with pending HeyGen videos
    for (const slideshow of (pendingVideos || [])) {
        await checkAndProcessHeyGenVideo(slideshow);
    }
}

/**
 * Check for pending Remotion renderings
 */
async function checkPendingRemotionRenderings() {
    const { data: pendingRenderings, error } = await supabase
        .from('narrated_slideshows')
        .select('*')
        .eq('status', 'processing')
        .not('remotion_status', 'is', null)
        .order('created_at', { ascending: true });

    if (error) {
        logger.error('Error fetching pending Remotion renderings', error);
        return;
    }

    logger.info(`Found ${pendingRenderings?.length || 0} slideshows with pending Remotion renderings`);

    // Process each slideshow with pending renderings
    for (const slideshow of (pendingRenderings || [])) {
        await checkRemotionRenderingStatus(slideshow);
    }
}

/**
 * Check for failed slideshows that might need retry
 */
async function checkFailedSlideshows() {
    const { data: failedSlideshows, error } = await supabase
        .from('narrated_slideshows')
        .select('*')
        .eq('status', 'failed')
        .is('retry_attempts', null)
        .order('created_at', { ascending: true })
        .limit(5); // Only retry a few at a time

    if (error) {
        logger.error('Error fetching failed slideshows', error);
        return;
    }

    logger.info(`Found ${failedSlideshows?.length || 0} failed slideshows to retry`);

    // Attempt to retry each failed slideshow
    for (const slideshow of (failedSlideshows || [])) {
        await retryFailedSlideshow(slideshow);
    }
}

/**
 * Check and process a HeyGen video
 * @param {Object} slideshow Slideshow data
 */
async function checkAndProcessHeyGenVideo(slideshow) {
    try {
        const videoId = slideshow.heygen_video_id;
        const slideshowId = slideshow.id;

        if (!videoId) {
            logger.error('No HeyGen video ID found for slideshow', { slideshowId });
            return;
        }

        logger.info('Checking HeyGen video status', { slideshowId, videoId });

        // Check video status
        const statusResponse = await axios.get(
            `https://api.heygen.com/v1/video_status.get?video_id=${videoId}`,
            {
                headers: {
                    'X-Api-Key': heygenApiKey
                }
            }
        );

        const status = statusResponse?.data?.data?.status;
        logger.info('Current video status', { videoId, status, slideshowId });

        // Update the status in database
        await updateSlideshowMetadata(slideshowId, { heygen_status: status });

        // If video is completed, process it
        if (status === 'completed') {
            const videoUrl = statusResponse.data.data.video_url;
            if (videoUrl) {
                // Download the video
                const videoResponse = await axios.get(videoUrl, { responseType: 'arraybuffer' });
                const avatarPath = path.join(TEMP_DIR, `${uuidv4()}-avatar.mp4`);
                fs.writeFileSync(avatarPath, videoResponse.data);

                // Upload to S3
                const s3Key = `narrated-slideshows/avatars/${slideshowId}/${uuidv4()}.mp4`;
                const params = {
                    Bucket: process.env.S3_BUCKET,
                    Key: s3Key,
                    Body: fs.createReadStream(avatarPath),
                    ContentType: 'video/mp4'
                };

                await s3.upload(params).promise();
                const avatarS3Url = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;

                // Update slideshow record
                await updateSlideshowMetadata(slideshowId, {
                    avatar_url: avatarS3Url,
                    heygen_status: 'completed'
                });

                // Clean up temp file
                fs.unlinkSync(avatarPath);

                logger.info('Processed and uploaded avatar video', { slideshowId, avatarS3Url });

                // If the slideshow is already completed, re-render with the avatar
                if (slideshow.status === 'completed' && slideshow.output_url) {
                    await triggerRemotionReRender(slideshowId);
                }
            }
        } else if (status === 'failed') {
            logger.error('HeyGen video generation failed', { slideshowId, videoId });

            await updateSlideshowMetadata(slideshowId, {
                heygen_status: 'failed',
                avatar_error: 'Avatar generation failed. The slideshow will be created without an avatar.'
            });
        }
    } catch (error) {
        logger.error('Error checking and processing HeyGen video', {
            slideshowId: slideshow.id,
            error
        });
    }
}

/**
 * Check Remotion rendering status
 * @param {Object} slideshow Slideshow data
 */
async function checkRemotionRenderingStatus(slideshow) {
    try {
        const slideshowId = slideshow.id;
        const renderId = slideshow.remotion_render_id;

        if (!renderId) {
            logger.warn('No Remotion render ID found for slideshow', { slideshowId });
            return;
        }

        logger.info('Checking Remotion rendering status', { slideshowId, renderId });

        // Get render status from Remotion Lambda
        const statusResponse = await axios.get(
            `${remotionServeUrl}/api/render/${renderId}`,
            {
                headers: {
                    'Authorization': `Bearer ${remotionApiKey}`
                }
            }
        );

        const status = statusResponse.data.status;
        const progress = statusResponse.data.progress || 0;

        logger.info('Remotion rendering status', { slideshowId, renderId, status, progress });

        // Update status in database
        await updateSlideshowMetadata(slideshowId, {
            remotion_status: status,
            remotion_progress: progress
        });

        // Handle completion
        if (status === 'done') {
            const outputUrl = statusResponse.data.outputUrl;

            // Download and re-upload to ensure persistence
            const videoResponse = await axios.get(outputUrl, { responseType: 'arraybuffer' });
            const videoPath = path.join(TEMP_DIR, `${uuidv4()}-final.mp4`);
            fs.writeFileSync(videoPath, videoResponse.data);

            // Upload to S3
            const s3Key = `narrated-slideshows/${slideshowId}/${uuidv4()}-final.mp4`;
            const params = {
                Bucket: process.env.S3_BUCKET,
                Key: s3Key,
                Body: fs.createReadStream(videoPath),
                ContentType: 'video/mp4'
            };

            await s3.upload(params).promise();
            const finalUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;

            // Update slideshow record
            await supabase
                .from('narrated_slideshows')
                .update({
                    output_url: finalUrl,
                    status: 'completed',
                    remotion_status: 'done',
                    error_message: null
                })
                .eq('id', slideshowId);

            // Clean up temp file
            fs.unlinkSync(videoPath);

            logger.info('Remotion rendering completed successfully', { slideshowId, finalUrl });
        } else if (status === 'error') {
            logger.error('Remotion rendering failed', {
                slideshowId,
                renderId,
                error: statusResponse.data.error
            });

            await supabase
                .from('narrated_slideshows')
                .update({
                    status: 'failed',
                    remotion_status: 'error',
                    error_message: `Rendering failed: ${statusResponse.data.error || 'Unknown error'}`
                })
                .eq('id', slideshowId);
        }
    } catch (error) {
        logger.error('Error checking Remotion rendering status', {
            slideshowId: slideshow.id,
            error
        });
    }
}

/**
 * Trigger a re-render with Remotion to include the avatar
 * @param {string} slideshowId Slideshow ID
 */
async function triggerRemotionReRender(slideshowId) {
    try {
        logger.info('Triggering Remotion re-render with avatar', { slideshowId });

        // Fetch slideshow with scenes
        const slideshow = await fetchSlideshow(slideshowId);

        if (!slideshow || !slideshow.slideshow_scenes || slideshow.slideshow_scenes.length === 0) {
            logger.error('Cannot re-render: missing slideshow data', { slideshowId });
            return;
        }

        // Prepare data for Remotion
        const remotionInputData = {
            slideshow: {
                id: slideshowId,
                title: slideshow.title,
                scenes: slideshow.slideshow_scenes.map(scene => ({
                    imageUrl: scene.image_url,
                    caption: scene.caption,
                    startTime: scene.start_time,
                    endTime: scene.end_time,
                    duration: scene.end_time - scene.start_time
                })),
                audioUrl: slideshow.audio_url,
                avatarUrl: slideshow.avatar_url,
                totalDuration: slideshow.duration
            }
        };

        // Create composition configuration
        const composition = {
            id: `slideshow-${slideshowId}-rerender`,
            width: 1920,
            height: 1080,
            fps: 30,
            durationInFrames: Math.ceil(slideshow.duration * 30), // 30fps
            props: remotionInputData
        };

        // Start rendering
        const response = await axios.post(
            `${remotionServeUrl}/api/render`,
            {
                composition,
                serveUrl: remotionServeUrl,
                codec: 'h264',
                imageFormat: 'jpeg',
                crf: 23,
                envVariables: {
                    SLIDESHOW_ID: slideshowId,
                    WITH_AVATAR: 'true'
                }
            },
            {
                headers: {
                    'Authorization': `Bearer ${remotionApiKey}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const renderId = response.data.id;

        // Update database with new render ID
        await updateSlideshowMetadata(slideshowId, {
            remotion_render_id: renderId,
            remotion_status: 'queued',
            remotion_progress: 0,
            status: 'processing', // Set back to processing while re-rendering
            rerender_with_avatar: true
        });

        logger.info('Re-render initiated', { slideshowId, renderId });
    } catch (error) {
        logger.error('Error triggering Remotion re-render', { slideshowId, error });
    }
}

/**
 * Retry a failed slideshow
 * @param {Object} slideshow Failed slideshow data
 */
async function retryFailedSlideshow(slideshow) {
    try {
        const slideshowId = slideshow.id;
        const retryAttempts = slideshow.retry_attempts || 0;

        // Don't retry too many times
        if (retryAttempts >= 3) {
            logger.warn('Maximum retry attempts reached for slideshow', { slideshowId, retryAttempts });
            return;
        }

        logger.info('Attempting to retry failed slideshow', { slideshowId, retryAttempts });

        // Update retry counter
        await updateSlideshowMetadata(slideshowId, {
            retry_attempts: retryAttempts + 1,
            status: 'processing',
            error_message: 'Retrying slideshow creation...'
        });

        // Import processRemotionSlideshow dynamically to avoid circular dependencies
        const { processRemotionSlideshow } = await import('./myRemotionService.js');

        // Retry processing
        await processRemotionSlideshow(
            slideshowId,
            slideshow.prompt,
            slideshow.avatar_type
        );

        logger.info('Slideshow retry started successfully', { slideshowId });
    } catch (error) {
        logger.error('Error retrying failed slideshow', {
            slideshowId: slideshow.id,
            error
        });

        // Mark as failed again
        await updateSlideshowMetadata(slideshow.id, {
            status: 'failed',
            error_message: `Retry failed: ${error.message}`
        });
    }
}
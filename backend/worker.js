// worker.js
import Queue from 'bull';
import { bundle } from '@remotion/bundler';
import { getCompositions, renderMedia } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
import axios from 'axios';
import dotenv from "dotenv";
import {createClient} from "@supabase/supabase-js";
import { fileURLToPath } from 'url';
import { redisOptions } from './config/redis.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();


const supabase = createClient(process.env.REELZ_SUPABASE_URL, process.env.REELZ_SUPABASE_ANON_KEY);


// Create video processing queue
const videoQueue = new Queue("video-processing", {
    limiter: { max: 10, duration: 60000 }, // Increase processing time if needed
    defaultJobOptions: { removeOnComplete: true, timeout: 300000 }, // Increase timeout
    redis: redisOptions,
});

// Helper function to download images
async function downloadImage(url, outputPath) {
    const response = await axios({
        url,
        method: 'GET',
        responseType: 'stream'
    });

    return new Promise((resolve, reject) => {
        const writer = fs.createWriteStream(outputPath);
        response.data.pipe(writer);
        writer.on('finish', resolve);
        writer.on('error', reject);
    });
}

// Process all images for slides
async function downloadAllImages(slides, outputDir, videoId) {
    return await Promise.all(
        slides.map(async (slide, index) => {
            // Skip if no image URL
            if (!slide.imageUrl) {
                console.warn(`No image URL for slide ${index}`);
                return { ...slide, imageUrl: null };
            }

            try {
                // Use a specific file extension based on the URL if possible
                const fileExt = slide.imageUrl.match(/\.(jpeg|jpg|png|gif|webp)/i)
                    ? slide.imageUrl.match(/\.(jpeg|jpg|png|gif|webp)/i)[0]
                    : '.jpg';

                const localImagePath = path.join(outputDir, `slide${index}${fileExt}`);
                await downloadImage(slide.imageUrl, localImagePath);

                // Ensure unique cache-busting for each image
                const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
                const fullUrl = `${baseUrl}/public/videos/${videoId}/slide${index}${fileExt}?v=${Date.now()}`;
                return {
                    ...slide,
                    imageUrl: fullUrl
                };
            } catch (error) {
                console.error(`Failed to download image for slide ${index}:`, error.message);
                return { ...slide, imageUrl: null };
            }
        })
    );
}

// Process each job in the queue
videoQueue.process(async (job) => {
    const { videoId, slides, title, settings, userId, req } = job.data;
    const outputDir = path.join(__dirname, 'public', 'videos', videoId);

    try {
        // Create directory for this video's assets
        fs.mkdirSync(outputDir, { recursive: true });

        await supabase
            .from('videos')
            .update({
                status: 'downloading',
                progress: 10,
            })
            .eq('video_id', videoId);


        job.progress(10);

        // Download images
        const localSlides = await downloadAllImages(slides, outputDir, videoId);
        job.progress(40);

        // Filter out slides with failed images
        const validSlides = localSlides.filter(slide => slide.imageUrl);

        if (validSlides.length === 0) {
            throw new Error('No valid images could be downloaded');
        }


        await supabase
            .from('videos')
            .update({
                status: 'rendering',
                progress: 45,
            })
            .eq('video_id', videoId);


        job.progress(45);

        // Bundle video
        const bundleLocation = await bundle(`${__dirname}/components/index.jsx`);
        job.progress(50);

        // Define FPS and calculate durations
        const fps = settings?.resolution?.fps || 30;
        const slideDuration = fps * 5; // Each slide lasts 5 seconds
        const totalFrames = validSlides.length * slideDuration;

        // Pass the slide count to the composition
        const compositions = await getCompositions(bundleLocation, {
            inputProps: {
                slides: validSlides,
                slideCount: validSlides.length
            },
        });

        const composition = compositions.find(
            (comp) => comp.id === 'DynamicSlides'
        );

        if (!composition) {
            throw new Error("Composition 'DynamicSlides' not found");
        }

        // Output file path
        const outputFile = path.join(outputDir, 'output.mp4');

        // Render the video
        await renderMedia({
            composition,
            serveUrl: bundleLocation,
            codec: 'h264',
            outputLocation: outputFile,
            inputProps: {
                slides: validSlides,
                slideCount: validSlides.length
            },
            fps: fps,
            width: settings?.resolution?.width || composition.width,
            height: settings?.resolution?.height || composition.height,
            durationInFrames: totalFrames,
            onProgress: async (progress) => {
                // Calculate overall progress based on rendering progress
                const overallProgress = 50 + Math.floor(progress * 50);

                await supabase
                    .from('videos')
                    .update({
                        progress: overallProgress,
                    })
                    .eq('video_id', videoId);

                // Update job progress
                job.progress(overallProgress);
            }
        });

        await supabase
            .from('videos')
            .update({
                status: 'completed',
                progress: 100,
                // Path served by the API's /public static route; the frontend prefixes it with VITE_API_URL
                url: `/public/videos/${videoId}/output.mp4`
            })
            .eq('video_id', videoId);

        job.progress(100);

        return {
            videoId,
            status: 'completed',
            progress: 100,
            url: `/public/videos/${videoId}/output.mp4`,
            title: title || 'Untitled Video'
        };
    } catch (error) {
        console.error(`Error processing video ${videoId}:`, error);



        await supabase
            .from('videos')
            .update({
                status: 'failed',
            })
            .eq('video_id', videoId);

        throw error; // Rethrow to let Bull handle it
    }
});

// Handle failed jobs
videoQueue.on('failed', async (job, err) => {
    console.error(`Job ${job.id} failed with error: ${err.message}`);

    // You could implement additional error handling here
    // Like notifications, retries with different parameters, etc.
});

// Add methods to add jobs to the queue
export function addVideoJob(videoData) {
    return videoQueue.add(videoData, {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 5000
        },
        removeOnComplete: true,
        removeOnFail: false
    });
}

// Expose methods to check job status
export async function getJobStatus(jobId) {
    const job = await videoQueue.getJob(jobId);
    if (!job) return null;

    const state = await job.getState();
    const progress = job._progress;
    return {
        id: job.id,
        state,
        progress,
        data: job.data
    };
}

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('Shutting down video processing queue...');
    await videoQueue.close();
    process.exit(0);
});

export default videoQueue;
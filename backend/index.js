import express from "express"
import * as routes from "./controller/routes.js";
import PostPlan from  "./controller/PostPlan.js"
import deleteAccount from  "./controller/deleteAccount.js"
import dotenv from 'dotenv';
import memeRender from "./components/render-video.js";
import cookieParser from "cookie-parser";
import { promisify } from 'util';
import { pipeline as streamPipeline } from 'stream';
import session from 'express-session';
import Queue from 'bull';
import { v4 as uuidv4 } from 'uuid';
import { bundle } from '@remotion/bundler';
import { getCompositions, renderMedia } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import bodyParser from 'body-parser';
import https from 'https';
import http from 'http';
import os from 'os';
import axios from 'axios';
import createCheckout from "./routes/checkout.js";
import webhook from "./routes/webhook.js"
import generateAiModel from './routes/aimodel.js';
import slideshowRoutes from './routes/slideshowRoutes.js';
// import { startBackgroundProcessing } from './services/backgroundProcessor.js';
import { startBackgroundProcessing } from './services/remotionBackgroundProcessor.js';
import ecommerceSlideshowRoutes from './routes/ecommerceSlideShowRoutes.js';
import { renderMediaOnLambda, getRenderProgress } from '@remotion/lambda/client';

import generateProductActorVideo from './routes/productActorRoutes.js';
import talkingActorRoutes from './routes/talkingActorRoutes.js';

import elevenLabsRoutes from './routes/elevenLabsRoutes.js';

import contentSchedulerRoutes from './controller/contentQueueController.js'

import brollVoiceoverRoutes from './routes/brollVoiceoverRoutes.js';

import videoJoinerRoutes from './routes/video-joiner-routes.js';


// import talkingActorRoutes from './routes/talkingActorService.js';
import generateProductPrompt from './routes/promptGeneratorRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import renderRoutes from './services/renderRoutes.js'
import mediaRoutes from './services/mediaRoutes.js'

import { fileURLToPath } from 'url';
import { redisOptions } from './config/redis.js';
import aiProxyRoutes from './routes/aiProxy.js';
import {supabase} from "./config/supabase.js";
import slideshows from "./routes/slideshows.js";
import logger from "./utils/logger.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { getContentSchedulerInstance } from './services/contentSchedulerInstance.js';

import { nanoid } from 'nanoid';


import helmet from 'helmet';
import morgan from 'morgan';

const contentScheduler = getContentSchedulerInstance();

// import triggerRenderRouter from './routes/new-trigger-render.js';

import { dirname } from 'path';



import AWS from 'aws-sdk';
import slideshow from './routes/slideshows.js';
// import generateVideo from './lambda/generateVideo.js'
// import videoStatus from './lambda/video-status.js'
// import userVideos from './lambda/user-videos.js';

import triggerRender from './routes/ugcroute.js'

import { processUGCVideo, getVideoStatus } from './services/videoProcessingService.js';

import { tikTokAuthCallback, tikTokAuth, uploadTikTokVideo, getUserTikTokAccounts, publishtok, getTikTokCreatorInfo, checkTikTokPublishStatus} from "./routes/TikTok.js";
import {instagramCallback, publishInstagram, instagramConnect, getInstagram, getFacebookPages, publishFacebook, facebookConnect} from "./routes/Instagram.js";


import {
    generateAvatarVideo,
    checkVideoTask,
    cancelVideoTask
} from './routes/creators.js';



// Import routes
import creditCheck from './routes/credits.js';

const port = 3000
const app = express()


AWS.config.update({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION || 'us-east-1'
});

const s3 = new AWS.S3();
const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;

const pipeline = promisify(streamPipeline);


const REGION = process.env.REMOTION_AWS_REGION || 'us-east-1'; // AWS region
// Serve URL of the Remotion site deployed with deploy-remotion.js (npx remotion lambda sites create)
const REMOTION_SERVE_URL = process.env.REMOTION_SERVE_URL;
const REMOTION_AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID;
const REMOTION_AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY;

const deploymentConfig = {
    region: REGION,
    functionName: process.env.REMOTION_FUNCTION_NAME || 'remotionLambda',
    timeoutInSeconds: 300, // 5 minutes
    memorySizeInMb: 2048,
    diskSizeInMb: 2048,
};


app.use(morgan('combined'));

// API endpoint to trigger slideshow rendering
app.post('/api/render-slideshow', async (req, res) => {
    try {
        const { slideshow } = req.body;

        if (!slideshow) {
            return res.status(400).json({ error: 'Missing slideshow data' });
        }

        console.log('Received slideshow data:', slideshow);





        // Find the entry point and get compositions
        const entry = path.join(__dirname, 'remotion/transcribe.js');

        // Get compositions and validate
        const compositions = await getCompositions(entry);
        console.log('Available compositions:', compositions.map(c => c.id));

        if (!compositions.find(c => c.id === 'SlideshowComposition')) {
            return res.status(500).json({ error: 'SlideshowComposition not found' });
        }

        // Calculate rendering duration based on scenes
        let totalDuration = 0;

        if (slideshow.scenes && slideshow.scenes.length > 0) {
            // Calculate total duration by finding the end time of the last scene
            const lastScene = slideshow.scenes[slideshow.scenes.length - 1];
            totalDuration = lastScene.startTime + lastScene.duration;
        } else {
            totalDuration = 30; // Default 30 seconds if no scenes
        }

        console.log(`Total video duration: ${totalDuration} seconds`);

        // Start the rendering process
        const result = await renderMediaOnLambda({
            region: REGION,
            functionName: deploymentConfig.functionName,
            serveUrl: REMOTION_SERVE_URL,
            composition: 'SlideshowComposition',
            inputProps: { slideshow },
            codec: 'h264',
            imageFormat: 'jpeg',
            framesPerLambda: 80, // Adjust based on your needs
            privacy: 'public',
            jpegQuality: 90,
            envVariables: {},
            framerate: 30,
            durationInFrames: Math.ceil(totalDuration * 30), // 30 fps
            outName: `slideshow-${Date.now()}`,
            chromiumOptions: {
                disableWebSecurity: true,
            },
            scale: 1,
            timeoutInMilliseconds: 300000, // 5 minutes
        });

        console.log('Rendering completed:', result);

        return res.json({
            renderId: result.renderId,
            bucketName: result.bucketName,
            videoUrl: result.outputUrl
        });

    } catch (error) {
        console.error('Error rendering slideshow:', error);
        return res.status(500).json({ error: error.message });
    }
});

// API endpoint to check rendering status
app.get('/api/render-status/:renderId', async (req, res) => {
    try {
        const { renderId } = req.params;

        const renderStatus = await getRenderProgress({
            renderId,
            region: REGION,
            functionName: deploymentConfig.functionName,
        });

        return res.json(renderStatus);
    } catch (error) {
        console.error('Error getting render status:', error);
        return res.status(500).json({ error: error.message });
    }
});

dotenv.config();

//Reelzgen



const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:3001",
    // Comma-separated list of extra origins (e.g. your deployed frontend), see .env.example
    ...(process.env.CORS_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean),
];

app.use(cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Client-App","x-api-key"], // Add custom header here
    credentials: true
}));


// Remove the extra OPTIONS handler setting multiple headers
// app.options(allowedOrigins, cors());
// app.use(cookieParser());


app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: true, // Set to true in production with HTTPS
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));




app.use(express.json())

app.use(express.urlencoded({ extended: true }))

app.use('/public', express.static(path.join(__dirname, 'public')));


try {
    logger.info('Starting content scheduler');
    getContentSchedulerInstance();
    logger.info('Content scheduler initialized successfully');
} catch (error) {
    logger.error('Failed to initialize content scheduler:', error);
}




app.post('/generate-ai-model', async (req, res) => {
    // Delegate to the handler function
    await generateAiModel(req, res);
});

app.get('/ai-models', async (req, res) => {
    try {
        const { supabase } = await import('./config/supabase.js');

        let query = supabase
            .from('ai_models')
            .select('*')
            .eq('user_id', req.user.id);

        // Apply filters if provided
        if (req.query.status && req.query.status !== 'all') {
            query = query.eq('status', req.query.status);
        }

        // Apply search if provided
        if (req.query.search) {
            query = query.ilike('prompt', `%${req.query.search}%`);
        }

        // Apply sorting
        const sortOrder = req.query.sort || 'newest';
        switch (sortOrder) {
            case 'newest':
                query = query.order('created_at', { ascending: false });
                break;
            case 'oldest':
                query = query.order('created_at', { ascending: true });
                break;
            case 'a-z':
                query = query.order('prompt', { ascending: true });
                break;
            case 'z-a':
                query = query.order('prompt', { ascending: false });
                break;
            default:
                query = query.order('created_at', { ascending: false });
        }

        const { data, error } = await query;

        if (error) throw error;

        res.status(200).json({ models: data || [] });
    } catch (error) {
        console.error('Error fetching models:', error);
        res.status(500).json({ error: 'Failed to fetch models' });
    }
});

// Route for fetching a specific AI model by ID
app.get('/ai-models/:id', async (req, res) => {
    try {
        const { supabase } = await import('./config/supabase.js');

        const { data, error } = await supabase
            .from('ai_models')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (error) throw error;

        if (!data) {
            return res.status(404).json({ error: 'Model not found' });
        }

        res.status(200).json({ model: data });
    } catch (error) {
        console.error('Error fetching model details:', error);
        res.status(500).json({ error: 'Failed to fetch model details' });
    }
});

// Route for deleting a specific AI model
app.delete('/ai-models/:id',async (req, res) => {
    try {
        const { supabase } = await import('./config/supabase.js');

        // First check if model exists and belongs to user
        const { data: model, error: fetchError } = await supabase
            .from('ai_models')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (fetchError || !model) {
            return res.status(404).json({ error: 'Model not found' });
        }

        // Delete images from storage if they exist
        if (model.image_url) {
            const imagePath = `${req.user.id}/${req.params.id}.png`;
            await supabase.storage.from('ai-models').remove([imagePath]);
        }

        if (model.thumbnail_url) {
            const thumbnailPath = `${req.user.id}/${req.params.id}_thumb.png`;
            await supabase.storage.from('ai-models').remove([thumbnailPath]);
        }

        // Delete database record
        const { error: deleteError } = await supabase
            .from('ai_models')
            .delete()
            .eq('id', req.params.id);

        if (deleteError) throw deleteError;

        res.status(200).json({ success: true, message: 'Model deleted successfully' });
    } catch (error) {
        console.error('Error deleting model:', error);
        res.status(500).json({ error: 'Failed to delete model' });
    }
});


// Configure output directory
const outputDir = path.join(__dirname, 'public', 'videos');

// Ensure the videos directory exists
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

// Improved image download function with proper error handling
async function downloadImage(url, localPath) {
    return new Promise((resolve, reject) => {
        // Create a writable stream to save the image
        const file = fs.createWriteStream(localPath);

        // Determine if we need http or https
        const requester = url.startsWith('https') ? https : http;

        const request = requester.get(url, (response) => {
            // Check if the request was successful
            if (response.statusCode !== 200) {
                file.close();
                fs.unlink(localPath, () => {}); // Delete the file if download failed
                reject(new Error(`Failed to download image: ${response.statusCode}`));
                return;
            }

            // Pipe the response to the file
            response.pipe(file);

            // When the file is done being written
            file.on('finish', () => {
                file.close();
                resolve(localPath);
            });
        });

        // Handle request errors
        request.on('error', (err) => {
            file.destroy();
            file.close(() => fs.unlink(localPath, () => {}));
            reject(err);
        });


        // Handle file errors
        file.on('error', (err) => {
            file.close();
            fs.unlink(localPath, () => {}); // Delete the file if download failed
            reject(err);
        });
    });
}


// Placeholder for video generation route
app.post('/generate-video', async (req, res) => {
    try {
        const { modelId } = req.body;

        if (!modelId) {
            return res.status(400).json({ error: 'Model ID is required' });
        }

        // In a real implementation, you would start a video generation process here
        // For now, we'll return a placeholder response

        res.status(200).json({
            success: true,
            message: 'Video generation initiated',
            videoId: `video-${Date.now()}`,
            status: 'processing'
        });
    } catch (error) {
        console.error('Error initiating video generation:', error);
        res.status(500).json({ error: 'Failed to initiate video generation' });
    }
});

// Serve static frontend in production
if (process.env.NODE_ENV === 'production') {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    app.use(express.static(path.join(__dirname, 'client/build')));

    app.get('*', (req, res) => {
        res.sendFile(path.join(__dirname, 'client/build', 'index.html'));
    });
}

// This function handles the actual video generation process in the background
async function processVideoGeneration(req, videoId, videoDir, slides, title, settings, userId) {
    try {
        // Download all images locally for Remotion to access
        const localSlides = await Promise.all(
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

                    const localImagePath = path.join(videoDir, `slide${index}${fileExt}`);
                    await downloadImage(slide.imageUrl, localImagePath);

                    // Update status with progress
                    updateProcessingStatus(videoDir, {
                        progress: Math.floor((index / slides.length) * 40), // 40% for image downloads
                        message: `Downloading images (${index + 1}/${slides.length})`,
                        userId
                    });

                    // Ensure unique cache-busting for each image
                    const fullUrl = `${req.protocol}://${req.get('host')}/public/videos/${videoId}/slide${index}${fileExt}?v=${Date.now()}`;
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

        // Filter out slides with failed images
        const validSlides = localSlides.filter(slide => slide.imageUrl);

        if (validSlides.length === 0) {
            throw new Error('No valid images could be downloaded');
        }

        // Update status to reflect bundling process
        updateProcessingStatus(videoDir, {
            progress: 45,
            message: 'Preparing video components',
            userId
        });

        // Define FPS
        const fps = settings?.resolution?.fps || 30;

        // Calculate durations - now using validSlides
        const slideDuration = fps * 5; // Each slide lasts 5 seconds
        const totalFrames = validSlides.length * slideDuration;

        const bundleLocation = await bundle(`${__dirname}/components/index.jsx`);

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

        // Update status to reflect rendering has started
        updateProcessingStatus(videoDir, {
            progress: 50,
            message: 'Rendering video',
            userId
        });

        // Output file path
        const outputFile = path.join(videoDir, 'output.mp4');

        // Pass all needed props to the renderer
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
            onProgress: (progress) => {
                // Calculate overall progress based on rendering progress
                // Rendering accounts for 50% to 100% of total progress
                const overallProgress = 50 + Math.floor(progress * 50);
                updateProcessingStatus(videoDir, {
                    progress: overallProgress,
                    message: `Rendering video: ${Math.floor(progress * 100)}%`,
                    userId
                });
            }
        });

        // Update status to completed
        updateProcessingStatus(videoDir, {
            status: 'completed',
            progress: 100,
            message: 'Video ready',
            url: `/public/videos/${videoId}/output.mp4`,
            userId,
            title: title || 'Untitled Video',
            completedAt: new Date().toISOString()
        });

        // Here you might want to add code to notify the user (e.g., through WebSockets)
        // or update a database with the completed video information

    } catch (error) {
        console.error('Video processing error:', error);
        updateProcessingStatus(videoDir, {
            status: 'failed',
            error: error.message,
            userId
        });
        throw error; // Re-throw to be caught by the caller
    }
}

// Helper function to update the status file
function updateProcessingStatus(videoDir, updates) {
    try {
        const statusPath = path.join(videoDir, 'status.json');
        let status = {};

        // Read existing status if it exists
        if (fs.existsSync(statusPath)) {
            status = JSON.parse(fs.readFileSync(statusPath, 'utf8'));
        }

        // Update with new information
        const updatedStatus = {
            ...status,
            ...updates,
            updatedAt: new Date().toISOString()
        };

        // Write back to file
        fs.writeFileSync(statusPath, JSON.stringify(updatedStatus));

        // Here you could also emit an event or update a database
        // Example: io.to(userId).emit('videoStatus', updatedStatus);
    } catch (error) {
        console.error('Failed to update status file:', error);
    }
}

app.get('/reelzgen/video-status/:id', async (req, res) => {
    const { id } = req.params;

    try {
        const { data, error } = await supabase
            .from('videos')
            .select('status, progress, url, completed_at')
            .eq('video_id', id)
            .single();

        if (error) {
            return res.status(500).json({ status: 'error', error: 'Failed to fetch video status' });
        }

        if (!data) {
            return res.status(404).json({ status: 'not_found', error: 'Video not found' });
        }

        res.status(200).json({
            status: data.status,
            progress: data.progress,
            url: data.url,
            completedAt: data.completed_at
        });

    } catch (error) {
        res.status(500).json({ status: 'error', error: 'Internal server error' });
    }
});

// Add a new endpoint to list all videos for a user
app.get('/reelzgen/user-videos/:userId', (req, res) => {
    const { userId } = req.params;
    const videos = [];

    // Check if the videos directory exists
    if (fs.existsSync(outputDir)) {
        // Get all subdirectories (each represents a video)
        const videoDirs = fs.readdirSync(outputDir, { withFileTypes: true })
            .filter(dirent => dirent.isDirectory())
            .map(dirent => dirent.name);

        // For each video directory, check if it belongs to the user
        for (const videoId of videoDirs) {
            const statusFile = path.join(outputDir, videoId, 'status.json');
            if (fs.existsSync(statusFile)) {
                try {
                    const status = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
                    // Only include videos belonging to this user
                    if (status.userId === userId) {
                        videos.push({
                            videoId,
                            ...status
                        });
                    }
                } catch (error) {
                    console.error(`Error reading status for video ${videoId}:`, error);
                }
            }
        }
    }

    res.status(200).json({ videos });
});

const videoQueue = new Queue("video-processing", {
    limiter: { max: 10, duration: 60000 }, // Increase processing time if needed
    defaultJobOptions: { removeOnComplete: true, timeout: 300000 }, // Increase timeout
    redis: redisOptions,
});
// Modified endpoint to use the queue
app.post('/reelzgen/generate-video', async (req, res) => {
    try {
        const { slides, title, settings, userId } = req.body;

        // Validate request data
        if (!slides || !Array.isArray(slides) || slides.length === 0) {
            return res.status(400).json({ error: 'Invalid slides data' });
        }

        // Create a unique ID for this video
        const videoId = uuidv4();

        // Add job to the queue
        await videoQueue.add({
            videoId,
            slides,
            title,
            settings,
            userId
        }, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 10000
            }
        });

        // Respond immediately
        res.status(202).json({
            videoId,
            status: 'processing',
            message: 'Video generation started',
            title: title || 'Untitled Video',
            redirectUrl: '/library'
        });
    } catch (error) {
        console.error('Error queueing video job:', error);
        res.status(500).json({ error: 'Failed to start video generation' });
    }
});

//Reelzgen ↗️


// const verifyAuth = (req, res, next) => {
//     const adminSecret = req.headers["x-admin-secret"] || "default_secret";
//     if (adminSecret !== process.env.ADMIN_SECRET) {
//         return res.status(403).json({ error: "Unauthorized" });
//     }
//     next();
// };

app.post('/generate-avatar-video', generateAvatarVideo);
app.get('/check-video-task/:taskId/:userId', checkVideoTask);
app.delete('/cancel-video-task/:taskId/:userId', cancelVideoTask);


app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

app.use((err, req, res, next) => {
    logger.error('Unhandled error', { error: err.stack });
    res.status(500).json({
        error: 'An unexpected error occurred',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
});


// You've set a timeout, but it may not be enough or properly applied
const server = app.listen(port, () => {
    console.log("Now Listening on port", port);
});
server.timeout = 10 * 60 * 1000;

const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN;

// Webhook verification endpoint
app.get('/webhooks/instagram', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
        console.log("Webhook verified!");
        res.status(200).send(challenge);
    } else {
        res.status(403).send('Verification failed');
    }
});






//
// app.post('/trigger-render', async (req, res) => {
//     try {
//         const { videoId, userId } = req.body;
//
//         if (!videoId || !userId) {
//             return res.status(400).json({ error: 'Missing required parameters' });
//         }
//
//         // Verify user owns this video
//         const { data: videoData, error: videoError } = await supabase
//             .from('ugc_videos')
//             .select('*')
//             .eq('id', videoId)
//             .eq('user_id', userId)
//             .single();
//
//         if (videoError || !videoData) {
//             return res.status(404).json({ error: 'Video not found or access denied' });
//         }
//
//         // Process in background
//         processUGCVideo(videoId, userId)
//             .catch(err => {
//                 console.error('Background render failed:', err);
//             });
//
//         res.status(202).json({
//             message: 'Video rendering started',
//             videoId,
//             status: 'processing'
//         });
//     } catch (error) {
//         console.error('Render trigger error:', error);
//         res.status(500).json({ error: 'Failed to trigger render' });
//     }
// });

// Check video status
app.get('/video-status/:videoId', async (req, res) => {
    try {
        const { videoId } = req.params;
        const status = await getVideoStatus(videoId);
        res.json(status);
    } catch (error) {
        console.error('Video status error:', error);
        res.status(500).json({ error: 'Failed to get video status' });
    }
});






// Webhook event receiver
app.post('/webhooks/instagram', (req, res) => {
    console.log('Webhook received:', JSON.stringify(req.body, null, 2));
    res.sendStatus(200);
});

app.get("/", routes.getRoot  )

app.post('/trigger-render', triggerRender);

// app.use('/trigger-render', triggerRenderRouter);




// app.post('/generate-video', generateVideo );
// app.get('/video-status/:id', videoStatus );
// app.get('/user-videos/:userId', userVideos )

app.get('/auth/instagram/callback', instagramCallback )
app.get('/auth/instagram/connect', instagramConnect )
app.get('/auth/instagram/connect', instagramConnect )
app.post('/publish/instagram', publishInstagram )
app.post('/publish/facebook', publishFacebook )
app.get('/get/instagram', getInstagram )
app.get('/get/facebook/pages', getFacebookPages);


app.get('/publish/status/fetch', checkTikTokPublishStatus);
app.get('/tiktok/creator-info', getTikTokCreatorInfo);
app.post("/publish/tiktok", publishtok )
app.get("/auth/tiktok", tikTokAuth);
app.get("/get/tiktok", getUserTikTokAccounts);
app.get("/auth/tiktok/callback", tikTokAuthCallback);
app.post("/upload/tiktok", uploadTikTokVideo);
app.get("/test", routes.getTest  )
app.post("/test", routes.postTest  )
app.post("/plan", PostPlan  )
app.post("/delete-account", deleteAccount  )
app.post("/create-checkout-session", createCheckout  )
app.post("/meme-render-video", memeRender )
app.post("/webhook",
    bodyParser.raw({ type: 'application/json' }), webhook  )


// Routes
// app.use('/slide', slideshows);
app.use('/slide', slideshowRoutes);

app.use('/slide', ecommerceSlideshowRoutes);

app.use('/product', generateProductActorVideo);

app.use('/talking-actor', talkingActorRoutes);

app.use('/', contentSchedulerRoutes);

app.use('/elevenlabs', elevenLabsRoutes);

app.use('/product', generateProductPrompt);

app.use('/upload', uploadRoutes);



app.use('/render', renderRoutes);


app.use('/media', mediaRoutes);

app.use('/broll', brollVoiceoverRoutes);

app.use('/video-joiner', videoJoinerRoutes);

// Server-side proxy for OpenAI / Stability / Pexels / Unsplash so provider keys never ship to the browser
app.use('/ai', aiProxyRoutes);









// Start background processing for HeyGen videos
startBackgroundProcessing();
console.log('Background processing started for incomplete slideshows');

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', time: new Date().toISOString() });
});


app.post('/credits/check', creditCheck); // This includes both /api/user/credits and /api/credits/check



// Enhanced S3 upload endpoint - app.js
app.post('/upload-to-s3', async (req, res) => {
    console.log(`[UPLOAD-TO-S3-ENDPOINT] Received upload request`);

    const { originalVideoUrl, userId, taskId, modelId, metadata } = req.body;

    // console.log(`[UPLOAD-TO-S3-ENDPOINT] Request parameters:`, JSON.stringify({
    //     userId,
    //     taskId,
    //     modelId,
    //     metadata: metadata || {},
    //     originalVideoUrl: originalVideoUrl ? `${originalVideoUrl.substring(0, 30)}...` : undefined // Log partial URL for privacy
    // }, null, 2));

    // Validate required fields
    if (!originalVideoUrl) {
        // console.error(`[UPLOAD-TO-S3-ENDPOINT] Missing required parameter: originalVideoUrl`);
        return res.status(400).json({ message: 'Original video URL is required' });
    }

    if (!userId) {
        // console.error(`[UPLOAD-TO-S3-ENDPOINT] Missing required parameter: userId`);
        return res.status(400).json({ message: 'User ID is required' });
    }

    try {
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Creating temporary file path...`);
        // Create a temporary local file path
        const tempFilePath = path.join(os.tmpdir(), `${uuidv4()}.mp4`);
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Temporary file path: ${tempFilePath}`);

        // Download the video from the original URL
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Downloading video from URL...`);
        const response = await axios({
            method: 'GET',
            url: originalVideoUrl,
            responseType: 'stream',
            timeout: 60000 // 60 second timeout
        });

        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Download response status: ${response.status}`);
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Content type: ${response.headers['content-type']}`);
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Content length: ${response.headers['content-length'] || 'unknown'} bytes`);

        // Save the video to the temporary file
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Saving video to temporary file...`);
        const writer = fs.createWriteStream(tempFilePath);
        response.data.pipe(writer);

        await new Promise((resolve, reject) => {
            writer.on('finish', () => {
                // console.log(`[UPLOAD-TO-S3-ENDPOINT] Video successfully saved to temporary file`);
                resolve();
            });
            writer.on('error', (err) => {
                // console.error(`[UPLOAD-TO-S3-ENDPOINT] Error writing to temporary file:`, err);
                reject(err);
            });
        });

        // Check if the file exists and get its size
        if (fs.existsSync(tempFilePath)) {
            const stats = fs.statSync(tempFilePath);
            // console.log(`[UPLOAD-TO-S3-ENDPOINT] Temporary file size: ${stats.size} bytes`);

            if (stats.size === 0) {
                throw new Error('Downloaded file is empty (0 bytes)');
            }
        } else {
            throw new Error(`Temporary file was not created: ${tempFilePath}`);
        }

        // Generate a unique key for the S3 object
        const dateFolder = new Date().toISOString().slice(0, 10).replace(/-/g, '/');
        const uniqueId = uuidv4();
        const s3Key = `videos/${userId}/${dateFolder}/${uniqueId}.mp4`;
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Generated S3 key: ${s3Key}`);

        // Read the file from the temporary location
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Reading file from temporary location...`);
        const fileContent = fs.readFileSync(tempFilePath);
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] File content loaded, size: ${fileContent.length} bytes`);

        // Prepare metadata object with proper formatting
        const formattedMetadata = {};
        if (metadata) {
            Object.entries(metadata).forEach(([key, value]) => {
                if (value !== undefined && value !== null) {
                    formattedMetadata[key] = String(value);
                }
            });
        }

        // Add required metadata
        formattedMetadata['user-id'] = String(userId);
        if (taskId) formattedMetadata['task-id'] = String(taskId);
        if (modelId) formattedMetadata['model-id'] = String(modelId);

        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Formatted metadata:`, JSON.stringify(formattedMetadata, null, 2));

        // Log S3 configuration (don't log credentials!)
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] AWS Region: ${process.env.AWS_REGION || 'us-east-1'}`);
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] S3 Bucket: ${BUCKET_NAME}`);

        // Upload to S3
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Preparing S3 upload parameters...`);
        const params = {
            Bucket: BUCKET_NAME,
            Key: s3Key,
            Body: fileContent,
            ContentType: 'video/mp4',
            Metadata: formattedMetadata
        };

        // Check if public ACL is needed based on environment variable
        if (process.env.S3_PUBLIC_ACCESS === 'true') {
            // console.log(`[UPLOAD-TO-S3-ENDPOINT] Adding public-read ACL`);
            params.ACL = 'public-read';
        } else {
            // console.log(`[UPLOAD-TO-S3-ENDPOINT] Skipping ACL setting (not enabled)`);
        }

        // console.log(`[UPLOAD-TO-S3-ENDPOINT] Starting S3 upload...`);
        const uploadResult = await s3.upload(params).promise();
        // console.log(`[UPLOAD-TO-S3-ENDPOINT] S3 upload completed successfully`);
    //     console.log(`[UPLOAD-TO-S3-ENDPOINT] Upload result:`, JSON.stringify({
    //     Location: uploadResult.Location,
    //         Bucket: uploadResult.Bucket,
    //         Key: uploadResult.Key,
    //         ETag: uploadResult.ETag
    // }, null, 2));

    // Delete the temporary file
    // console.log(`[UPLOAD-TO-S3-ENDPOINT] Deleting temporary file...`);
    fs.unlinkSync(tempFilePath);
    // console.log(`[UPLOAD-TO-S3-ENDPOINT] Temporary file deleted`);

    // Get the direct S3 URL
    const s3Url = uploadResult.Location;

    // If task ID is provided, update the database
    if (taskId) {
        try {
            // console.log(`[UPLOAD-TO-S3-ENDPOINT] Updating video_tasks table with S3 URL for taskId: ${taskId}`);
            const { error: updateError } = await supabase
                .from('video_tasks')
                .update({
                    s3_video_url: s3Url,
                    status: 'SUCCEEDED'
                })
                .eq('task_id', taskId)
                .eq('user_id', userId);

            if (updateError) {
                // console.error(`[UPLOAD-TO-S3-ENDPOINT] Error updating video_tasks:`, updateError);
            } else {
                // console.log(`[UPLOAD-TO-S3-ENDPOINT] Successfully updated video_tasks table`);
            }
        } catch (dbError) {
            // console.error(`[UPLOAD-TO-S3-ENDPOINT] Database update error:`, dbError);
        }
    }

    // Return the S3 URL and key
    res.status(200).json({
        message: 'Video uploaded successfully',
        s3Url: s3Url,
        s3Key: s3Key
    });
} catch (error) {
    // console.error(`[UPLOAD-TO-S3-ENDPOINT] Error uploading to S3:`, error);

    // Log detailed error information
    if (error.response) {
        // console.error(`[UPLOAD-TO-S3-ENDPOINT] Error response status:`, error.response.status);
        // console.error(`[UPLOAD-TO-S3-ENDPOINT] Error response data:`, error.response.data);
    }

    if (error.code) {
        // console.error(`[UPLOAD-TO-S3-ENDPOINT] Error code:`, error.code);
    }

    // Clean up temporary file if it exists
    try {
        if (tempFilePath && fs.existsSync(tempFilePath)) {
            fs.unlinkSync(tempFilePath);
            // console.log(`[UPLOAD-TO-S3-ENDPOINT] Cleaned up temporary file after error`);
        }
    } catch (cleanupError) {
        // console.error(`[UPLOAD-TO-S3-ENDPOINT] Error during cleanup:`, cleanupError);
    }

    res.status(500).json({
        message: 'Failed to upload video to S3',
        error: error.message
    });
}
});



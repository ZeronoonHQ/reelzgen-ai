// video-joiner-processor.js
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import axios from 'axios';
import FormData from 'form-data';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import logger from '../utils/logger.js';

// Resolve __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// API URL for file uploads (your existing upload endpoint)
const UPLOAD_API_URL = process.env.API_BASE_URL + '/upload';

// Temp directory for downloaded files
const tempDir = path.join(__dirname, '../temp');
if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
}

/**
 * Process video joining task and update Supabase with the result
 * @param {Object} job - Contains task data and supabase client
 * @param {Object} job.data - The task data
 * @param {Object} job.supabase - Supabase client
 */
export async function processVideoJoining(job) {
    // Extract supabase client and data correctly from the job object
    const { data, supabase } = job;
    const { taskId, userId, firstVideoUrl, secondVideoUrl, transition, title } = data;

    logger.info(`Processing video joining task: ${taskId}`);

    try {
        // Update task status in Supabase
        await supabase
            .from('video_join_projects')
            .update({ status: 'processing' })
            .eq('id', taskId);

        // Download videos
        const firstVideoPath = await downloadVideo(firstVideoUrl, 'first');
        const secondVideoPath = await downloadVideo(secondVideoUrl, 'second');

        // Output path for the joined video
        const outputPath = path.join(tempDir, `joined-${taskId}.mp4`);

        // Create FFmpeg command based on transition
        const ffmpegCommand = buildFfmpegCommand(
            firstVideoPath,
            secondVideoPath,
            outputPath,
            transition
        );

        // Execute FFmpeg command
        await executeFFmpegCommand(ffmpegCommand);

        // Upload the processed video using your existing upload route
        const outputVideoUrl = await uploadToS3(outputPath);

        // Update task status and output URL in Supabase
        await supabase
            .from('video_join_projects')
            .update({
                status: 'completed',
                output_video_url: outputVideoUrl
            })
            .eq('id', taskId);

        // Clean up temporary files
        cleanupTempFiles(firstVideoPath, secondVideoPath, outputPath);

        logger.info(`Video joining task completed: ${taskId}, outputUrl: ${outputVideoUrl}`);

        return {
            success: true,
            taskId,
            outputVideoUrl
        };

    } catch (error) {
        logger.error(`Error processing video joining task: ${taskId}`, error);

        // Update task with error in Supabase
        await supabase
            .from('video_join_projects')
            .update({
                status: 'failed',
                error_message: error.message || 'Unknown error'
            })
            .eq('id', taskId);

        // Clean up any temporary files
        cleanupTempFiles();

        throw error;
    }
}

/**
 * Download video from URL
 */
async function downloadVideo(url, prefix) {
    const filename = `${prefix}-${uuidv4()}.mp4`;
    const filepath = path.join(tempDir, filename);
    const writer = fs.createWriteStream(filepath);

    logger.info(`Downloading video: ${url} to ${filepath}`);

    const response = await axios({
        url,
        method: 'GET',
        responseType: 'stream'
    });

    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
        writer.on('finish', () => resolve(filepath));
        writer.on('error', reject);
    });
}

/**
 * Build FFmpeg command based on transition type
 */
function buildFfmpegCommand(firstVideo, secondVideo, outputPath, transition) {
    // Base command to get video info
    const baseCommand = [
        '-i', firstVideo,
        '-i', secondVideo
    ];

    let filterComplex = '';

    // Configure filter based on transition type
    switch (transition) {
        case 'fade':
            // Crossfade transition
            filterComplex = '[0:v][1:v]xfade=transition=fade:duration=1:offset=4,format=yuv420p[v]';
            break;
        case 'wipe-left':
            // Wipe left transition
            filterComplex = '[0:v][1:v]xfade=transition=slideleft:duration=1:offset=4,format=yuv420p[v]';
            break;
        case 'wipe-right':
            // Wipe right transition
            filterComplex = '[0:v][1:v]xfade=transition=slideright:duration=1:offset=4,format=yuv420p[v]';
            break;
        case 'dissolve':
            // Dissolve transition
            filterComplex = '[0:v][1:v]xfade=transition=dissolve:duration=1:offset=4,format=yuv420p[v]';
            break;
        default:
            // No transition, just concatenate
            filterComplex = '[0:v][1:v]concat=n=2:v=1:a=0[v]';
            break;
    }

    // Complete the command
    return [
        ...baseCommand,
        '-filter_complex', filterComplex,
        '-map', '[v]',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '22',
        '-movflags', '+faststart', // Enable fast start for web playback
        outputPath
    ];
}

/**
 * Execute FFmpeg command
 */
function executeFFmpegCommand(args) {
    return new Promise((resolve, reject) => {
        logger.info(`Executing FFmpeg command: ffmpeg ${args.join(' ')}`);

        const ffmpeg = spawn('ffmpeg', args);

        let ffmpegLogs = '';

        ffmpeg.stdout.on('data', (data) => {
            ffmpegLogs += data.toString();
        });

        ffmpeg.stderr.on('data', (data) => {
            ffmpegLogs += data.toString();
            logger.debug(`FFmpeg output: ${data.toString()}`);
        });

        ffmpeg.on('close', (code) => {
            if (code === 0) {
                logger.info('FFmpeg command completed successfully');
                resolve(ffmpegLogs);
            } else {
                logger.error(`FFmpeg exited with code ${code}. Logs: ${ffmpegLogs}`);
                reject(new Error(`FFmpeg exited with code ${code}. Logs: ${ffmpegLogs}`));
            }
        });

        ffmpeg.on('error', (err) => {
            logger.error(`Failed to start FFmpeg process: ${err.message}`);
            reject(new Error(`Failed to start FFmpeg process: ${err.message}`));
        });
    });
}

/**
 * Upload the joined video to S3 using your existing upload API
 */
async function uploadToS3(filePath) {
    logger.info(`Uploading processed video to S3: ${filePath}`);

    try {
        // Create form data with the file
        const formData = new FormData();
        formData.append('file', fs.createReadStream(filePath));

        // Upload using your existing upload API
        const response = await axios.post(UPLOAD_API_URL, formData, {
            headers: {
                ...formData.getHeaders()
            },
            maxContentLength: Infinity,
            maxBodyLength: Infinity
        });

        if (response.data && response.data.url) {
            logger.info(`Video uploaded successfully to S3: ${response.data.url}`);
            return response.data.url;
        } else {
            throw new Error('Invalid response from upload API');
        }
    } catch (error) {
        logger.error('Error uploading to S3:', error);
        throw new Error(`Failed to upload joined video: ${error.message}`);
    }
}

/**
 * Clean up temporary files
 */
function cleanupTempFiles(...filePaths) {
    try {
        // If specific paths are provided, clean those up
        if (filePaths && filePaths.length > 0) {
            filePaths.forEach(filePath => {
                if (filePath && fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                    logger.debug(`Deleted temporary file: ${filePath}`);
                }
            });
        }
    } catch (cleanupError) {
        logger.warn(`Error cleaning up temporary files:`, cleanupError);
    }
}
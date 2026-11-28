// ffmpegBrollService.js
import fs from 'fs-extra';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import AWS from 'aws-sdk';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { supabase } from '../config/supabase.js';

// Promisify exec for async/await usage
const execAsync = promisify(exec);

// Get the directory name
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Temporary directory for file processing
const TEMP_DIR = path.join(__dirname, '../temp');
if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Initialize AWS S3
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

// Logger utility
const logger = {
    info: (message, data) => {
        console.log(`[FFMPEG BROLL SERVICE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[FFMPEG BROLL SERVICE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[FFMPEG BROLL SERVICE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[FFMPEG BROLL SERVICE DEBUG] ${message}`, data || '');
    }
};

/**
 * Check if FFmpeg is installed and available
 * @returns {Promise<boolean>} True if FFmpeg is available
 */
async function checkFFmpegAvailability() {
    try {
        await execAsync('ffmpeg -version');
        return true;
    } catch (error) {
        logger.error('FFmpeg is not available:', error);
        return false;
    }
}

/**
 * Download a file from a URL to the local filesystem
 * @param {string} url - URL of the file to download
 * @param {string} outputPath - Path where to save the file
 * @returns {Promise<string>} Path to the downloaded file
 */
async function downloadFile(url, outputPath) {
    try {
        const response = await axios({
            method: 'get',
            url: url,
            responseType: 'stream'
        });

        const writer = fs.createWriteStream(outputPath);

        response.data.pipe(writer);

        return new Promise((resolve, reject) => {
            writer.on('finish', () => resolve(outputPath));
            writer.on('error', reject);
        });
    } catch (error) {
        logger.error(`Error downloading file from ${url}:`, error);
        throw new Error(`Failed to download file: ${error.message}`);
    }
}

/**
 * Upload a file to S3
 * @param {string} filePath - Path to the local file
 * @param {string} s3Key - S3 key where to store the file
 * @param {string} contentType - Content type of the file
 * @returns {Promise<string>} URL of the uploaded file
 */
async function uploadToS3(filePath, s3Key, contentType) {
    try {
        const fileContent = await fs.readFile(filePath);

        const params = {
            Bucket: process.env.S3_BUCKET,
            Key: s3Key,
            Body: fileContent,
            ContentType: contentType
        };

        const uploadResult = await s3.upload(params).promise();
        return uploadResult.Location;
    } catch (error) {
        logger.error(`Error uploading file to S3:`, error);
        throw new Error(`Failed to upload file to S3: ${error.message}`);
    }
}

/**
 * Get video duration in seconds using FFmpeg
 * @param {string} videoPath - Path to the video file
 * @returns {Promise<number>} Duration in seconds
 */
async function getVideoDuration(videoPath) {
    try {
        const { stdout } = await execAsync(
            `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${videoPath}"`
        );
        return parseFloat(stdout.trim());
    } catch (error) {
        logger.error(`Error getting video duration:`, error);
        throw new Error(`Failed to get video duration: ${error.message}`);
    }
}

/**
 * Add voiceover audio to a video file
 * @param {string} videoPath - Path to the video file
 * @param {string} audioPath - Path to the audio file
 * @param {string} outputPath - Path where to save the output file
 * @param {number} videoDuration - Duration of the video in seconds
 * @param {number} audioDuration - Duration of the audio in seconds
 * @returns {Promise<string>} Path to the output file
 */
async function addVoiceoverToVideo(videoPath, audioPath, outputPath, videoDuration, audioDuration) {
    try {
        // Determine the output duration
        const outputDuration = Math.max(videoDuration, audioDuration);

        // Command to merge video and audio, looping video if needed
        let ffmpegCmd;
        if (videoDuration < audioDuration) {
            // If video is shorter than audio, loop the video
            ffmpegCmd = `ffmpeg -i "${videoPath}" -stream_loop -1 -i "${audioPath}" -map 0:v -map 1:a -c:v copy -c:a aac -shortest -t ${audioDuration} "${outputPath}"`;
        } else {
            // If video is longer than or equal to audio, just combine them
            ffmpegCmd = `ffmpeg -i "${videoPath}" -i "${audioPath}" -map 0:v -map 1:a -c:v copy -c:a aac -t ${videoDuration} "${outputPath}"`;
        }

        // Execute the FFmpeg command
        await execAsync(ffmpegCmd);

        return outputPath;
    } catch (error) {
        logger.error(`Error adding voiceover to video:`, error);
        throw new Error(`Failed to add voiceover to video: ${error.message}`);
    }
}

/**
 * Get audio duration in seconds using FFmpeg
 * @param {string} audioPath - Path to the audio file
 * @returns {Promise<number>} Duration in seconds
 */
async function getAudioDuration(audioPath) {
    try {
        const { stdout } = await execAsync(
            `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}"`
        );
        return parseFloat(stdout.trim());
    } catch (error) {
        logger.error(`Error getting audio duration:`, error);
        throw new Error(`Failed to get audio duration: ${error.message}`);
    }
}

/**
 * Process a broll video by adding a voiceover
 * @param {string} taskId - ID of the task
 * @param {string} videoUrl - URL of the video file
 * @param {string} audioUrl - URL of the audio file
 * @param {string} script - Voiceover script (for metadata)
 * @param {string} title - Title of the video (for metadata)
 * @returns {Promise<string>} URL of the processed video
 */
export async function processBrollVoiceover(taskId, videoUrl, audioUrl, script, title) {
    // Create a unique processing directory for this task
    const processingDir = path.join(TEMP_DIR, taskId);
    if (!fs.existsSync(processingDir)) {
        fs.mkdirSync(processingDir, { recursive: true });
    }

    try {
        // Check if FFmpeg is available
        const ffmpegAvailable = await checkFFmpegAvailability();
        if (!ffmpegAvailable) {
            throw new Error('FFmpeg is not available. Please install FFmpeg to process videos.');
        }

        // Update task status to processing
        await supabase
            .from('broll_voiceovers')
            .update({
                status: 'processing',
                remotion_progress: 10
            })
            .eq('id', taskId);

        // Download video and audio files
        logger.info(`Downloading video file from ${videoUrl}`);
        const videoPath = path.join(processingDir, 'input_video' + path.extname(new URL(videoUrl).pathname));
        await downloadFile(videoUrl, videoPath);

        logger.info(`Downloading audio file from ${audioUrl}`);
        const audioPath = path.join(processingDir, 'voiceover.mp3');
        await downloadFile(audioUrl, audioPath);

        // Update progress
        await supabase
            .from('broll_voiceovers')
            .update({
                remotion_progress: 30
            })
            .eq('id', taskId);

        // Get durations
        const videoDuration = await getVideoDuration(videoPath);
        const audioDuration = await getAudioDuration(audioPath);

        logger.info(`Video duration: ${videoDuration}s, Audio duration: ${audioDuration}s`);

        // Update progress
        await supabase
            .from('broll_voiceovers')
            .update({
                remotion_progress: 40
            })
            .eq('id', taskId);

        // Process the video with FFmpeg
        const outputPath = path.join(processingDir, 'output_video.mp4');
        await addVoiceoverToVideo(videoPath, audioPath, outputPath, videoDuration, audioDuration);

        // Update progress
        await supabase
            .from('broll_voiceovers')
            .update({
                remotion_progress: 80
            })
            .eq('id', taskId);

        // Upload the result to S3
        const s3Key = `broll/${taskId}/output_video.mp4`;
        const outputUrl = await uploadToS3(outputPath, s3Key, 'video/mp4');

        logger.info(`Video processing completed. Output URL: ${outputUrl}`);

        // Update progress to complete
        await supabase
            .from('broll_voiceovers')
            .update({
                remotion_progress: 100
            })
            .eq('id', taskId);

        // Clean up temporary files
        await fs.remove(processingDir);

        return outputUrl;
    } catch (error) {
        logger.error(`Error processing broll voiceover for task ${taskId}:`, error);

        // Update status to failed
        try {
            await supabase
                .from('broll_voiceovers')
                .update({
                    status: 'failed',
                    error_message: `Processing failed: ${error.message}`
                })
                .eq('id', taskId);
        } catch (updateError) {
            logger.error(`Error updating failed status for task ${taskId}:`, updateError);
        }

        // Clean up temporary files
        try {
            await fs.remove(processingDir);
        } catch (cleanupError) {
            logger.error(`Error cleaning up temporary files for task ${taskId}:`, cleanupError);
        }

        throw error;
    }
}

/**
 * Just a stub for compatibility - we're not using this in the new implementation
 */
export function generateScript() {
    throw new Error('This function is not implemented in the FFmpeg service');
}

/**
 * Just a stub for compatibility - we're not using this in the new implementation
 */
export function renderWithRemotionLambda() {
    throw new Error('This function is not implemented in the FFmpeg service');
}

export default {
    processBrollVoiceover,
    generateScript,
    renderWithRemotionLambda
};
// twoStageWebmProcessor.js - Complete rebuild with two-stage approach for better transparency
import { spawn } from 'child_process';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import axios from 'axios';
import ffmpegPath from 'ffmpeg-static';

// Input and output paths
// Usage: node experiments/chroma-key/twoStageWebmProcessor.js <avatar.webm URL> [background image URL]
const INPUT_WEBM_URL = process.argv[2];
if (!INPUT_WEBM_URL) {
    console.error('Pass the URL of an avatar .webm (alpha or green-screen) as the first argument');
    process.exit(1);
}
const BACKGROUND_IMAGE_URL = process.argv[3] || 'https://images.pexels.com/photos/255379/pexels-photo-255379.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2';
const OUTPUT_DIR = path.join(process.cwd(), 'output');

// Helper function to run FFmpeg commands
const runFFmpeg = async (args, logMessage) => {
    console.log(logMessage);

    return new Promise((resolve, reject) => {
        const ffmpeg = spawn(ffmpegPath, args);

        ffmpeg.stderr.on('data', (data) => {
            console.log(`FFmpeg: ${data.toString()}`);
        });

        ffmpeg.on('close', (code) => {
            if (code === 0) {
                console.log('Command completed successfully');
                resolve();
            } else {
                console.error(`Command failed with code ${code}`);
                reject(new Error(`Command failed with code ${code}`));
            }
        });
    });
};

// Download file helper
const downloadFile = async (url, outputPath, fileDescription) => {
    console.log(`Downloading ${fileDescription} from ${url}`);

    try {
        const response = await axios.get(url, { responseType: 'arraybuffer' });
        await fs.writeFile(outputPath, Buffer.from(response.data));
        console.log(`${fileDescription} downloaded, size: ${response.data.length} bytes`);
        return true;
    } catch (error) {
        console.error(`Error downloading ${fileDescription}: ${error.message}`);
        return false;
    }
};

async function processWebm() {
    // Create output directory
    await fs.ensureDir(OUTPUT_DIR);

    // Download files
    const webmPath = path.join(OUTPUT_DIR, 'input.webm');
    const bgPath = path.join(OUTPUT_DIR, 'background.jpg');

    const webmSuccess = await downloadFile(INPUT_WEBM_URL, webmPath, 'WebM file');
    const bgSuccess = await downloadFile(BACKGROUND_IMAGE_URL, bgPath, 'background image');

    if (!webmSuccess || !bgSuccess) {
        console.error('Failed to download required files');
        return;
    }

    // STAGE 1: Extract audio
    const audioPath = path.join(OUTPUT_DIR, 'audio.opus');
    await runFFmpeg([
        '-y',
        '-i', webmPath,
        '-vn',
        '-c:a', 'copy',
        audioPath
    ], 'Extracting audio...');

    // STAGE 2: Process the WebM with chromakey (two-pass approach)
    // First pass: Apply aggressive colorkey to remove black background
    const firstPassPath = path.join(OUTPUT_DIR, 'first_pass.webm');
    await runFFmpeg([
        '-y',
        '-i', webmPath,
        '-vf', 'colorkey=0x000000:similarity=0.7:blend=0.3,format=yuva420p',
        '-c:v', 'libvpx-vp9',
        '-pix_fmt', 'yuva420p',
        '-auto-alt-ref', '0',
        '-b:v', '3000k',
        '-deadline', 'good',
        '-cpu-used', '2',
        '-an',  // No audio in this pass
        firstPassPath
    ], 'First pass transparency processing...');

    // Second pass: Apply additional filtering to clean up edges and improve transparency
    const processedPath = path.join(OUTPUT_DIR, 'processed.webm');
    await runFFmpeg([
        '-y',
        '-i', firstPassPath,
        '-vf', 'alphamerge,format=yuva420p',
        '-c:v', 'libvpx-vp9',
        '-pix_fmt', 'yuva420p',
        '-auto-alt-ref', '0',
        '-b:v', '3000k',
        '-deadline', 'good',
        '-cpu-used', '2',
        '-an',  // No audio yet
        processedPath
    ], 'Second pass transparency processing...');

    // Create a background video (10 seconds or match the audio duration)
    const bgVideoPath = path.join(OUTPUT_DIR, 'background.mp4');

    // Get audio duration first
    const tmpDuration = await new Promise((resolve) => {
        const ffprobe = spawn(ffmpegPath, [
            '-i', audioPath,
            '-show_entries', 'format=duration',
            '-v', 'quiet',
            '-of', 'csv=p=0'
        ]);

        let output = '';
        ffprobe.stdout.on('data', (data) => {
            output += data.toString();
        });

        ffprobe.on('close', () => {
            const duration = parseFloat(output.trim()) || 10;
            resolve(duration);
        });
    });

    // Create background with the correct duration
    await runFFmpeg([
        '-y',
        '-loop', '1',
        '-i', bgPath,
        '-t', String(tmpDuration),
        '-vf', 'scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2',
        '-c:v', 'libx264',
        '-r', '30',
        '-pix_fmt', 'yuv420p',
        bgVideoPath
    ], 'Creating background video...');

    // Combine background, processed avatar video, and audio
    const avatarWidth = 640;
    const avatarHeight = 720;
    const bottomPadding = 30;

    const finalPath = path.join(OUTPUT_DIR, 'final.webm');
    await runFFmpeg([
        '-y',
        '-i', bgVideoPath,
        '-i', processedPath,
        '-i', audioPath,
        '-filter_complex',
        `[1:v]scale=${avatarWidth}:${avatarHeight}[scaled_avatar];` +
        `[0:v][scaled_avatar]overlay=(W-w)/2:main_h-h-${bottomPadding}:shortest=1[outv]`,
        '-map', '[outv]',
        '-map', '2:a',  // Use the separately extracted audio
        '-c:v', 'libvpx-vp9',
        '-pix_fmt', 'yuva420p',
        '-auto-alt-ref', '0',
        '-b:v', '4000k',
        '-c:a', 'libopus',
        finalPath
    ], 'Creating final WebM video...');

    // Create MP4 version for wider compatibility
    const mp4Path = path.join(OUTPUT_DIR, 'final.mp4');
    await runFFmpeg([
        '-y',
        '-i', finalPath,
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-preset', 'medium',
        '-crf', '23',
        '-c:a', 'aac',
        mp4Path
    ], 'Creating MP4 version...');

    console.log('\n==== PROCESSING COMPLETE ====');
    console.log(`WebM output: ${path.resolve(finalPath)}`);
    console.log(`MP4 output: ${path.resolve(mp4Path)}`);
}

// Run the processing
processWebm().catch(error => {
    console.error('Fatal error:', error);
});
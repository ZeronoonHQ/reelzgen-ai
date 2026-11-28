// finelyTunedTransparency.js - Advanced multi-step approach
import { spawn } from 'child_process';
import fs from 'fs-extra';
import path from 'path';
import axios from 'axios';
import ffmpegPath from 'ffmpeg-static';

// Input and output paths
// Usage: node experiments/chroma-key/finelyTunedTransparency.js <avatar.webm URL> [background image URL]
const INPUT_WEBM_URL = process.argv[2];
if (!INPUT_WEBM_URL) {
    console.error('Pass the URL of an avatar .webm (alpha or green-screen) as the first argument');
    process.exit(1);
}
const BACKGROUND_IMAGE_URL = process.argv[3] || 'https://images.pexels.com/photos/255379/pexels-photo-255379.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2';
const OUTPUT_DIR = path.join(process.cwd(), 'output');

/**
 * Execute a single FFmpeg command and return a promise
 */
const executeFFmpeg = (args) => {
    return new Promise((resolve, reject) => {
        const process = spawn(ffmpegPath, args);

        // Collect output for debugging
        let outputLog = '';
        process.stderr.on('data', (data) => {
            const chunk = data.toString();
            outputLog += chunk;
            console.log(`FFmpeg: ${chunk.trim()}`);
        });

        process.on('close', (code) => {
            if (code === 0) {
                resolve(outputLog);
            } else {
                console.error('FFmpeg command failed with code:', code);
                reject(new Error(`FFmpeg failed with code ${code}: ${outputLog}`));
            }
        });
    });
};

/**
 * Create a single color test image
 */
async function createColorTestImage(color, outputPath) {
    await executeFFmpeg([
        '-y',
        '-f', 'lavfi',
        '-i', `color=c=${color}:s=100x100:d=1`,
        '-frames:v', '1',
        outputPath
    ]);
    console.log(`Created test image for color ${color} at ${outputPath}`);
}

/**
 * More sophisticated approach with multiple colorkey passes and intermediate checks
 */
async function finelyTunedTransparency() {
    try {
        // Create output directory
        await fs.ensureDir(OUTPUT_DIR);

        // Download files
        console.log('Downloading input files...');
        const webmFile = path.join(OUTPUT_DIR, 'input.webm');
        const bgImageFile = path.join(OUTPUT_DIR, 'background.jpg');

        await Promise.all([
            axios.get(INPUT_WEBM_URL, { responseType: 'arraybuffer' })
                .then(res => fs.writeFile(webmFile, Buffer.from(res.data)))
                .then(() => console.log('WebM file downloaded successfully')),

            axios.get(BACKGROUND_IMAGE_URL, { responseType: 'arraybuffer' })
                .then(res => fs.writeFile(bgImageFile, Buffer.from(res.data)))
                .then(() => console.log('Background image downloaded successfully'))
        ]);

        // Extract the first frame to analyze the black color
        console.log('Extracting first frame for analysis...');
        const firstFramePath = path.join(OUTPUT_DIR, 'first_frame.png');
        await executeFFmpeg([
            '-y',
            '-i', webmFile,
            '-vframes', '1',
            '-an',
            firstFramePath
        ]);

        // Extract audio
        console.log('Extracting audio...');
        const audioFile = path.join(OUTPUT_DIR, 'audio.aac');
        await executeFFmpeg([
            '-y',
            '-i', webmFile,
            '-vn',
            '-c:a', 'aac',
            '-b:a', '192k',
            audioFile
        ]);

        // Create test images for various black shades
        // These help us identify which blacks we need to target
        const testDir = path.join(OUTPUT_DIR, 'test_colors');
        await fs.ensureDir(testDir);

        const blackShades = [
            '0x000000', // Pure black
            '0x050505', // Very dark gray
            '0x101010', // Dark gray
            '0x151515', // Medium dark gray
            '0x202020'  // Lighter dark gray
        ];

        for (const color of blackShades) {
            await createColorTestImage(color, path.join(testDir, `${color.substring(2)}.png`));
        }

        // Multi-pass transparency approach - stacking colorkey operations
        // Pass 1: Start with pure black
        console.log('PASS 1: Processing pure black (0x000000)...');
        const firstPassFile = path.join(OUTPUT_DIR, 'pass1.mp4');
        await executeFFmpeg([
            '-y',
            '-i', webmFile,
            '-vf', 'colorkey=0x000000:similarity=0.4:blend=0.1,format=yuva420p',
            '-c:v', 'libx264',
            '-preset', 'medium',
            '-crf', '18',
            '-pix_fmt', 'yuva420p',
            '-an',
            firstPassFile
        ]);

        // Pass 2: Very dark gray
        console.log('PASS 2: Processing very dark gray (0x050505)...');
        const secondPassFile = path.join(OUTPUT_DIR, 'pass2.mp4');
        await executeFFmpeg([
            '-y',
            '-i', firstPassFile,
            '-vf', 'colorkey=0x050505:similarity=0.2:blend=0.1,format=yuva420p',
            '-c:v', 'libx264',
            '-preset', 'medium',
            '-crf', '18',
            '-pix_fmt', 'yuva420p',
            '-an',
            secondPassFile
        ]);

        // Pass 3: Dark gray
        console.log('PASS 3: Processing dark gray (0x101010)...');
        const thirdPassFile = path.join(OUTPUT_DIR, 'pass3.mp4');
        await executeFFmpeg([
            '-y',
            '-i', secondPassFile,
            '-vf', 'colorkey=0x101010:similarity=0.1:blend=0.1,format=yuva420p',
            '-c:v', 'libx264',
            '-preset', 'medium',
            '-crf', '18',
            '-pix_fmt', 'yuva420p',
            '-an',
            thirdPassFile
        ]);

        // Test overlaying on a bright background to check transparency
        console.log('Creating test overlay on bright background...');
        const testOverlayFile = path.join(OUTPUT_DIR, 'test_overlay.mp4');
        await executeFFmpeg([
            '-y',
            '-f', 'lavfi',
            '-i', 'color=c=yellow:s=1280x720:d=5',
            '-i', thirdPassFile,
            '-filter_complex', '[0:v][1:v]overlay=0:0:shortest=1[out]',
            '-map', '[out]',
            '-c:v', 'libx264',
            '-preset', 'medium',
            '-crf', '18',
            '-pix_fmt', 'yuv420p',
            '-t', '5',
            testOverlayFile
        ]);

        // Create the final overlay with the actual background
        console.log('Creating final overlay with actual background...');
        const finalOutput = path.join(OUTPUT_DIR, 'final_overlay.mp4');

        await executeFFmpeg([
            '-y',
            '-loop', '1',
            '-i', bgImageFile,
            '-i', thirdPassFile,
            '-i', audioFile,
            '-filter_complex', [
                // Get background image duration to match audio
                '[0:v]trim=duration=600[bg_trim]',
                // Scale background to appropriate size
                '[bg_trim]scale=1280x720:force_original_aspect_ratio=decrease,pad=1280x720:(ow-iw)/2:(oh-ih)/2[bg]',
                // Scale avatar to desired size
                '[1:v]scale=640:720[avatar]',
                // Position avatar at center bottom
                '[bg][avatar]overlay=(W-w)/2:(H-h-30):shortest=1[out]'
            ].join(';'),
            '-map', '[out]',
            '-map', '2:a',
            '-c:v', 'libx264',
            '-preset', 'medium',
            '-crf', '23',
            '-pix_fmt', 'yuv420p',
            '-c:a', 'aac',
            '-shortest',
            finalOutput
        ]);

        // Output a WebM version as well
        console.log('Creating WebM version...');
        const webmOutput = path.join(OUTPUT_DIR, 'thefinal_overlay.webm');

        await executeFFmpeg([
            '-y',
            '-i', finalOutput,
            '-c:v', 'libvpx-vp9',
            '-b:v', '2M',
            '-c:a', 'libopus',
            webmOutput
        ]);

        console.log('\n==== FINELY-TUNED TRANSPARENCY PROCESS COMPLETE ====');
        console.log(`Test overlay (yellow background): ${path.resolve(testOverlayFile)}`);
        console.log(`Final MP4: ${path.resolve(finalOutput)}`);
        console.log(`Final WebM: ${path.resolve(webmOutput)}`);

    } catch (error) {
        console.error('Error during processing:', error);
    }
}

// Run the process
finelyTunedTransparency();
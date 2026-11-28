// green-screen-remover.mjs
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// ESM equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Removes green screen from a video using FFmpeg
 * @param {string} inputFile - Path to input video file
 * @param {object} options - Options for green screen removal
 * @param {string} options.outputFile - Path to output video file
 * @param {string} options.keyColor - Color to key out in hex format (e.g. '00FF00')
 * @param {number} options.similarity - How close a color needs to be to key color (0.0-1.0)
 * @param {number} options.blend - How harsh the key is (0.0-1.0)
 * @returns {Promise} - Resolves when processing is complete
 */
export function removeGreenScreen(inputFile, options = {}) {
    const defaults = {
        outputFile: path.join(path.dirname(inputFile),
            path.basename(inputFile, path.extname(inputFile)) + '_transparent.webm'),
        keyColor: '000000',
        similarity: 0.2,
        blend: 0.3
    };

    const config = { ...defaults, ...options };
    const keyColor = config.keyColor.replace(/^#/, '0x');

    return new Promise((resolve, reject) => {
        if (!fs.existsSync(inputFile)) {
            reject(new Error(`Input file does not exist: ${inputFile}`));
            return;
        }

        // Fixed FFmpeg arguments to properly handle audio and video codecs
        const ffmpegArgs = [
            '-i', inputFile,
            '-vf', `colorkey=${keyColor}:similarity=${config.similarity}:blend=${config.blend}`,
            '-c:v', 'libvpx-vp9',
            '-auto-alt-ref', '0',
            '-c:a', 'libopus',
            '-f', 'webm',
            config.outputFile
        ];

        console.log('Running FFmpeg command:', 'ffmpeg', ffmpegArgs.join(' '));

        const ffmpeg = spawn('ffmpeg', ffmpegArgs);

        let stderrData = '';

        ffmpeg.stdout.on('data', (data) => {
            process.stdout.write(data.toString());
        });

        ffmpeg.stderr.on('data', (data) => {
            stderrData += data.toString();
            process.stderr.write(data.toString());
        });

        ffmpeg.on('close', (code) => {
            if (code === 0) {
                console.log(`\nProcessing complete. Output saved to: ${config.outputFile}`);
                resolve(config.outputFile);
            } else {
                reject(new Error(`FFmpeg process failed with code ${code}:\n${stderrData}`));
            }
        });

        ffmpeg.on('error', (err) => {
            reject(new Error(`Failed to start FFmpeg process: ${err.message}`));
        });
    });
}

// CLI usage check
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);

    if (args.length < 1) {
        console.error('Usage: node green-screen-remover.mjs <input-file> [options]');
        console.error('Options:');
        console.error('  --output=<file>      Output file path (default: <input>_transparent.webm)');
        console.error('  --color=<hex>        Key color in hex format (default: 00FF00)');
        console.error('  --similarity=<float> Color similarity value 0.0-1.0 (default: 0.2)');
        console.error('  --blend=<float>      Blend value 0.0-1.0 (default: 0.3)');
        process.exit(1);
    }

    const inputFile = args[0];
    const options = {};

    args.slice(1).forEach(arg => {
        if (arg.startsWith('--output=')) {
            options.outputFile = arg.substring(9);
        } else if (arg.startsWith('--color=')) {
            options.keyColor = arg.substring(8);
        } else if (arg.startsWith('--similarity=')) {
            options.similarity = parseFloat(arg.substring(13));
        } else if (arg.startsWith('--blend=')) {
            options.blend = parseFloat(arg.substring(8));
        }
    });

    removeGreenScreen(inputFile, options)
        .then(outputFile => {
            console.log(`Successfully processed video: ${outputFile}`);
        })
        .catch(err => {
            console.error('Error:', err.message);
            process.exit(1);
        });
}
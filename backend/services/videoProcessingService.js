// server/services/videoProcessingService.js
import ffmpeg from 'fluent-ffmpeg';
import fs from 'fs';
import { promises as fsPromises } from 'fs';
import path from 'path';
import axios from 'axios';
import { createReadStream, createWriteStream } from 'fs';
import { supabase } from "../config/supabase.js";

// Function to download Rubik Mono One font if not available
const downloadRubikMonoFont = async () => {
    // Create a fonts directory in the project
    const fontsDir = path.join(process.cwd(), 'public', 'fonts');
    if (!fs.existsSync(fontsDir)) {
        fs.mkdirSync(fontsDir, { recursive: true });
    }

    const fontPath = path.join(fontsDir, 'RubikMonoOne-Regular.ttf');

    // Skip download if font already exists
    if (fs.existsSync(fontPath)) {
        console.log('Rubik Mono One font already exists');
        return fontPath;
    }

    try {
        // Download from Google Fonts
        const fontUrl = 'https://fonts.gstatic.com/s/rubikmonoone/v15/UqyJK8kPP3hjw6ANTdfRk9YSN983TKU.ttf';
        const writer = createWriteStream(fontPath);

        const response = await axios({
            method: 'get',
            url: fontUrl,
            responseType: 'stream'
        });

        await new Promise((resolve, reject) => {
            response.data.pipe(writer);
            writer.on('finish', resolve);
            writer.on('error', reject);
        });

        console.log(`Rubik Mono One font downloaded to: ${fontPath}`);
        return fontPath;
    } catch (error) {
        console.error('Error downloading font:', error);
        return null; // Will cause fallback to system fonts
    }
};

// Helper function to format text with line breaks
const formatTextWithLineBreaks = (text, maxCharsPerLine) => {
    if (!text) return '';

    const words = text.split(' ');
    let lines = [];
    let currentLine = '';

    words.forEach(word => {
        if ((currentLine + word).length > maxCharsPerLine) {
            lines.push(currentLine.trim());
            currentLine = word + ' ';
        } else {
            currentLine += word + ' ';
        }
    });

    if (currentLine.trim().length > 0) {
        lines.push(currentLine.trim());
    }

    return lines.join('\n');
};

// Function to write text to files and create filter string for ffmpeg
const createTextFilesAndFilterGraph = async (textContent, fontConfig, position, videoSpecificTempDir, timestamp) => {
    if (!textContent) return { filterGraph: 'null', textFiles: [] };

    // Split text into lines (either by existing newlines or by adding them)
    const lines = textContent.includes('\n')
        ? textContent.split('\n')
        : formatTextWithLineBreaks(textContent, 15).split('\n');

    // Calculate base vertical position based on position parameter
    let baseY;
    switch (position) {
        case 'top':
            baseY = "h*0.15"; // 15% from the top
            break;
        case 'middle':
            // For middle position, we need to offset based on number of lines
            baseY = `(h-${lines.length}*60)/2`; // 60px per line including spacing
            break;
        case 'bottom':
        default:
            // For bottom position, we offset upward based on number of lines
            baseY = `h*0.85-${lines.length}*60`; // 85% from the top, then offset upward
            break;
    }

    // Create a separate text file and filter for each line
    const textFiles = [];
    const filters = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) continue; // Skip empty lines

        // Create a text file for this line
        const textFilePath = path.join(videoSpecificTempDir, `text-${timestamp}-line${i}.txt`);
        await fsPromises.writeFile(textFilePath, line);
        textFiles.push(textFilePath);

        // Calculate y position for this line
        const yPosition = `${baseY}+${i}*60`;

        // Create filter using textfile option
        // We're using a smaller fontsize (42 instead of 48) to reduce the width
        filters.push(`drawtext=${fontConfig}:fontsize=42:fontcolor=white:x=(w-text_w)/2:y=${yPosition}:borderw=5:bordercolor=black@0.9:shadowcolor=black@0.9:shadowx=3:shadowy=3:textfile=${textFilePath}`);
    }

    // If no valid lines, return null filter
    if (filters.length === 0) return { filterGraph: 'null', textFiles: [] };

    // Join all filters with commas
    return {
        filterGraph: filters.join(','),
        textFiles: textFiles
    };
};

export const processUGCVideo = async (videoId, userId) => {
    // Create paths for temporary and output files
    const timestamp = Date.now();
    const tempDir = path.join(process.cwd(), 'public', 'temp');
    const outputDir = path.join(process.cwd(), 'public', 'rendered-videos');

    // Create a simplified directory structure to avoid path length/special char issues
    // Using a truncated videoId (first 8 chars) to reduce path length
    const shortVideoId = videoId.split('-')[0];
    const videoSpecificTempDir = path.join(tempDir, shortVideoId);
    const videoSpecificOutputDir = path.join(outputDir, shortVideoId);

    const tempInputPath = path.join(videoSpecificTempDir, `source-${timestamp}.mp4`);
    const outputFilename = `ugc-${timestamp}.mp4`;
    const outputPath = path.join(videoSpecificOutputDir, outputFilename);
    let textFiles = []; // Track text files for cleanup

    // Ensure directories exist
    for (const dir of [tempDir, outputDir, videoSpecificTempDir, videoSpecificOutputDir]) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    console.log(`Created temp directory: ${videoSpecificTempDir}`);
    console.log(`Created output directory: ${videoSpecificOutputDir}`);

    try {
        // 1. Get the UGC video data
        const { data: ugcVideo, error: videoError } = await supabase
            .from('ugc_videos')
            .select(`
                *,
                creators(*),
                ugc_templates(*)
            `)
            .eq('id', videoId)
            .single();

        if (videoError) {
            console.error('Error fetching UGC video:', videoError);
            throw new Error('Failed to fetch UGC video data');
        }

        // Update status to processing
        await supabase
            .from('ugc_videos')
            .update({ status: 'processing' })
            .eq('id', videoId);

        // 2. Determine the source video based on whether it's a template or creator
        let sourceVideoUrl;
        if (ugcVideo.template_id) {
            sourceVideoUrl = ugcVideo.ugc_templates.video_url;
        } else if (ugcVideo.creator_id) {
            sourceVideoUrl = ugcVideo.creators.video_url;
        } else {
            throw new Error('No valid source video found');
        }

        // 3. Download the source video to a local file
        console.log(`Downloading source video from: ${sourceVideoUrl}`);
        const writer = createWriteStream(tempInputPath);

        const response = await axios({
            method: 'get',
            url: sourceVideoUrl,
            responseType: 'stream'
        });

        await new Promise((resolve, reject) => {
            response.data.pipe(writer);
            writer.on('finish', resolve);
            writer.on('error', reject);
        });

        console.log(`Source video downloaded to: ${tempInputPath}`);

        // 4. Set up text overlay parameters
        const textContent = ugcVideo.hook_text || '';  // Add null check
        const textPosition = ugcVideo.text_position || 'bottom';  // Add default

        // Keep your original Rubik Mono One font
        let fontPath = null;
        try {
            fontPath = await downloadRubikMonoFont();
        } catch (error) {
            console.error('Error preparing font:', error);
        }

        // Verify files exist before processing
        const inputFileExists = fs.existsSync(tempInputPath);
        console.log(`Input file exists: ${inputFileExists} (${tempInputPath})`);

        // Check if the output directory is writable
        try {
            const testFile = path.join(videoSpecificOutputDir, 'test.txt');
            fs.writeFileSync(testFile, 'test');
            fs.unlinkSync(testFile);
            console.log(`Output directory is writable: ${videoSpecificOutputDir}`);
        } catch (err) {
            console.error(`Output directory is not writable: ${videoSpecificOutputDir}`, err);
            throw new Error(`Output directory is not writable: ${err.message}`);
        }

        // First validate the output path exists and is writable by creating a file
        try {
            fs.writeFileSync(outputPath, '');
            fs.unlinkSync(outputPath);
            console.log(`Output path is valid and writable: ${outputPath}`);
        } catch (err) {
            console.error(`Output path is not valid or writable: ${outputPath}`, err);
            // Try an alternative output path in case of permission issues
            outputPath = path.join(tempDir, outputFilename);
            console.log(`Using alternative output path: ${outputPath}`);
        }

        // 5. Process the video with ffmpeg
        return new Promise((resolve, reject) => {
            // Let's try an alternative approach - save to a simpler path first, then move the file
            const simpleOutputPath = path.join(tempDir, `output-${timestamp}.mp4`);
            console.log(`Using simplified output path for ffmpeg: ${simpleOutputPath}`);

            // Prepare the font configuration
            const fontConfig = fontPath ? `fontfile=${fontPath}` : 'font=Sans-Bold';

            // Create text files and filter configuration
            createTextFilesAndFilterGraph(textContent, fontConfig, textPosition, videoSpecificTempDir, timestamp)
                .then(({ filterGraph, textFiles: files }) => {
                    textFiles = files; // Save text files for cleanup later

                    // Create the ffmpeg command with the text files approach
                    const command = ffmpeg(tempInputPath)
                        .outputOptions([
                            '-vf',
                            filterGraph
                        ])
                        .outputFormat('mp4')
                        .on('start', (commandLine) => {
                            console.log(`Started processing UGC video ${videoId}`);
                            console.log(`Command line: ${commandLine}`);
                        })
                        .on('progress', (progress) => {
                            console.log(`Processing: ${progress.percent}% done`);
                        })
                        .on('stderr', (stderrLine) => {
                            console.log('FFmpeg stderr:', stderrLine);
                        })
                        .on('end', async () => {
                            console.log(`Finished processing UGC video ${videoId}`);

                            // Clean up the temporary files
                            try {
                                await fsPromises.unlink(tempInputPath);

                                // Clean up all text files
                                for (const file of textFiles) {
                                    await fsPromises.unlink(file);
                                }

                                console.log(`Deleted temporary files`);
                            } catch (cleanupError) {
                                console.warn(`Failed to clean up temporary files:`, cleanupError);
                            }

                            // Verify the output file exists
                            if (!fs.existsSync(simpleOutputPath)) {
                                const error = new Error(`Output file was not created: ${simpleOutputPath}`);
                                console.error(error);
                                reject(error);
                                return;
                            }

                            // Move the file to the intended output path
                            try {
                                await fsPromises.copyFile(simpleOutputPath, outputPath);
                                await fsPromises.unlink(simpleOutputPath);
                                console.log(`Successfully moved processed video to: ${outputPath}`);
                            } catch (moveError) {
                                console.error(`Error moving processed video: ${moveError.message}`);
                                // If we can't move it, just use the simple path for upload
                                outputPath = simpleOutputPath;
                            }

                            // Upload the processed video to storage
                            const videoFilePath = `rendered-videos/${userId}/${outputFilename}`;
                            const fileBuffer = fs.readFileSync(outputPath);

                            const { data: uploadData, error: uploadError } = await supabase.storage
                                .from('ugc-videos')
                                .upload(videoFilePath, fileBuffer, {
                                    contentType: 'video/mp4',
                                    upsert: false
                                });

                            if (uploadError) {
                                console.error('Error uploading video:', uploadError);
                                reject(uploadError);
                                return;
                            }

                            // Get the public URL for the uploaded video
                            const { data: publicUrlData } = supabase.storage
                                .from('ugc-videos')
                                .getPublicUrl(videoFilePath);

                            // Update the UGC video record with the output URL and mark as completed
                            const { error: updateError } = await supabase
                                .from('ugc_videos')
                                .update({
                                    status: 'completed',
                                    output_url: publicUrlData.publicUrl,
                                    completed_at: new Date().toISOString()
                                })
                                .eq('id', videoId);

                            if (updateError) {
                                console.error('Error updating UGC video record:', updateError);
                                reject(updateError);
                                return;
                            }

                            // Clean up the output file after upload (optional)
                            try {
                                await fsPromises.unlink(outputPath);
                                console.log(`Deleted output file: ${outputPath}`);
                            } catch (cleanupError) {
                                console.warn(`Failed to clean up output file ${outputPath}:`, cleanupError);
                            }

                            resolve({
                                videoId,
                                status: 'completed',
                                outputUrl: publicUrlData.publicUrl
                            });
                        })
                        .on('error', async (err) => {
                            console.error(`Error processing UGC video ${videoId}:`, err);

                            // Clean up the temporary files on error
                            try {
                                if (fs.existsSync(tempInputPath)) {
                                    await fsPromises.unlink(tempInputPath);
                                }

                                // Clean up all text files
                                for (const file of textFiles) {
                                    if (fs.existsSync(file)) {
                                        await fsPromises.unlink(file);
                                    }
                                }

                                console.log(`Deleted temporary files on error`);
                            } catch (cleanupError) {
                                console.warn(`Failed to clean up temporary files:`, cleanupError);
                            }

                            // Update the UGC video record with error status
                            await supabase
                                .from('ugc_videos')
                                .update({
                                    status: 'failed',
                                    error_message: err.message
                                })
                                .eq('id', videoId);

                            reject(err);
                        });

                    command.save(simpleOutputPath);
                    console.log(`FFmpeg command started with output path: ${simpleOutputPath}`);
                })
                .catch(error => {
                    console.error('Error creating filter graph:', error);
                    reject(error);
                });
        });
    } catch (error) {
        console.error('Video processing error:', error);

        // Clean up the temporary input file if it exists
        if (fs.existsSync(tempInputPath)) {
            try {
                await fsPromises.unlink(tempInputPath);
                console.log(`Deleted temporary input file: ${tempInputPath}`);
            } catch (cleanupError) {
                console.warn(`Failed to clean up temporary file ${tempInputPath}:`, cleanupError);
            }
        }

        // Clean up any text files that were created
        for (const file of textFiles) {
            if (fs.existsSync(file)) {
                try {
                    await fsPromises.unlink(file);
                } catch (cleanupError) {
                    console.warn(`Failed to clean up text file ${file}:`, cleanupError);
                }
            }
        }

        // Update the UGC video record with error status
        await supabase
            .from('ugc_videos')
            .update({
                status: 'failed',
                error_message: error.message
            })
            .eq('id', videoId);

        throw error;
    }
};

export const getVideoStatus = async (videoId) => {
    try {
        const { data, error } = await supabase
            .from('ugc_videos')
            .select('*')
            .eq('id', videoId)
            .single();

        if (error) {
            console.error('Error fetching video status:', error);
            throw new Error('Failed to fetch video status');
        }

        return {
            videoId: data.id,
            status: data.status,
            outputUrl: data.output_url,
            error: data.error_message
        };
    } catch (error) {
        console.error('Error getting video status:', error);
        throw error;
    }
};
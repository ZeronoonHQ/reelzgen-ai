// controllers/videoController.js
import { supabase } from "../config/supabase.js";
import RunwayML from '@runwayml/sdk';
import axios from 'axios';
import AWS from 'aws-sdk';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Initialize Runway SDK with API key from environment
const client = new RunwayML();

// Configure AWS
AWS.config.update({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION || 'us-east-1'
});

const s3 = new AWS.S3();
const BUCKET_NAME = process.env.S3_BUCKET_NAME;

// Helper function to upload video to S3
const uploadVideoToS3 = async (videoUrl, userId, taskId, metadata = {}) => {
    // console.log(`[S3-UPLOAD] Starting upload for userId: ${userId}, taskId: ${taskId || 'N/A'}`);
    // console.log(`[S3-UPLOAD] Video URL: ${videoUrl}`);
    // console.log(`[S3-UPLOAD] Metadata:`, JSON.stringify(metadata, null, 2));

    try {
        // Verify that videoUrl is valid
        if (!videoUrl || typeof videoUrl !== 'string') {
            throw new Error(`Invalid video URL: ${videoUrl}`);
        }

        // Create a temporary local file path
        const tempFilePath = path.join(os.tmpdir(), `${uuidv4()}.mp4`);
        // console.log(`[S3-UPLOAD] Temporary file path: ${tempFilePath}`);

        // Log AWS configuration (don't log credentials!)
        // console.log(`[S3-UPLOAD] AWS Region: ${process.env.AWS_REGION || 'us-east-1'}`);
        // console.log(`[S3-UPLOAD] S3 Bucket: ${BUCKET_NAME}`);

        // Download the video from the original URL
        // console.log(`[S3-UPLOAD] Downloading video from URL...`);
        const response = await axios({
            method: 'GET',
            url: videoUrl,
            responseType: 'stream'
        });

        // console.log(`[S3-UPLOAD] Video download response status: ${response.status}`);
        // console.log(`[S3-UPLOAD] Content type: ${response.headers['content-type']}`);
        // console.log(`[S3-UPLOAD] Content length: ${response.headers['content-length'] || 'unknown'} bytes`);

        // Save the video to the temporary file
        // console.log(`[S3-UPLOAD] Saving video to temporary file...`);
        const writer = fs.createWriteStream(tempFilePath);
        response.data.pipe(writer);

        await new Promise((resolve, reject) => {
            writer.on('finish', () => {
                // console.log(`[S3-UPLOAD] Video successfully saved to temporary file`);
                resolve();
            });
            writer.on('error', (err) => {
                // console.error(`[S3-UPLOAD] Error writing to temporary file:`, err);
                reject(err);
            });
        });

        // Check if the file exists and get its size
        if (fs.existsSync(tempFilePath)) {
            const stats = fs.statSync(tempFilePath);
            // console.log(`[S3-UPLOAD] Temporary file size: ${stats.size} bytes`);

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
        // console.log(`[S3-UPLOAD] Generated S3 key: ${s3Key}`);

        // Read the file from the temporary location
        // console.log(`[S3-UPLOAD] Reading file from temporary location...`);
        const fileContent = fs.readFileSync(tempFilePath);
        // console.log(`[S3-UPLOAD] File content loaded, size: ${fileContent.length} bytes`);

        // Prepare metadata object with proper formatting
        const formattedMetadata = {};
        Object.entries(metadata).forEach(([key, value]) => {
            formattedMetadata[key] = String(value || '');
        });
        formattedMetadata['user-id'] = String(userId);
        formattedMetadata['task-id'] = String(taskId || '');

        // console.log(`[S3-UPLOAD] Formatted metadata:`, JSON.stringify(formattedMetadata, null, 2));

        // Upload to S3
        // console.log(`[S3-UPLOAD] Preparing S3 upload parameters...`);
        const params = {
            Bucket: BUCKET_NAME,
            Key: s3Key,
            Body: fileContent,
            ContentType: 'video/mp4',
            Metadata: formattedMetadata
        };

        // Check if ACL is needed
        if (process.env.S3_USE_ACL === 'true') {
            // console.log(`[S3-UPLOAD] Adding public-read ACL`);
            params.ACL = 'public-read';
        } else {
            // console.log(`[S3-UPLOAD] Skipping ACL setting (not configured)`);
        }

        // console.log(`[S3-UPLOAD] Starting S3 upload...`);
        const uploadResult = await s3.upload(params).promise();
        // console.log(`[S3-UPLOAD] S3 upload completed successfully`);
        // // console.log(`[S3-UPLOAD] Upload result:`, JSON.stringify({
        //     Location: uploadResult.Location,
        //     Bucket: uploadResult.Bucket,
        //     Key: uploadResult.Key,
        //     ETag: uploadResult.ETag
        // }, null, 2));

        // Delete the temporary file
        // console.log(`[S3-UPLOAD] Deleting temporary file...`);
        fs.unlinkSync(tempFilePath);
        // console.log(`[S3-UPLOAD] Temporary file deleted`);

        return uploadResult.Location;
    } catch (error) {
        // console.error(`[S3-UPLOAD] Error uploading to S3:`, error);

        // Log detailed error information
        if (error.response) {
            // console.error(`[S3-UPLOAD] Error response status:`, error.response.status);
            // console.error(`[S3-UPLOAD] Error response data:`, error.response.data);
        }

        if (error.code) {
            // console.error(`[S3-UPLOAD] Error code:`, error.code);
        }

        if (error.config) {
            // console.error(`[S3-UPLOAD] Request URL:`, error.config.url);
            // console.error(`[S3-UPLOAD] Request method:`, error.config.method);
        }

        throw error;
    }
};

export const generateAvatarVideo = [
    async (req, res) => {
        try {
            const {
                userId,
                modelId,
                templateId, // New parameter for template-based generation
                imageUrl,
                prompt,
                negativePrompt,
                duration = 5
            } = req.body;

            // Check that we have either a modelId or templateId
            if ((!modelId && !templateId) || !prompt) {
                return res.status(400).json({ error: 'Missing required parameters. Need either modelId or templateId, and prompt.' });
            }

            let modelImage = imageUrl;
            let actualModelId = modelId;

            // If using a template instead of a user model
            if (templateId) {
                // Get the template model details
                const { data: templateModel, error: templateError } = await supabase
                    .from('model_templates')
                    .select('*')
                    .eq('id', templateId)
                    .single();

                if (templateError || !templateModel) {
                    return res.status(404).json({ error: 'Template model not found' });
                }

                modelImage = templateModel.image_url;
                actualModelId = templateId; // Use template ID as a reference
            }
            // If using user's own model
            else if (modelId) {
                // Verify the user has access to this model
                const { data: aiModel, error: modelError } = await supabase
                    .from('ai_models')
                    .select('*')
                    .eq('id', modelId)
                    .eq('user_id', userId)
                    .single();

                if (modelError || !aiModel) {
                    return res.status(404).json({ error: 'AI model not found or unauthorized' });
                }

                modelImage = imageUrl || aiModel.image_url;
            }

            // Use the SDK to create the image to video task
            const task = await client.imageToVideo.create({
                model: 'gen3a_turbo',
                promptImage: modelImage,
                promptText: prompt,
                seed: Math.floor(Math.random() * 4294967295),
                watermark: false,
                duration: duration,
                ratio: '768:1280'
            });

            const taskId = task.id;

            console.log(taskId);

            // Record the task in our database
            const response = await supabase
                .from('video_tasks')
                .insert({
                    user_id: userId,
                    model_id: templateId ? null : actualModelId,  // Only set if not a template
                    template_id: templateId || null,  // Only set if using a template
                    task_id: taskId,
                    prompt,
                    negative_prompt: negativePrompt || null,
                    status: 'PENDING',
                    duration: duration,
                    is_template: !!templateId
                });

            console.log(response);

            return res.status(200).json({
                message: 'Video generation started',
                taskId
            });
        } catch (error) {
            console.error('Error generating video:', error.response?.data || error.message || error);
            return res.status(500).json({
                error: 'Failed to generate video',
                details: error.response?.data || error.message || error
            });
        }
    }
];

// To support the template functionality, we also need to add an endpoint to fetch available templates
export const getModelTemplates = [
    async (req, res) => {
        try {
            const { category } = req.query;

            let query = supabase.from('model_templates').select('*');

            // Apply category filter if provided
            if (category) {
                query = query.eq('category', category);
            }

            // Always sort by recommended first, then by creation date
            const { data, error } = await query
                .order('recommended', { ascending: false })
                .order('created_at', { ascending: false });

            if (error) {
                throw error;
            }

            return res.status(200).json({
                templates: data
            });
        } catch (error) {
            console.error('Error fetching model templates:', error);
            return res.status(500).json({
                error: 'Failed to fetch model templates',
                details: error.message
            });
        }
    }
];

// Check Video Task Status with enhanced logging
export const checkVideoTask = [
    async (req, res) => {
        try {
            const { taskId, userId } = req.params;
            // console.log(`[CHECK-VIDEO-TASK] Starting task check for taskId: ${taskId}, userId: ${userId}`);

            const { data: task, error: taskError } = await supabase
                .from('video_tasks')
                .select('*')
                .eq('task_id', taskId)
                .eq('user_id', userId)
                .single();

            if (taskError) {
                // console.error(`[CHECK-VIDEO-TASK] DB Error fetching task: ${taskError.message}`, taskError);
                return res.status(404).json({
                    error: 'Task not found or unauthorized',
                    details: taskError.message
                });
            }

            if (!task) {
                // console.error(`[CHECK-VIDEO-TASK] Task not found for taskId: ${taskId}, userId: ${userId}`);
                return res.status(404).json({ error: 'Task not found or unauthorized' });
            }

            // console.log(`[CHECK-VIDEO-TASK] Found task in DB:`, JSON.stringify(task, null, 2));

            // Use the SDK to check task status
            // console.log(`[CHECK-VIDEO-TASK] Retrieving task data from Runway API for taskId: ${taskId}`);
            const taskData = await client.tasks.retrieve(taskId);
            // console.log(`[CHECK-VIDEO-TASK] Runway API response status: ${taskData.status}`);
            // console.log(`[CHECK-VIDEO-TASK] Full Runway response:`, JSON.stringify(taskData, null, 2));

            // Check if task is already completed in our database
            if (task.status === 'SUCCEEDED' && task.s3_video_url) {
                // console.log(`[CHECK-VIDEO-TASK] Task already processed, returning existing data with S3 URL: ${task.s3_video_url}`);
                const responseData = { ...taskData };
                if (responseData.output && typeof responseData.output === 'object') {
                    responseData.output.videoUrl = task.s3_video_url;
                } else {
                    responseData.output = { videoUrl: task.s3_video_url };
                }
                return res.status(200).json(responseData);
            }

            // Update task status in DB
            // console.log(`[CHECK-VIDEO-TASK] Updating task status in DB from ${task.status} to ${taskData.status}`);
            const { error: updateError } = await supabase
                .from('video_tasks')
                .update({ status: taskData.status })
                .eq('task_id', taskId);

            if (updateError) {
                // console.error(`[CHECK-VIDEO-TASK] Error updating task status: ${updateError.message}`);
            }

            // Handle successful completion
            if (taskData.status === 'SUCCEEDED' && taskData.output) {
                // console.log(`[CHECK-VIDEO-TASK] Task succeeded, processing output`);
                let videoUrl;

                // Handle different output formats
                if (Array.isArray(taskData.output) && taskData.output.length > 0) {
                    // If output is an array, use the first URL
                    videoUrl = taskData.output[0];
                    // console.log(`[CHECK-VIDEO-TASK] Output is array, using first element: ${videoUrl}`);
                } else if (typeof taskData.output === 'object' && taskData.output.video) {
                    // If output has a video property
                    videoUrl = taskData.output.video;
                    // console.log(`[CHECK-VIDEO-TASK] Output has video property: ${videoUrl}`);
                } else if (typeof taskData.output === 'object' && taskData.output.videoUrl) {
                    // If output has a videoUrl property
                    videoUrl = taskData.output.videoUrl;
                    // console.log(`[CHECK-VIDEO-TASK] Output has videoUrl property: ${videoUrl}`);
                } else if (typeof taskData.output === 'string') {
                    // If output is directly a string URL
                    videoUrl = taskData.output;
                    // console.log(`[CHECK-VIDEO-TASK] Output is direct string URL: ${videoUrl}`);
                } else {
                    // console.log(`[CHECK-VIDEO-TASK] Output format not recognized:`, JSON.stringify(taskData.output, null, 2));
                }

                // console.log(`[CHECK-VIDEO-TASK] Extracted original video URL: ${videoUrl}`);

                if (videoUrl) {
                    try {
                        // Upload to S3
                        // console.log(`[CHECK-VIDEO-TASK] Uploading video to S3...`);
                        const s3VideoUrl = await uploadVideoToS3(videoUrl, userId, taskId, {
                            'model-id': task.model_id,
                            'prompt': task.prompt,
                            'duration': String(task.duration || 5)
                        });

                        // console.log(`[CHECK-VIDEO-TASK] Video successfully uploaded to S3, URL: ${s3VideoUrl}`);

                        // Update the task with both original and S3 video URLs
                        // console.log(`[CHECK-VIDEO-TASK] Updating task with S3 URL in DB`);
                        const { error: s3UpdateError } = await supabase
                            .from('video_tasks')
                            .update({
                                output: taskData.output,
                                video_url: videoUrl,
                                s3_video_url: s3VideoUrl,
                                status: 'SUCCEEDED' // Ensure status is set
                            })
                            .eq('task_id', taskId);

                        if (s3UpdateError) {
                            // console.error(`[CHECK-VIDEO-TASK] Error updating task with S3 URL: ${s3UpdateError.message}`);
                        } else {
                            // console.log(`[CHECK-VIDEO-TASK] Successfully updated task with S3 URL in DB`);
                        }

                        // Replace the URL in the response
                        if (typeof taskData.output === 'object') {
                            taskData.output.videoUrl = s3VideoUrl;
                        } else {
                            taskData.output = { videoUrl: s3VideoUrl };
                        }

                        // First check for existing task in creators table using task_id in settings
                        // console.log(`[CHECK-VIDEO-TASK] Checking for existing creator record with taskId: ${taskId}`);
                        const { data: existingCreator, error: creatorQueryError } = await supabase
                            .from('creators')
                            .select('id')
                            .eq('user_id', userId)
                            .filter('settings->taskId', 'eq', taskId)
                            .maybeSingle();

                        if (creatorQueryError) {
                            // console.error(`[CHECK-VIDEO-TASK] Error querying creators table: ${creatorQueryError.message}`);
                        }

                        if (existingCreator) {
                            // console.log(`[CHECK-VIDEO-TASK] Creator record already exists with ID: ${existingCreator.id}`);

                            // Update the existing record with the S3 URL
                            const { error: creatorUpdateError } = await supabase
                                .from('creators')
                                .update({ video_url: s3VideoUrl })
                                .eq('id', existingCreator.id);

                            if (creatorUpdateError) {
                                // console.error(`[CHECK-VIDEO-TASK] Error updating creator record: ${creatorUpdateError.message}`);
                            } else {
                                // console.log(`[CHECK-VIDEO-TASK] Successfully updated creator record with S3 URL`);
                            }
                        } else {
                            // Also check by model_id and exact video_url as a fallback
                            // console.log(`[CHECK-VIDEO-TASK] No creator record with taskId, checking by model_id and video_url`);
                            const { data: existingByUrl, error: urlQueryError } = await supabase
                                .from('creators')
                                .select('id')
                                .eq('user_id', userId)
                                .eq('model_id', task.model_id)
                                .eq('video_url', videoUrl)
                                .maybeSingle();

                            if (urlQueryError) {
                                // console.error(`[CHECK-VIDEO-TASK] Error querying creators by URL: ${urlQueryError.message}`);
                            }

                            if (existingByUrl) {
                                // console.log(`[CHECK-VIDEO-TASK] Creator record with same URL exists with ID: ${existingByUrl.id}`);

                                // Update the existing record with the S3 URL
                                const { error: urlUpdateError } = await supabase
                                    .from('creators')
                                    .update({ video_url: s3VideoUrl })
                                    .eq('id', existingByUrl.id);

                                if (urlUpdateError) {
                                    // console.error(`[CHECK-VIDEO-TASK] Error updating creator by URL: ${urlUpdateError.message}`);
                                } else {
                                    // console.log(`[CHECK-VIDEO-TASK] Successfully updated creator record with S3 URL`);
                                }
                            } else {
                                // console.log(`[CHECK-VIDEO-TASK] No existing creator record found, creating new one`);

                                // Create new creator record
                                const { data: creatorData, error: creatorError } = await supabase
                                    .from('creators')
                                    .insert({
                                        user_id: userId,
                                        model_id: task.model_id,
                                        video_url: s3VideoUrl,
                                        prompt: task.prompt,
                                        negative_prompt: task.negative_prompt,
                                        duration: task.duration || 5,
                                        settings: {
                                            taskId: taskId,
                                            model: 'gen3a_turbo'
                                        }
                                    })
                                    .select();

                                if (creatorError) {
                                    // console.error(`[CHECK-VIDEO-TASK] Error inserting creator record: ${creatorError.message}`);
                                } else {
                                    // console.log(`[CHECK-VIDEO-TASK] Successfully inserted creator record: ${JSON.stringify(creatorData)}`);
                                }
                            }
                        }
                    } catch (uploadError) {
                        // console.error(`[CHECK-VIDEO-TASK] Error in S3 upload process:`, uploadError);
                        // Continue with original URL as fallback
                        // console.log(`[CHECK-VIDEO-TASK] Continuing with original URL as fallback: ${videoUrl}`);

                        // Update task without S3 url
                        const { error: fallbackUpdateError } = await supabase
                            .from('video_tasks')
                            .update({
                                output: taskData.output,
                                video_url: videoUrl,
                                status: 'SUCCEEDED'
                            })
                            .eq('task_id', taskId);

                        if (fallbackUpdateError) {
                            // console.error(`[CHECK-VIDEO-TASK] Error updating task with fallback URL: ${fallbackUpdateError.message}`);
                        }
                    }
                } else {
                    // console.error(`[CHECK-VIDEO-TASK] No video URL found in task output`);
                }
            } else if (taskData.status === 'FAILED') {
                // console.error(`[CHECK-VIDEO-TASK] Task failed:`, JSON.stringify(taskData, null, 2));
            }

            return res.status(200).json(taskData);

        } catch (error) {
            // console.error(`[CHECK-VIDEO-TASK] Unexpected error:`, error.response?.data || error.message || error);
            return res.status(500).json({
                error: 'Failed to check task status',
                details: error.response?.data || error.message || error
            });
        }
    }
];

// Upload to S3 endpoint
export const uploadToS3 = [
    async (req, res) => {
        try {
            const { originalVideoUrl, userId, taskId, modelId, metadata } = req.body;

            if (!originalVideoUrl) {
                return res.status(400).json({ message: 'Original video URL is required' });
            }

            if (!userId) {
                return res.status(400).json({ message: 'User ID is required' });
            }

            const s3Url = await uploadVideoToS3(originalVideoUrl, userId, taskId, {
                'model-id': modelId || '',
                'prompt': metadata?.prompt || '',
                'duration': String(metadata?.duration || ''),
                'model-name': metadata?.modelName || ''
            });

            res.status(200).json({
                message: 'Video uploaded successfully',
                s3Url
            });

        } catch (error) {
            // console.error('Error uploading to S3:', error);
            res.status(500).json({
                message: 'Failed to upload video to S3',
                error: error.message
            });
        }
    }
];

// Cancel Video Task
export const cancelVideoTask = [
    async (req, res) => {
        try {
            const { taskId, userId } = req.params;

            const { data: task, error: taskError } = await supabase
                .from('video_tasks')
                .select('*')
                .eq('task_id', taskId)
                .eq('user_id', userId)
                .single();

            if (taskError || !task) {
                return res.status(404).json({ error: 'Task not found or unauthorized' });
            }

            // Use the SDK to delete/cancel the task
            await client.tasks.delete(taskId);

            await supabase
                .from('video_tasks')
                .update({ status: 'CANCELED' })
                .eq('task_id', taskId);

            return res.status(204).send();

        } catch (error) {
            // console.error('Error canceling task:', error.response?.data || error.message || error);

            // Handle 404 errors gracefully
            if (error.response?.status === 404 || error.status === 404) {
                return res.status(204).send();
            }

            return res.status(500).json({
                error: 'Failed to cancel task',
                details: error.response?.data || error.message || error
            });
        }
    }
];
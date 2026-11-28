// These endpoints would be part of your existing API server

import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { pipeline as streamPipeline } from 'stream';
import axios from 'axios';

import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pipeline = promisify(streamPipeline);


import {supabase} from "../config/supabase.js";

// Meta (Instagram) API credentials
const META_APP_ID = process.env.META_APP_ID;
const META_APP_SECRET = process.env.META_APP_SECRET;
const META_REDIRECT_URI = process.env.META_REDIRECT_URI;

// Temporary storage for video files
const TEMP_DIR = path.join(__dirname, '../temp');
if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
}

/**
 * GET /get/instagram
 * Get user's connected Instagram accounts
 */
export async function getInstagram (req, res) {
    try {
        const userId = req.query.user_id;

        if (!userId) {
            return res.status(400).json({ error: 'User ID is required' });
        }

        // Get user's Meta (Instagram) credentials from Supabase
        const { data: credentials, error: credentialsError } = await supabase
            .from('meta_credentials')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        console.log("credentials");
        console.log(credentials);

        if (credentialsError) {
            console.error('Error fetching Meta credentials:', credentialsError);
            return res.status(500).json({ error: 'Failed to fetch Meta credentials' });
        }

        if (!credentials || credentials.length === 0) {
            return res.status(200).json({ accounts: [] });
        }

        // Use the most recent valid token
        const credential = credentials[0];

        console.log("credentialsTwo");
        console.log(credentials);

        if (!credential.access_token) {
            return res.status(200).json({ accounts: [] });
        }

        // Check if token is expired and refresh if needed
        if (credential.expires_at && new Date(credential.expires_at) <= new Date()) {
            try {
                const refreshData = await axios.get(`https://graph.facebook.com/v22.0/oauth/access_token`, {
                    params: {
                        grant_type: 'fb_exchange_token',
                        client_id: META_APP_ID,
                        client_secret: META_APP_SECRET,
                        fb_exchange_token: credential.access_token
                    }
                });

                if (refreshData.data.access_token) {
                    // Update token in database
                    const expiresAt = new Date();
                    expiresAt.setSeconds(expiresAt.getSeconds() + refreshData.data.expires_in);

                    await supabase
                        .from('meta_credentials')
                        .update({
                            access_token: refreshData.data.access_token,
                            expires_at: expiresAt.toISOString()
                        })
                        .eq('id', credential.id);

                    credential.access_token = refreshData.data.access_token;
                }
            } catch (refreshError) {
                console.error('Error refreshing Meta token:', refreshError);
                return res.status(401).json({ error: 'Authentication expired. Please reconnect your Instagram account.' });
            }
        }

        // Get user's Instagram business accounts
        const response = await axios.get(`https://graph.facebook.com/v22.0/me/accounts`, {
            params: {
                access_token: credential.access_token,
                fields: 'instagram_business_account{id,username,profile_picture_url}'
            }
        });

        console.log("response");
        console.log(response);

        if (!response.data || !response.data.data) {
            return res.status(200).json({ accounts: [] });
        }

        console.log("responsedata");
        console.log(response.data);

        // Format Instagram accounts
        const accounts = [];
        for (const page of response.data.data) {
            if (page.instagram_business_account) {
                accounts.push({
                    page_id: page.id,
                    ig_id: page.instagram_business_account.id,
                    username: page.instagram_business_account.username,
                    profile_picture_url: page.instagram_business_account.profile_picture_url,
                    user_id: userId
                });
            }
        }

        console.log("accounts");
        console.log(accounts);

        return res.status(200).json({ accounts });
    } catch (error) {
        console.error('Error fetching Instagram accounts:', error);
        return res.status(500).json({ error: 'Failed to fetch Instagram accounts' });
    }
};

/**
 * GET /get/facebook
 * Get user's Facebook pages
 */
export async function getFacebookPages(req, res) {
    try {
        const userId = req.query.user_id;

        if (!userId) {
            return res.status(400).json({ error: 'User ID is required' });
        }

        // Get user's Meta credentials from Supabase
        const { data: credentials, error: credentialsError } = await supabase
            .from('meta_credentials')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (credentialsError) {
            console.error('Error fetching Meta credentials:', credentialsError);
            return res.status(500).json({ error: 'Failed to fetch Meta credentials' });
        }

        if (!credentials || credentials.length === 0) {
            return res.status(200).json({ pages: [] });
        }

        // Use the most recent valid token
        const credential = credentials[0];

        if (!credential.access_token) {
            return res.status(200).json({ pages: [] });
        }

        // Check if token is expired and refresh if needed
        if (credential.expires_at && new Date(credential.expires_at) <= new Date()) {
            try {
                const refreshData = await axios.get(`https://graph.facebook.com/v22.0/oauth/access_token`, {
                    params: {
                        grant_type: 'fb_exchange_token',
                        client_id: META_APP_ID,
                        client_secret: META_APP_SECRET,
                        fb_exchange_token: credential.access_token
                    }
                });

                if (refreshData.data.access_token) {
                    // Update token in database
                    const expiresAt = new Date();
                    expiresAt.setSeconds(expiresAt.getSeconds() + refreshData.data.expires_in);

                    await supabase
                        .from('meta_credentials')
                        .update({
                            access_token: refreshData.data.access_token,
                            expires_at: expiresAt.toISOString()
                        })
                        .eq('id', credential.id);

                    credential.access_token = refreshData.data.access_token;
                }
            } catch (refreshError) {
                console.error('Error refreshing Meta token:', refreshError);
                return res.status(401).json({ error: 'Authentication expired. Please reconnect your Facebook account.' });
            }
        }

        // Get user's Facebook Pages
        const response = await axios.get(`https://graph.facebook.com/v22.0/me/accounts`, {
            params: {
                access_token: credential.access_token,
                fields: 'name,picture,access_token,supports_instagram_shopping_review'
            }
        });

        if (!response.data || !response.data.data) {
            return res.status(200).json({ pages: [] });
        }

        // Format Pages
        const pages = response.data.data.map(page => ({
            id: page.id,
            name: page.name,
            picture: page.picture?.data?.url || 'https://images.unsplash.com/photo-1439405326854-014607f694d7?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
            access_token: page.access_token,
        }));

        return res.status(200).json({ pages });
    } catch (error) {
        console.error('Error fetching Facebook Pages:', error.response?.data || error);
        return res.status(500).json({ error: 'Failed to fetch Facebook Pages' });
    }
}

/**
 * POST /api/publish/facebook
 * Publish a video to Facebook Reels
 */
export async function publishFacebook(req, res) {
    try {
        const { video_id, page_id, caption, user_id } = req.body;
        if (!video_id || !page_id || !user_id) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }

        // Get video from Supabase storage
        const { data: video, error: videoError } = await supabase
            .from('ugc_videos')
            .select('*')
            .eq('id', video_id)
            .eq('user_id', user_id)
            .single();

        if (videoError || !video) {
            return res.status(404).json({ error: 'Video not found' });
        }

        if (!video.output_url) {
            return res.status(400).json({ error: 'Video URL not found' });
        }

        // Get Meta credentials
        const { data: credentials, error: credentialsError } = await supabase
            .from('meta_credentials')
            .select('*')
            .eq('user_id', user_id)
            .order('created_at', { ascending: false });

        if (credentialsError || !credentials.length) {
            return res.status(401).json({ error: 'Facebook account not connected' });
        }

        const credential = credentials[0];
        if (!credential.access_token) {
            return res.status(401).json({ error: 'Facebook authentication required' });
        }

        // Get page access token
        const response = await axios.get(`https://graph.facebook.com/v22.0/me/accounts`, {
            params: {
                access_token: credential.access_token,
                fields: 'id,access_token'
            }
        });

        const pageData = response.data.data.find(page => page.id === page_id);
        if (!pageData || !pageData.access_token) {
            return res.status(404).json({ error: 'Facebook page not found or token missing' });
        }

        const pageAccessToken = pageData.access_token;

        // Step 1: Initialize upload session
        const initResponse = await axios.post(
            `https://graph.facebook.com/v22.0/${page_id}/video_reels`,
            {
                upload_phase: "start",
                access_token: pageAccessToken
            }
        );

        console.log("Init Response:", initResponse.data);

        if (!initResponse.data || !initResponse.data.video_id || !initResponse.data.upload_url) {
            throw new Error('Failed to start Facebook Reels upload session');
        }

        const videoId = initResponse.data.video_id;
        const uploadUrl = initResponse.data.upload_url;

        // Step 2: Upload Video File
        // First, fetch the video content from the URL
        const videoResponse = await axios.get(video.output_url, { responseType: 'arraybuffer' });
        const videoBuffer = videoResponse.data;
        const fileSize = videoBuffer.byteLength;

        // Upload the video data to the upload_url from initialization
        const uploadResponse = await axios.post(
            uploadUrl,
            videoBuffer,
            {
                headers: {
                    'Authorization': `OAuth ${pageAccessToken}`,
                    'offset': '0',
                    'file_size': fileSize,
                    'Content-Type': 'application/octet-stream'
                }
            }
        );

        console.log("Upload Response:", uploadResponse.data);

        if (!uploadResponse.data || !uploadResponse.data.success) {
            throw new Error('Failed to upload video to Facebook');
        }

        // Optional: Check upload status
        const statusResponse = await axios.get(
            `https://graph.facebook.com/v22.0/${videoId}`,
            {
                params: {
                    fields: 'status',
                    access_token: pageAccessToken
                }
            }
        );

        console.log("Status Response:", statusResponse.data);

        // Step 3: Finish Upload & Publish
        const finishResponse = await axios.post(
            `https://graph.facebook.com/v22.0/${page_id}/video_reels`,
            {
                upload_phase: "finish",
                video_id: videoId,
                video_state: "PUBLISHED",
                description: caption || '',
                access_token: pageAccessToken
            }
        );

        console.log("Finish Response:", finishResponse.data);

        if (!finishResponse.data || !finishResponse.data.success) {
            throw new Error('Failed to publish Facebook Reels');
        }

        // Save post reference in database
        await supabase.from('social_posts').insert({
            user_id: user_id,
            video_id: video_id,
            platform: 'facebook',
            platform_id: page_id,
            post_id: videoId,
            caption: caption,
            status: 'published',
            created_at: new Date().toISOString()
        });

        return res.status(200).json({
            success: true,
            message: 'Video published to Facebook Reels',
            post_id: videoId
        });
    } catch (error) {
        console.error('Error publishing to Facebook:', error.response?.data || error.message);
        return res.status(500).json({
            error: 'Failed to publish to Facebook Reels',
            details: error.response?.data?.error?.message || error.message
        });
    }
}


/**
 * Update the META permissions to include facebook_reels_publishing
 * When using this endpoint, update the scope to include facebook_reels_publishing
 */
export function facebookConnect(req, res) {
    const userId = req.query.user_id;

    if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
    }

    // Store user ID in session for callback
    const state = userId;

    // Redirect to Meta OAuth page with added facebook_reels_publishing permission
    const authUrl = `https://www.facebook.com/v22.0/dialog/oauth?client_id=${META_APP_ID}&redirect_uri=${encodeURIComponent(META_REDIRECT_URI)}&scope=instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement,public_profile,facebook_reels_publishing&state=${state}`;

    res.redirect(authUrl);
}

/**
 * POST /api/publish/instagram
 * Publish a video to Instagram Reels
 */
export async function publishInstagram(req, res) {
    try {
        const { video_id, ig_account_id, caption, user_id } = req.body;
        if (!video_id || !ig_account_id || !user_id) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }

        // Get video from Supabase storage
        const { data: video, error: videoError } = await supabase
            .from('ugc_videos')
            .select('*')
            .eq('id', video_id)
            .eq('user_id', user_id)
            .single();

        if (videoError || !video) {
            console.error('Error fetching video:', videoError);
            return res.status(404).json({ error: 'Video not found' });
        }

        // Get URL from the videos table
        if (!video.output_url) {
            return res.status(400).json({ error: 'Video URL not found' });
        }

        // Get Meta credentials for the user
        const { data: credentials, error: credentialsError } = await supabase
            .from('meta_credentials')
            .select('*')
            .eq('user_id', user_id)
            .order('created_at', { ascending: false });

        if (credentialsError || !credentials || credentials.length === 0) {
            console.error('Error fetching Meta credentials:', credentialsError);
            return res.status(401).json({ error: 'Instagram account not connected' });
        }

        const credential = credentials[0];

        // Check if token is valid
        if (!credential.access_token) {
            return res.status(401).json({ error: 'Instagram authentication required' });
        }

        // Use the video URL directly from the videos table
        const videoUrl = video.output_url;

        // 1. Create container WITH output_url parameter
        const containerResponse = await axios.post(
            `https://graph.facebook.com/v22.0/${ig_account_id}/media`,
            {
                media_type: 'REELS',
                video_url: videoUrl, // Use the URL directly from the database
                caption: caption || '',
                access_token: credential.access_token
            }
        );

        if (!containerResponse.data || !containerResponse.data.id) {
            throw new Error('Failed to create Instagram container');
        }

        const containerId = containerResponse.data.id;

        // 3. Check the upload status before publishing
        let uploadStatus = 'IN_PROGRESS';
        let retries = 0;
        const maxRetries = 20; // Increased retries for longer videos

        while (uploadStatus !== 'FINISHED' && retries < maxRetries) {
            const statusResponse = await axios.get(
                `https://graph.facebook.com/v22.0/${containerId}`,
                {
                    params: {
                        fields: 'status_code',
                        access_token: credential.access_token
                    }
                }
            );

            if (statusResponse.data && statusResponse.data.status_code) {
                uploadStatus = statusResponse.data.status_code;
                console.log(`Upload status: ${uploadStatus}, attempt: ${retries + 1}`);

                if (uploadStatus === 'ERROR') {
                    // Get more detailed error information
                    const errorDetailsResponse = await axios.get(
                        `https://graph.facebook.com/v22.0/${containerId}`,
                        {
                            params: {
                                fields: 'status_code,error_message',
                                access_token: credential.access_token
                            }
                        }
                    );

                    throw new Error(`Video upload failed on Instagram: ${errorDetailsResponse.data?.error_message || 'Unknown error'}`);
                }

                if (uploadStatus === 'FINISHED') {
                    break;
                }
            }

            // Wait before checking again (increased to 3 seconds)
            await new Promise(resolve => setTimeout(resolve, 3000));
            retries++;
        }

        if (uploadStatus !== 'FINISHED') {
            throw new Error('Video upload timed out or failed');
        }

        // 4. Publish the container (Reels)
        const publishResponse = await axios.post(
            `https://graph.facebook.com/v22.0/${ig_account_id}/media_publish`,
            {
                creation_id: containerId,
                access_token: credential.access_token
            }
        );

        // Store the publish reference in database
        await supabase.from('social_posts').insert({
            user_id: user_id,
            video_id: video_id,
            platform: 'instagram',
            platform_id: ig_account_id,
            post_id: publishResponse.data.id,
            caption: caption,
            status: 'published',
            created_at: new Date().toISOString()
        });

        return res.status(200).json({
            success: true,
            message: 'Video published to Instagram Reels',
            post_id: publishResponse.data.id
        });
    } catch (error) {
        console.error('Error publishing to Instagram:', error.response?.data || error.message);
        return res.status(500).json({
            error: 'Failed to publish to Instagram Reels',
            details: error.response?.data?.error?.message || error.message
        });
    }
}

/**
 * GET /api/auth/instagram/connect
 * Initiate Meta (Facebook/Instagram) OAuth flow
 */
export function instagramConnect (req, res)  {
    const userId = req.query.user_id;

    if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
    }

    // Store user ID in session for callback
    // req.session.instagram_auth_user_id = userId;
    const state = userId;

    // Redirect to Meta OAuth page
    const authUrl = `https://www.facebook.com/v22.0/dialog/oauth?client_id=${META_APP_ID}&redirect_uri=${encodeURIComponent(META_REDIRECT_URI)}&scope=instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement,pages_manage_posts,public_profile&state=${state}`;

    // const authUrl = `https://www.facebook.com/v22.0/dialog/oauth?client_id=${META_APP_ID}&redirect_uri=${encodeURIComponent(META_REDIRECT_URI)}&scope=instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement,public_profile&state=${userId}`;

    res.redirect(authUrl);
};

/**
 * GET /api/auth/instagram/callback
 * Handle Meta (Facebook/Instagram) OAuth callback
 */
export async function instagramCallback (req, res)  {
    try {
        const { code, state } = req.query;

        if (!code) {
            return res.redirect(`${process.env.FRONTEND_URL}/accounts?error=Instagram+authentication+failed`);
        }

        // Get user ID from state parameter
        const userId = state;

        if (!userId) {
            return res.redirect(`${process.env.FRONTEND_URL}/accounts?error=Instagram+authentication+failed?error=Invalid+authentication+state`);
        }

        // Exchange code for access token
        const tokenResponse = await axios.get(`https://graph.facebook.com/v22.0/oauth/access_token`, {
            params: {
                client_id: META_APP_ID,
                client_secret: META_APP_SECRET,
                redirect_uri: META_REDIRECT_URI,
                code: code
            }
        });

        if (!tokenResponse.data || !tokenResponse.data.access_token) {
            return res.redirect(`${process.env.FRONTEND_URL}/accounts?error=Instagram+authentication+failed?error=Failed+to+get+Instagram+access+token`);
        }

        const accessToken = tokenResponse.data.access_token;
        const expiresIn = tokenResponse.data.expires_in || 5184000; // Default: 60 days

        // Get long-lived access token
        const longLivedTokenResponse = await axios.get(`https://graph.facebook.com/v22.0/oauth/access_token`, {
            params: {
                grant_type: 'fb_exchange_token',
                client_id: META_APP_ID,
                client_secret: META_APP_SECRET,
                fb_exchange_token: accessToken
            }
        });

        if (!longLivedTokenResponse.data || !longLivedTokenResponse.data.access_token) {
            return res.redirect(`${process.env.FRONTEND_URL}/accounts?error=Instagram+authentication+failed?error=Failed+to+get+long-lived+token`);
        }

        const longLivedToken = longLivedTokenResponse.data.access_token;
        const longLivedExpiresIn = longLivedTokenResponse.data.expires_in || 5184000; // Default: 60 days

        // Calculate expiration date
        const expiresAt = new Date();
        expiresAt.setSeconds(expiresAt.getSeconds() + longLivedExpiresIn);

        // Get user info
        const userResponse = await axios.get(`https://graph.facebook.com/v22.0/me`, {
            params: {
                access_token: longLivedToken,
                fields: 'id,name'
            }
        });

        if (!userResponse.data || !userResponse.data.id) {
            return res.redirect(`${process.env.FRONTEND_URL}/accounts?error=Instagram+authentication+failed?error=Failed+to+get+user+info`);
        }

        const facebookId = userResponse.data.id;
        const name = userResponse.data.name || '';

        // Store credentials in Supabase
        const { error: insertError } = await supabase
            .from('meta_credentials')
            .insert({
                user_id: userId,
                facebook_id: facebookId,
                display_name: name,
                access_token: longLivedToken,
                token_type: 'bearer',
                expires_at: expiresAt.toISOString(),
                scope: 'instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement,public_profile',
                created_at: new Date().toISOString()
            });

        if (insertError) {
            console.error('Error storing Meta credentials:', insertError);
            return res.redirect(`${process.env.FRONTEND_URL}/accounts?error=Instagram+authentication+failed?error=Failed+to+store+credentials`);
        }

        // Success redirect
        return res.redirect(`${process.env.FRONTEND_URL}/accounts?good=Instagram+account+connected+successfully`);
    } catch (error) {
        console.error('Error in Instagram auth callback:', error);
        return res.redirect(`${process.env.FRONTEND_URL}/accounts?error=Instagram+authentication+failed`);
    }
};

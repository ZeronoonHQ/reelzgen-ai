import {supabase} from "../config/supabase.js";
import crypto from 'crypto';
import axios from 'axios';

const TIKTOK_CLIENT_ID = process.env.TIKTOK_CLIENT_ID;
const TIKTOK_CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET;
const REDIRECT_URI = process.env.TIKTOK_REDIRECT_URI; // e.g. https://<your-api>/auth/tiktok/callback
const FRONTEND_URL = process.env.FRONTEND_URL; // e.g. https://<your-frontend>

// Store CSRF tokens with their expiration time and user info
const csrfTokenStore = new Map();

export const tikTokAuth = async (req, res) => {
    // Get user ID from query parameter instead of trying to extract from token
    const userId = req.query.userId;

    if (!userId) {
        return res.status(401).json({ error: "Authentication required to connect TikTok account" });
    }

    // Generate a unique CSRF token
    const csrfState = crypto.randomBytes(16).toString('hex');

    // Store the token with expiration and user ID
    const expiration = Date.now() + (15 * 60 * 1000); // 15 minutes
    csrfTokenStore.set(csrfState, { expiration, userId });

    // Clean up expired tokens (keep this part)
    for (const [token, data] of csrfTokenStore.entries()) {
        if (data.expiration < Date.now()) {
            csrfTokenStore.delete(token);
        }
    }

    // Create the auth URL
    const authUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${TIKTOK_CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_type=code&scope=user.info.basic,video.publish,video.upload&state=${csrfState}`;

    console.log("🔗 Redirecting to TikTok:", authUrl);
    console.log("👤 User ID:", userId);

    res.redirect(authUrl);
};

export const getTikTokCreatorInfo = async (req, res) => {
    try {

        console.log("Ikuzo")

        const { user_id, account_id } = req.query;

        console.log(req.query)

        console.log(user_id, account_id)

        if (!user_id || !account_id) {
            return res.status(400).json({ error: "Missing user_id or account_id" });
        }

        // Fetch the TikTok account details (including the access token)
        const { data: tikTokAccount, error: accountError } = await supabase
            .from('user_social_accounts')
            .select('*')
            .eq('open_id', account_id)
            .eq('user_id', user_id)
            .eq('platform', "TikTok")
            .single();

        console.log(tikTokAccount)

        if (accountError || !tikTokAccount) {
            console.error('Error fetching TikTok account:', accountError);
            return res.status(404).json({ message: 'TikTok account not found or access denied' });
        }

        const accessToken = tikTokAccount.access_token;

        // Get creator info from TikTok API
        const creatorInfoResponse = await fetch('https://open.tiktokapis.com/v2/post/publish/creator_info/query/', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json; charset=UTF-8'
            }
        });

        if (!creatorInfoResponse.ok) {
            const errorData = await creatorInfoResponse.json();
            console.error('Error fetching creator info:', errorData);
            return res.status(creatorInfoResponse.status).json({
                message: 'Failed to fetch TikTok creator info',
                details: errorData
            });
        }

        const creatorInfoData = await creatorInfoResponse.json();

        // Return formatted creator info
        return res.status(200).json({
            nickname: creatorInfoData.data.nickname,
            can_post: creatorInfoData.data.can_post,
            max_video_post_duration_sec: creatorInfoData.data.max_video_post_duration_sec,
            privacy_level_options: creatorInfoData.data.privacy_level_options,
            interactions_disabled: (creatorInfoData.data.creator_account_setting || {}).disabled_feature_options || []
        });
    } catch (error) {
        console.error('Error fetching TikTok creator info:', error);
        return res.status(500).json({ error: "Failed to retrieve creator info", details: error.message });
    }
};

// Add a new endpoint to check publish status
export const checkTikTokPublishStatus = async (req, res) => {
    try {
        const { post_id, user_id } = req.query;

        if (!post_id || !user_id) {
            return res.status(400).json({ error: "Missing post_id or user_id" });
        }

        // Get the publication record
        const { data: publication, error: pubError } = await supabase
            .from('video_publications')
            .select('platform_account_id')
            .eq('platform_post_id', post_id)
            .eq('user_id', user_id)
            .eq('platform', 'TikTok')
            .single();

        if (pubError || !publication) {
            return res.status(404).json({ error: "Publication not found" });
        }

        // Get the TikTok account
        const { data: tikTokAccount, error: accountError } = await supabase
            .from('user_social_accounts')
            .select('access_token')
            .eq('open_id', publication.platform_account_id)
            .eq('user_id', user_id)
            .eq('platform', "TikTok")
            .single();

        if (accountError || !tikTokAccount) {
            return res.status(404).json({ error: "TikTok account not found" });
        }

        // Check status with TikTok API
        const statusResponse = await fetch('https://open.tiktokapis.com/v2/post/publish/status/fetch/', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${tikTokAccount.access_token}`,
                'Content-Type': 'application/json; charset=UTF-8'
            },
            body: JSON.stringify({
                publish_id: post_id
            })
        });

        if (!statusResponse.ok) {
            const errorData = await statusResponse.json();
            return res.status(statusResponse.status).json({
                error: 'Failed to check TikTok publish status',
                details: errorData
            });
        }

        const publishStatus = await statusResponse.json();

        // Return the formatted status
        return res.status(200).json({
            status: publishStatus.data.status === 'PUBLISH_COMPLETE' ? 'SUCCESS' :
                publishStatus.data.status === 'PUBLISH_FAILED' ? 'FAILED' : 'PROCESSING',
            error_message: publishStatus.data.fail_reason || null,
            post_url: publishStatus.data.post_url || null
        });
    } catch (error) {
        console.error('Error checking TikTok publish status:', error);
        return res.status(500).json({ error: "Failed to check publish status", details: error.message });
    }
};

export const tikTokAuthCallback = async (req, res) => {
    console.log("🔍 Full Request Details:", {
        query: req.query,
        cookies: req.cookies,
        headers: req.headers
    });

    const { code, state } = req.query;
    console.log("Extracted Code:", code);
    console.log("Extracted State:", state);

    // Get CSRF state from cookie and token store
    const cookieCsrfState = req.cookies?.csrfState;

    // Check if state exists in token store
    const tokenData = csrfTokenStore.get(state);
    const isValidTokenInStore = tokenData && tokenData.expiration > Date.now();

    console.log("Cookie CSRF State:", cookieCsrfState);
    console.log("Valid in token store:", isValidTokenInStore);

    if (!code) {
        return res.status(400).json({ error: "Authorization code missing" });
    }

    // Check if state is valid in either the cookie or the token store
    if ((!cookieCsrfState || state !== cookieCsrfState) && !isValidTokenInStore) {
        return res.status(403).json({
            error: "Invalid CSRF state",
            details: "State validation failed. Please try connecting your account again."
        });
    }

    // Get the user ID from token store
    let userId = null;
    if (tokenData && tokenData.userId) {
        userId = tokenData.userId;
        console.log("👤 Retrieved User ID from token store:", userId);
    }

    // Clean up the used token
    if (csrfTokenStore.has(state)) {
        csrfTokenStore.delete(state);
    }

    // If we don't have a userId from the token store, we need to handle this case
    if (!userId) {
        console.log("⚠️ No user ID found in token store!");
        // Redirect to frontend with error
        return res.redirect(`${FRONTEND_URL}/accounts?error=no_user`);
    }

    try {
        // 🔹 Step 1: Exchange Authorization Code for Access Token
        const tokenResponse = await axios.post(
            "https://open.tiktokapis.com/v2/oauth/token/",
            new URLSearchParams({
                client_key: TIKTOK_CLIENT_ID,
                client_secret: TIKTOK_CLIENT_SECRET,
                code, // No need to decode if TikTok returns it properly encoded
                grant_type: "authorization_code",
                redirect_uri: REDIRECT_URI
            }),
            { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        );

        console.log("✅ TikTok Token Response:", tokenResponse.data);
        const { access_token, open_id } = tokenResponse.data;  // Extract open_id

        if (!open_id || !access_token) {
            return res.status(500).json({ error: "Failed to retrieve TikTok user info" });
        }

        // 🔹 Step 2: Store in Supabase (If user already exists, update their access token)
        const { data, error } = await supabase
            .from("user_social_accounts")
            .upsert(
                {
                    user_id: userId,
                    platform: "TikTok", // Make sure this matches the case used in your React component
                    access_token: access_token,
                    open_id: open_id  // Store open_id
                },
                { onConflict: ["user_id", "platform"] } // Prevent duplicate records
            );

        if (error) {
            console.error("❌ Supabase Error:", error);
            throw error;
        }

        console.log("✅ TikTok Account Linked:", data);

        // Redirect to success page
        return res.redirect(`${FRONTEND_URL}/accounts?success=true`);
    } catch (error) {
        console.error("❌ OAuth Error:", error.response?.data || error.message);

        // Redirect to error page
        return res.redirect(`${FRONTEND_URL}/accounts?error=auth_failed`);
    }
};

export const uploadTikTokVideo = async (req, res) => {
    try {
        const { videoUrl, open_id } = req.body;

        // Fetch access token from `user_social_accounts`
        const { data, error } = await supabase
            .from("user_social_accounts")
            .select("access_token")
            .eq("open_id", open_id)
            .eq("platform", "TikTok") // Match case with your React component
            .single();

        if (error || !data) throw new Error("TikTok account not found");

        const access_token = data.access_token;

        // Upload video to TikTok
        const uploadResponse = await axios.post(
            "https://tiktokapis.com/v2/video/upload/",
            { videoUrl },
            { headers: { Authorization: `Bearer ${access_token}` } }
        );

        console.log("✅ TikTok Upload Response:", uploadResponse.data);
        res.json({ success: true, message: "Video uploaded!" });
    } catch (error) {
        console.error("❌ TikTok Upload Error:", error.response?.data || error.message);
        res.status(500).json({ error: "Upload failed", details: error.message });
    }
};

export const getUserTikTokAccounts = async (req, res) => {
    const userId = req.query.user_id; // Get user ID from query params

    if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
    }

    const { data, error } = await supabase
        .from("user_social_accounts")
        .select("open_id, access_token")
        .eq("user_id", userId)
        .eq("platform", "TikTok");

    if (error) return res.status(500).json({ error });

    res.json({ accounts: data });
};


export async function publishtok(req, res) {
    // Only allow POST requests
    if (req.method !== 'POST') {
        return res.status(405).json({ message: 'Method not allowed' });
    }

    try {
        // Check if user_id was provided in the request body
        const {
            user_id,
            video_id,
            account_id,
            caption,
            // New parameters
            privacy_level = "SELF_ONLY",
            disable_comment = false,
            disable_duet = false,
            disable_stitch = false,
            commercial_content = false,
            commercial_content_type = null
        } = req.body;

        if (!user_id) {
            return res.status(401).json({message: 'Unauthorized - No authentication provided'});
        }

        // Validate the user
        const {data: dbUser, error: dbUserError} = await supabase
            .from('users')
            .select('id, email')
            .eq('id', user_id)
            .single();

        if (dbUserError || !dbUser) {
            console.error('Error fetching user from database:', dbUserError);
            return res.status(401).json({message: 'Unauthorized - Invalid user ID'});
        }

        if (!video_id || !account_id) {
            return res.status(400).json({ message: 'Missing required parameters' });
        }

        // Fetch the video details from your database
        const { data: video, error: videoError } = await supabase
            .from('ugc_videos')
            .select('*')
            .eq('id', video_id)
            .eq('user_id', user_id)
            .single();

        if (videoError || !video) {
            console.error('Error fetching video:', videoError);
            return res.status(404).json({ message: 'Video not found or access denied' });
        }

        // Fetch the TikTok account details (including the access token)
        const { data: tikTokAccounts, error: accountsError } = await supabase
            .from('user_social_accounts')
            .select('*')
            .eq('open_id', account_id)
            .eq('user_id', user_id)
            .eq('platform', "TikTok")
            .single();

        if (accountsError || !tikTokAccounts) {
            console.error('Error fetching TikTok account:', accountsError);
            return res.status(404).json({ message: 'TikTok account not found or access denied' });
        }

        const accessToken = tikTokAccounts.access_token;

        // Step 1: Get creator info (required before publishing)
        const creatorInfoResponse = await fetch('https://open.tiktokapis.com/v2/post/publish/creator_info/query/', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json; charset=UTF-8'
            }
        });

        if (!creatorInfoResponse.ok) {
            const errorData = await creatorInfoResponse.json();
            console.error('Error fetching creator info:', errorData);
            return res.status(creatorInfoResponse.status).json({
                message: 'Failed to fetch TikTok creator info',
                details: errorData
            });
        }

        const creatorInfo = await creatorInfoResponse.json();

        // Check if the creator can post
        if (creatorInfo.data.can_post === false) {
            return res.status(403).json({
                message: 'This TikTok account cannot post at this moment.',
                details: 'The creator cannot post right now. Please try again later.'
            });
        }

        // Check if video duration is allowed
        if (video.duration > creatorInfo.data.max_video_post_duration_sec) {
            return res.status(400).json({
                message: 'Video duration exceeds the maximum allowed by TikTok',
                details: `Maximum allowed duration is ${creatorInfo.data.max_video_post_duration_sec} seconds`
            });
        }

        // Build post_info object with all required parameters
        const postInfo = {
            title: caption || video.title || "Check out my new video!",
            privacy_level: privacy_level,
            disable_duet: disable_duet,
            disable_comment: disable_comment,
            disable_stitch: disable_stitch
        };

        // Add commercial content parameters if enabled
        if (commercial_content && commercial_content_type) {
            postInfo.commercial_content_info = {
                is_commercial_content: true,
                commercial_content_type: commercial_content_type
            };
        }

        // Step 2: Initialize video upload
        const initResponse = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json; charset=UTF-8'
            },
            body: JSON.stringify({
                post_info: postInfo,
                source_info: {
                    source: "PULL_FROM_URL",
                    video_url: video.output_url,
                }
            })
        });

        if (!initResponse.ok) {
            const errorData = await initResponse.json();
            console.error('Error initializing video upload:', errorData);
            return res.status(initResponse.status).json({
                message: 'Failed to initialize TikTok video upload',
                details: errorData
            });
        }

        const initData = await initResponse.json();
        const publishId = initData.data.publish_id;



        // Record the publish request in your database
        const { data: publication, error: pubError } = await supabase.from('video_publications').insert({
            video_id: video.id,
            platform: 'TikTok',
            platform_account_id: account_id,
            published_at: new Date().toISOString(),
            platform_post_id: publishId,
            platform_post_url: null,
            status: 'PROCESSING',
            user_id: user_id
        }).select().single();

        console.log(publication)

        if (pubError) {
            console.error('Error recording publication:', pubError);
        }

        // Return immediately with the publish_id for the client to poll
        return res.status(200).json({
            message: 'Video upload initiated successfully',
            post_id: publishId,
            status: 'PROCESSING'
        });

    } catch (error) {
        console.error('Unexpected error in TikTok publish handler:', error);
        return res.status(500).json({ message: 'An unexpected error occurred', details: error.message });
    }
}
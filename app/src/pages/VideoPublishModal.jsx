import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import {
    Box,
    Modal,
    ModalDialog,
    ModalClose,
    Typography,
    Button,
    Divider,
    CircularProgress,
    FormControl,
    FormLabel,
    Select,
    Option,
    Checkbox,
    FormHelperText,
    Switch,
    Alert,
    Tooltip,
    Sheet
} from '@mui/joy';
import {
    Loader,
    X,
    Check,
    AlertCircle,
    Info,
    HelpCircle
} from 'lucide-react';

import supabase from '../../utils/supabase.ts';

import {
    FaLinkedin,
    FaTwitter as BrandTwitter,
    FaTiktok as BrandTiktok,
    FaGithub,
    FaYoutube as BrandYoutube,
    FaInstagram as BrandInstagram,
    FaFacebook as BrandFacebook
} from 'react-icons/fa';
import { API_URL } from '@/config';

const VideoPublishModal = ({
                               open,
                               onClose,
                               selectedVideos = [],
                               userToken
                           }) => {
    // States
    const [tiktokAccounts, setTiktokAccounts] = useState([]);
    const [instagramAccounts, setInstagramAccounts] = useState([]);
    const [facebookPages, setFacebookPages] = useState([]);
    const [selectedPlatform, setSelectedPlatform] = useState('tiktok'); // 'tiktok', 'instagram', or 'facebook'
    const [selectedAccount, setSelectedAccount] = useState(null);
    const [loading, setLoading] = useState(false);
    const [fetchingAccounts, setFetchingAccounts] = useState(false);
    const [error, setError] = useState(null);
    const [creatorInfo, setCreatorInfo] = useState(null);
    const [pollInterval, setPollInterval] = useState(null);

    // TikTok specific states
    const [privacyStatus, setPrivacyStatus] = useState('');
    const [allowComment, setAllowComment] = useState(false);
    const [allowDuet, setAllowDuet] = useState(false);
    const [allowStitch, setAllowStitch] = useState(false);
    const [isCommercialContent, setIsCommercialContent] = useState(false);
    const [commercialTypes, setCommercialTypes] = useState({
        yourBrand: false,
        brandedContent: false
    });
    const [agreedToTerms, setAgreedToTerms] = useState(false);

    const [publishStatus, setPublishStatus] = useState({
        status: 'idle', // idle, publishing, processing, success, error
        message: '',
        postId: null
    });

    // Clear poll interval on unmount
    useEffect(() => {
        return () => {
            if (pollInterval) clearInterval(pollInterval);
        };
    }, [pollInterval]);

    // Fetch connected accounts when modal opens
    useEffect(() => {
        if (open) {
            if (selectedPlatform === 'tiktok') {
                fetchTikTokAccounts();
            } else if (selectedPlatform === 'instagram') {
                fetchInstagramAccounts();
            } else if (selectedPlatform === 'facebook') {
                fetchFacebookPages();
            }
        } else {
            // Clear states when modal closes
            resetPublishForm();
        }
    }, [open, selectedPlatform]);

    // When platform changes, reset selected account
    useEffect(() => {
        setSelectedAccount(null);
        setError(null);
        setCreatorInfo(null);

        if (selectedPlatform === 'tiktok' && tiktokAccounts.length > 0) {
            setSelectedAccount(tiktokAccounts[0].open_id);
            fetchTikTokCreatorInfo(tiktokAccounts[0].open_id);
        } else if (selectedPlatform === 'instagram' && instagramAccounts.length > 0) {
            setSelectedAccount(instagramAccounts[0].ig_id);
        } else if (selectedPlatform === 'facebook' && facebookPages.length > 0) {
            setSelectedAccount(facebookPages[0].id);
        }
    }, [selectedPlatform, tiktokAccounts, instagramAccounts, facebookPages]);

    // When selected account changes and platform is TikTok, fetch creator info
    useEffect(() => {
        if (selectedPlatform === 'tiktok' && selectedAccount) {
            fetchTikTokCreatorInfo(selectedAccount);
        }
    }, [selectedAccount]);

    // Check if commercial content privacy selection is valid
    useEffect(() => {
        if (isCommercialContent && commercialTypes.brandedContent && privacyStatus === 'private') {
            // Reset privacy status since branded content can't be private
            setPrivacyStatus('');
        }
    }, [isCommercialContent, commercialTypes, privacyStatus]);

    const resetPublishForm = () => {
        setSelectedAccount(null);
        setError(null);
        setCreatorInfo(null);
        setPrivacyStatus('');
        setAllowComment(false);
        setAllowDuet(false);
        setAllowStitch(false);
        setIsCommercialContent(false);
        setCommercialTypes({ yourBrand: false, brandedContent: false });
        setAgreedToTerms(false);
        setPublishStatus({ status: 'idle', message: '', postId: null });
        if (pollInterval) {
            clearInterval(pollInterval);
            setPollInterval(null);
        }
    };

    const fetchTikTokAccounts = async () => {
        try {
            setFetchingAccounts(true);
            setError(null);

            // Get the authenticated user
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                setError("User not authenticated.");
                return;
            }

            // Send request with user_id as query parameter
            const response = await fetch(`${API_URL}/get/tiktok?user_id=${user.id}`, {
                method: "GET",
                credentials: "include" // Ensures cookies/auth are sent
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch accounts: ${response.status}`);
            }

            const data = await response.json();

            if (data.accounts && data.accounts.length > 0) {
                setTiktokAccounts(data.accounts);
                setSelectedAccount(data.accounts[0].open_id);
            } else {
                setTiktokAccounts([]);
                setSelectedAccount(null);
            }
        } catch (err) {
            console.error("Error fetching TikTok accounts:", err);
            setError("Failed to load your connected TikTok accounts. Please try again.");
        } finally {
            setFetchingAccounts(false);
        }
    };

    const fetchTikTokCreatorInfo = async (accountId) => {
        try {
            setLoading(true);
            setError(null);

            // Get the authenticated user
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                setError("User not authenticated.");
                return;
            }

            // Send request to get creator info
            const response = await fetch(`${API_URL}/tiktok/creator-info?user_id=${user.id}&account_id=${accountId}`, {
                method: "GET",
                credentials: "include"
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch creator info: ${response.status}`);
            }

            const creatorData = await response.json();
            console.log(creatorData);

            // Check if creator can post right now
            if (creatorData.can_post === false) {
                setError("You cannot post at this moment. Please try again later.");
            }

            setCreatorInfo(creatorData);
        } catch (err) {
            console.error("Error fetching TikTok creator info:", err);
            setError("Failed to load your TikTok creator info. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const fetchInstagramAccounts = async () => {
        try {
            setFetchingAccounts(true);
            setError(null);

            // Get the authenticated user
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                setError("User not authenticated.");
                return;
            }

            // Send request with user_id as query parameter
            const response = await fetch(`${API_URL}/get/instagram?user_id=${user.id}`, {
                method: "GET",
                credentials: "include"
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch Instagram accounts: ${response.status}`);
            }

            const data = await response.json();

            if (data.accounts && data.accounts.length > 0) {
                setInstagramAccounts(data.accounts);
                setSelectedAccount(data.accounts[0].ig_id);
            } else {
                setInstagramAccounts([]);
                setSelectedAccount(null);
            }
        } catch (err) {
            console.error("Error fetching Instagram accounts:", err);
            setError("Failed to load your connected Instagram accounts. Please try again.");
        } finally {
            setFetchingAccounts(false);
        }
    };

    const fetchFacebookPages = async () => {
        try {
            setFetchingAccounts(true);
            setError(null);

            // Get the authenticated user
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                setError("User not authenticated.");
                return;
            }

            // Send request with user_id as query parameter
            const response = await fetch(`${API_URL}/get/facebook/pages?user_id=${user.id}`, {
                method: "GET",
                credentials: "include"
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch Facebook pages: ${response.status}`);
            }

            const data = await response.json();

            if (data.pages && data.pages.length > 0) {
                setFacebookPages(data.pages);
                setSelectedAccount(data.pages[0].id);
            } else {
                setFacebookPages([]);
                setSelectedAccount(null);
            }
        } catch (err) {
            console.error("Error fetching Facebook pages:", err);
            setError("Failed to load your connected Facebook pages. Please try again.");
        } finally {
            setFetchingAccounts(false);
        }
    };

    // Check if video duration meets TikTok requirements
    const checkVideoDuration = (video) => {
        if (!creatorInfo || !creatorInfo.max_video_post_duration_sec) return true;

        // Get video duration - assuming you have it in the video object
        // You might need to adjust this based on your actual data structure
        const durationInSeconds = video.duration || 0;

        return durationInSeconds <= creatorInfo.max_video_post_duration_sec;
    };

    // Handle commercial content types change
    const handleCommercialTypeChange = (type) => {
        setCommercialTypes(prev => ({
            ...prev,
            [type]: !prev[type]
        }));
    };

    // Get appropriate consent declaration text
    const getConsentDeclaration = () => {
        if (isCommercialContent) {
            if (commercialTypes.brandedContent) {
                return "By posting, you agree to TikTok's Branded Content Policy and Music Usage Confirmation.";
            }
        }
        return "By posting, you agree to TikTok's Music Usage Confirmation.";
    };

    // Get commercial content label based on selections
    const getCommercialContentLabel = () => {
        if (commercialTypes.yourBrand && commercialTypes.brandedContent) {
            return "Your photo/video will be labeled as 'Paid partnership'";
        } else if (commercialTypes.yourBrand) {
            return "Your photo/video will be labeled as 'Promotional content'";
        } else if (commercialTypes.brandedContent) {
            return "Your photo/video will be labeled as 'Paid partnership'";
        }
        return "";
    };

    // Poll publish status
    const pollPublishStatus = (postId) => {
        const interval = setInterval(async () => {
            try {
                // Get the authenticated user
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;

                const response = await fetch(`${API_URL}/publish/status/fetch?post_id=${postId}&user_id=${user.id}`, {
                    method: "GET",
                    credentials: "include"
                });

                if (!response.ok) {
                    throw new Error(`Failed to fetch publish status: ${response.status}`);
                }

                const statusData = await response.json();

                if (statusData.status === "SUCCESS") {
                    setPublishStatus({
                        status: 'success',
                        message: `Successfully published to TikTok! Your content may take a few minutes to be visible on your profile.`,
                        postId
                    });
                    clearInterval(interval);
                } else if (statusData.status === "FAILED") {
                    setPublishStatus({
                        status: 'error',
                        message: statusData.error_message || "Failed to publish to TikTok.",
                        postId
                    });
                    clearInterval(interval);
                } else {
                    // Still processing
                    setPublishStatus({
                        status: 'processing',
                        message: "Your content is being processed by TikTok...",
                        postId
                    });
                }
            } catch (err) {
                console.error("Error polling publish status:", err);
                clearInterval(interval);
                setPublishStatus({
                    status: 'error',
                    message: "Failed to get publishing status. Please check your TikTok profile to verify if the content was published.",
                    postId
                });
            }
        }, 5000); // Poll every 5 seconds

        return interval;
    };

    // Handle publish
    const handlePublish = async () => {
        // Validation checks for TikTok
        if (selectedPlatform === 'tiktok') {
            if (!privacyStatus) {
                setError("Please select a privacy status.");
                return;
            }

            if (isCommercialContent && !commercialTypes.yourBrand && !commercialTypes.brandedContent) {
                setError("Please select at least one commercial content type.");
                return;
            }

            // Check video duration for TikTok
            if (selectedVideos.some(video => !checkVideoDuration(video))) {
                setError(`Video exceeds TikTok's maximum allowed duration of ${creatorInfo.max_video_post_duration_sec} seconds.`);
                return;
            }

            if (!agreedToTerms) {
                setError("Please agree to TikTok's terms before posting.");
                return;
            }
        }

        if (!selectedAccount) {
            setError(`Please select an account to publish to`);
            return;
        }

        try {
            setPublishStatus({
                status: 'publishing',
                message: `Publishing your videos to ${
                    selectedPlatform === 'tiktok' ? 'TikTok' :
                        selectedPlatform === 'instagram' ? 'Instagram' : 'Facebook Reels'
                }...`,
                postId: null
            });

            // Get the current authenticated user
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            if (userError || !user) {
                throw new Error("User not authenticated");
            }

            const endpoint =
                selectedPlatform === 'tiktok' ? `${API_URL}/publish/tiktok` :
                    selectedPlatform === 'instagram' ? `${API_URL}/publish/instagram` :
                        `${API_URL}/publish/facebook`;

            // Create an array of promises for each video publication
            const publishPromises = selectedVideos.map(async (video) => {
                let payload;

                if (selectedPlatform === 'tiktok') {
                    payload = {
                        video_id: video.id,
                        account_id: selectedAccount,
                        caption: video.title || "Check out my new video!",
                        user_id: user.id,
                        // Add TikTok specific fields
                        privacy_level: privacyStatus,
                        disable_comment: !allowComment,
                        disable_duet: !allowDuet,
                        disable_stitch: !allowStitch,
                        commercial_content: isCommercialContent,
                        commercial_content_type: isCommercialContent ?
                            (commercialTypes.yourBrand && commercialTypes.brandedContent ? "BOTH" :
                                commercialTypes.yourBrand ? "YOUR_BRAND" :
                                    commercialTypes.brandedContent ? "BRANDED_CONTENT" : null) : null
                    };
                } else if (selectedPlatform === 'instagram') {
                    payload = {
                        video_id: video.id,
                        ig_account_id: selectedAccount,
                        caption: video.title || "Check out my new video!",
                        user_id: user.id
                    };
                } else { // Facebook
                    payload = {
                        video_id: video.id,
                        page_id: selectedAccount,
                        caption: video.title || "Check out my new video!",
                        user_id: user.id
                    };
                }

                const response = await fetch(endpoint, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || errorData.message || `Failed to publish video to ${
                        selectedPlatform === 'tiktok' ? 'TikTok' :
                            selectedPlatform === 'instagram' ? 'Instagram' : 'Facebook Reels'
                    }`);
                }

                return await response.json();
            });

            // Wait for all publications to complete
            const results = await Promise.all(publishPromises);

            if (selectedPlatform === 'tiktok') {
                // For TikTok, set up polling for publish status
                setPublishStatus({
                    status: 'processing',
                    message: "Your content is being processed by TikTok...",
                    postId: results[0].post_id // assuming just one video for simplicity
                });

                // Start polling the status
                const interval = pollPublishStatus(results[0].post_id);
                setPollInterval(interval);
            } else {
                // For other platforms
                setPublishStatus({
                    status: 'success',
                    message: `Successfully published ${results.length} video${results.length !== 1 ? 's' : ''} to ${
                        selectedPlatform === 'instagram' ? 'Instagram' : 'Facebook Reels'
                    }!`,
                    postId: null
                });

                // Reset after 3 seconds
                setTimeout(() => {
                    if (onClose) onClose();
                    setPublishStatus({ status: 'idle', message: '', postId: null });
                }, 3000);
            }

        } catch (err) {
            console.error(`Error publishing to ${selectedPlatform}:`, err);
            setPublishStatus({
                status: 'error',
                message: err.message || `Failed to publish videos to ${
                    selectedPlatform === 'tiktok' ? 'TikTok' :
                        selectedPlatform === 'instagram' ? 'Instagram' : 'Facebook Reels'
                }. Please try again.`,
                postId: null
            });
        }
    };

    // Handle modal close
    const handleClose = () => {
        resetPublishForm();
        if (onClose) onClose();
    };

    // Connect Facebook account
    const handleConnectFacebook = () => {
        const { data: { user } } = supabase.auth.getUser();
        if (user) {
            window.location.href = `${API_URL}/connect/facebook?user_id=${user.id}`;
        } else {
            setError("You must be logged in to connect a Facebook account");
        }
    };

    // Helper function to get privacy options safely
    const getPrivacyOptions = () => {
        if (!creatorInfo || !creatorInfo.privacy_level_options || !Array.isArray(creatorInfo.privacy_level_options)) {
            return [];
        }
        return creatorInfo.privacy_level_options;
    };

    return (
        <Modal
            open={open}
            onClose={handleClose}
        >
            <ModalDialog
                size="lg"
                variant="outlined"
                sx={{
                    maxWidth: 800, // Increased width to reduce need for scrolling
                    borderRadius: 'lg',
                    p: 3,
                    maxHeight: '90vh',
                    overflowY: 'auto' // Add scrolling to the modal
                }}
            >
                <ModalClose onClick={handleClose} />

                <Typography level="h4" sx={{ mb: 2 }}>
                    Publish Videos
                </Typography>

                <Typography level="body-sm" sx={{ color: 'text.secondary', mb: 3 }}>
                    {selectedVideos.length === 1
                        ? "Publish your video to social media platforms"
                        : `Publish ${selectedVideos.length} videos to social media platforms`}
                </Typography>

                {/* Selected videos preview */}
                {selectedVideos.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                        <Typography level="body-sm" fontWeight="bold" sx={{ mb: 1 }}>
                            Selected Videos:
                        </Typography>
                        <Box
                            sx={{
                                display: 'flex',
                                flexWrap: 'nowrap',
                                gap: 1,
                                overflowX: 'auto',
                                pb: 1
                            }}
                        >
                            {selectedVideos.map((video) => (
                                <Box
                                    key={video.id}
                                    sx={{
                                        minWidth: 120,
                                        height: 70,
                                        borderRadius: 'md',
                                        overflow: 'hidden',
                                        position: 'relative',
                                        border: '1px solid',
                                        borderColor: 'divider'
                                    }}
                                >
                                    {video.thumbnail_url ? (
                                        <img
                                            src={video.thumbnail_url}
                                            alt={video.title || "Video thumbnail"}
                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                    ) : (
                                        <Box
                                            sx={{
                                                width: '100%',
                                                height: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                bgcolor: 'background.level2'
                                            }}
                                        >
                                            <X size={20} />
                                        </Box>
                                    )}
                                </Box>
                            ))}
                        </Box>
                    </Box>
                )}

                <Divider sx={{ my: 2 }} />

                {/* Content split into two columns for better layout */}
                <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 3 }}>
                    {/* Left column - Platform selection and accounts */}
                    <Box sx={{ width: { xs: '100%', sm: '40%' } }}>
                        {/* Platform selection */}
                        <Typography level="body-sm" fontWeight="bold" sx={{ mb: 2 }}>
                            Select platform:
                        </Typography>

                        <Box sx={{ display: 'flex', gap: 1, mb: 3, flexWrap: 'wrap' }}>
                            <Button
                                variant="soft"
                                color="neutral"
                                startDecorator={<BrandTiktok size={18} />}
                                sx={{
                                    borderWidth: selectedPlatform === 'tiktok' ? 2 : 1,
                                    borderStyle: 'solid',
                                    borderColor: selectedPlatform === 'tiktok' ? 'primary.500' : 'divider',
                                    fontWeight: 'normal',
                                    px: 2
                                }}
                                onClick={() => setSelectedPlatform('tiktok')}
                            >
                                TikTok
                            </Button>

                            <Button
                                variant="soft"
                                color="neutral"
                                startDecorator={<BrandInstagram size={18} />}
                                sx={{
                                    borderWidth: selectedPlatform === 'instagram' ? 2 : 1,
                                    borderStyle: 'solid',
                                    borderColor: selectedPlatform === 'instagram' ? 'primary.500' : 'divider',
                                    fontWeight: 'normal',
                                    px: 2
                                }}
                                onClick={() => setSelectedPlatform('instagram')}
                            >
                                Instagram
                            </Button>

                            <Button
                                variant="soft"
                                color="neutral"
                                startDecorator={<BrandFacebook size={18} />}
                                sx={{
                                    borderWidth: selectedPlatform === 'facebook' ? 2 : 1,
                                    borderStyle: 'solid',
                                    borderColor: selectedPlatform === 'facebook' ? 'primary.500' : 'divider',
                                    fontWeight: 'normal',
                                    px: 2
                                }}
                                onClick={() => setSelectedPlatform('facebook')}
                            >
                                Facebook
                            </Button>
                        </Box>

                        <Box sx={{ mb: 2 }}>
                            <Button
                                variant="soft"
                                color="neutral"
                                startDecorator={<BrandYoutube size={18} />}
                                disabled
                                sx={{
                                    opacity: 0.6,
                                    fontWeight: 'normal',
                                    px: 2,
                                    mr: 1
                                }}
                            >
                                YouTube
                                <Box
                                    component="span"
                                    sx={{
                                        ml: 1,
                                        fontSize: '10px',
                                        bgcolor: 'background.level3',
                                        px: 1,
                                        py: 0.5,
                                        borderRadius: 'xs'
                                    }}
                                >
                                    Soon
                                </Box>
                            </Button>

                            <Button
                                variant="soft"
                                color="neutral"
                                startDecorator={<BrandTwitter size={18} />}
                                disabled
                                sx={{
                                    opacity: 0.6,
                                    fontWeight: 'normal',
                                    px: 2
                                }}
                            >
                                Twitter
                                <Box
                                    component="span"
                                    sx={{
                                        ml: 1,
                                        fontSize: '10px',
                                        bgcolor: 'background.level3',
                                        px: 1,
                                        py: 0.5,
                                        borderRadius: 'xs'
                                    }}
                                >
                                    Soon
                                </Box>
                            </Button>
                        </Box>

                        {/* TikTok account selection */}
                        {selectedPlatform === 'tiktok' && (
                            <>
                                <Typography level="body-sm" fontWeight="bold" sx={{ mb: 2 }}>
                                    TikTok Account:
                                </Typography>

                                {fetchingAccounts ? (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                                        <CircularProgress size="sm" />
                                        <Typography level="body-sm">Loading your TikTok accounts...</Typography>
                                    </Box>
                                ) : tiktokAccounts.length > 0 ? (
                                    <Box sx={{ mb: 3 }}>
                                        {tiktokAccounts.map((account) => (
                                            <Button
                                                key={account.open_id}
                                                variant="outlined"
                                                color="neutral"
                                                fullWidth
                                                startDecorator={<BrandTiktok size={18} />}
                                                endDecorator={
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                        {selectedAccount === account.open_id && <Check size={16} />}
                                                        {account.display_name && (
                                                            <Typography level="body-xs" sx={{ fontStyle: 'italic' }}>
                                                                @{account.display_name}
                                                            </Typography>
                                                        )}
                                                    </Box>
                                                }
                                                onClick={() => setSelectedAccount(account.open_id)}
                                                sx={{
                                                    justifyContent: 'flex-start',
                                                    mb: 1,
                                                    bgcolor: selectedAccount === account.open_id ? 'primary.50' : 'transparent',
                                                    borderColor: selectedAccount === account.open_id ? 'primary.200' : 'divider'
                                                }}
                                            >
                                                {account.display_name || `TikTok Account`}
                                            </Button>
                                        ))}
                                    </Box>
                                ) : (
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 1,
                                            p: 2,
                                            mb: 3,
                                            borderRadius: 'md',
                                            bgcolor: 'warning.50',
                                            border: '1px solid',
                                            borderColor: 'warning.200'
                                        }}
                                    >
                                        <AlertCircle size={16} color="warning" />
                                        <Typography level="body-sm" color="warning">
                                            No TikTok accounts connected. Please connect your account in settings.
                                        </Typography>
                                    </Box>
                                )}

                                {/* Creator Info */}
                                {selectedAccount && creatorInfo && (
                                    <Box
                                        sx={{
                                            p: 2,
                                            mb: 3,
                                            borderRadius: 'md',
                                            bgcolor: 'primary.50',
                                            border: '1px solid',
                                            borderColor: 'primary.200'
                                        }}
                                    >
                                        <Typography level="body-sm" fontWeight="bold">
                                            Publishing as: {creatorInfo.nickname || "TikTok Creator"}
                                        </Typography>
                                        {creatorInfo.max_video_post_duration_sec && (
                                            <Typography level="body-xs" sx={{ mt: 1 }}>
                                                Maximum video duration: {creatorInfo.max_video_post_duration_sec} seconds
                                            </Typography>
                                        )}
                                    </Box>
                                )}
                            </>
                        )}

                        {/* Instagram account selection */}
                        {selectedPlatform === 'instagram' && (
                            <>
                                <Typography level="body-sm" fontWeight="bold" sx={{ mb: 2 }}>
                                    Instagram Account:
                                </Typography>

                                {fetchingAccounts ? (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                                        <CircularProgress size="sm" />
                                        <Typography level="body-sm">Loading your Instagram accounts...</Typography>
                                    </Box>
                                ) : instagramAccounts.length > 0 ? (
                                    <Box sx={{ mb: 3 }}>
                                        {instagramAccounts.map((account) => (
                                            <Button
                                                key={account.ig_id}
                                                variant="outlined"
                                                color="neutral"
                                                fullWidth
                                                startDecorator={<BrandInstagram size={18} />}
                                                endDecorator={selectedAccount === account.ig_id && <Check size={16} />}
                                                onClick={() => setSelectedAccount(account.ig_id)}
                                                sx={{
                                                    justifyContent: 'flex-start',
                                                    mb: 1,
                                                    bgcolor: selectedAccount === account.ig_id ? 'primary.50' : 'transparent',
                                                    borderColor: selectedAccount === account.ig_id ? 'primary.200' : 'divider'
                                                }}
                                            >
                                                {account.username || `Instagram Account`}
                                            </Button>
                                        ))}
                                    </Box>
                                ) : (
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 1,
                                            p: 2,
                                            mb: 3,
                                            borderRadius: 'md',
                                            bgcolor: 'warning.50',
                                            border: '1px solid',
                                            borderColor: 'warning.200'
                                        }}
                                    >
                                        <AlertCircle size={16} color="warning" />
                                        <Typography level="body-sm" color="warning">
                                            No Instagram accounts connected. Please connect your account in settings.
                                        </Typography>
                                    </Box>
                                )}
                            </>
                        )}

                        {/* Facebook account selection */}
                        {selectedPlatform === 'facebook' && (
                            <>
                                <Typography level="body-sm" fontWeight="bold" sx={{ mb: 2 }}>
                                    Facebook Page:
                                </Typography>

                                {fetchingAccounts ? (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                                        <CircularProgress size="sm" />
                                        <Typography level="body-sm">Loading your Facebook pages...</Typography>
                                    </Box>
                                ) : facebookPages.length > 0 ? (
                                    <Box sx={{ mb: 3 }}>
                                        {facebookPages.map((page) => (
                                            <Button
                                                key={page.id}
                                                variant="outlined"
                                                color="neutral"
                                                fullWidth
                                                startDecorator={
                                                    page.picture ? (
                                                        <img
                                                            src={page.picture}
                                                            alt={page.name}
                                                            style={{ width: 18, height: 18, borderRadius: '50%' }}
                                                        />
                                                    ) : (
                                                        <BrandFacebook size={18} />
                                                    )
                                                }
                                                endDecorator={selectedAccount === page.id && <Check size={16} />}
                                                onClick={() => setSelectedAccount(page.id)}
                                                sx={{
                                                    justifyContent: 'flex-start',
                                                    mb: 1,
                                                    bgcolor: selectedAccount === page.id ? 'primary.50' : 'transparent',
                                                    borderColor: selectedAccount === page.id ? 'primary.200' : 'divider'
                                                }}
                                            >
                                                {page.name || `Facebook Page`}
                                            </Button>
                                        ))}
                                    </Box>
                                ) : (
                                    <Box sx={{ mb: 3 }}>
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1,
                                                p: 2,
                                                mb: 2,
                                                borderRadius: 'md',
                                                bgcolor: 'warning.50',
                                                border: '1px solid',
                                                borderColor: 'warning.200'
                                            }}
                                        >
                                            <AlertCircle size={16} color="warning" />
                                            <Typography level="body-sm" color="warning">
                                                No Facebook pages connected. Please connect your Facebook account to publish Reels videos.
                                            </Typography>
                                        </Box>
                                        <Button
                                            variant="outlined"
                                            color="primary"
                                            startDecorator={<BrandFacebook size={18} />}
                                            fullWidth
                                            onClick={handleConnectFacebook}
                                        >
                                            Connect Facebook Account
                                        </Button>
                                    </Box>
                                )}
                            </>
                        )}
                    </Box>

                    {/* Right column - Settings specific to selected platform */}
                    <Box sx={{ width: { xs: '100%', sm: '60%' } }}>
                        {/* TikTok specific fields */}
                        {selectedPlatform === 'tiktok' && (
                            <>
                                {/* Privacy Status Selection */}
                                {creatorInfo && getPrivacyOptions().length > 0 && (
                                    <FormControl required sx={{ mb: 3, width: '100%' }}>
                                        <FormLabel>Privacy Status:</FormLabel>
                                        {/* Replace Joy UI Select with native select */}
                                        <Box
                                            component="select"
                                            value={privacyStatus}
                                            onChange={(e) => setPrivacyStatus(e.target.value)}
                                            sx={{
                                                width: '100%',
                                                p: 1.5,
                                                borderRadius: 'md',
                                                borderColor: 'divider',
                                                fontSize: '0.875rem',
                                                fontFamily: 'inherit',
                                                '&:focus': {
                                                    outline: '2px solid',
                                                    outlineColor: 'primary.500',
                                                    outlineOffset: '2px'
                                                }
                                            }}
                                        >
                                            <option value="" disabled>Select privacy level</option>
                                            {getPrivacyOptions().map((option, index) => {
                                                // Handle both formats - string values or object values
                                                const value = typeof option === 'string' ? option : option.value;
                                                let label;

                                                if (typeof option === 'string') {
                                                    // Format string values to readable labels
                                                    switch (option) {
                                                        case 'SELF_ONLY':
                                                            label = 'Only Me';
                                                            break;
                                                        case 'FOLLOWER_OF_CREATOR':
                                                            label = 'Followers';
                                                            break;
                                                        case 'MUTUAL_FOLLOW_FRIENDS':
                                                            label = 'Friends';
                                                            break;
                                                        default:
                                                            // Convert SNAKE_CASE to Title Case
                                                            label = option
                                                                .split('_')
                                                                .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
                                                                .join(' ');
                                                    }
                                                } else {
                                                    label = option.label;
                                                }

                                                return (
                                                    <option
                                                        key={value || index}
                                                        value={value}
                                                        disabled={isCommercialContent && commercialTypes.brandedContent && value === 'private'}
                                                    >
                                                        {label}
                                                    </option>
                                                );
                                            })}
                                        </Box>
                                        {isCommercialContent && commercialTypes.brandedContent && (
                                            <FormHelperText>
                                                <InfoIcon size={12} style={{ marginRight: '4px' }} />
                                                Branded content cannot be set to private
                                            </FormHelperText>
                                        )}
                                    </FormControl>
                                )}

                                {/* Interaction Settings */}
                                <FormControl sx={{ mb: 3 }}>
                                    <FormLabel>Interaction Settings:</FormLabel>
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                                        <Checkbox
                                            label="Allow Comments"
                                            checked={allowComment}
                                            onChange={(e) => setAllowComment(e.target.checked)}
                                            disabled={creatorInfo && creatorInfo.interactions_disabled?.includes('comment')}
                                        />

                                        {/* Only show Duet/Stitch for video (not photos) */}
                                        {selectedVideos.some(v => v.type === 'video' || !v.type) && (
                                            <>
                                                <Checkbox
                                                    label="Allow Duet"
                                                    checked={allowDuet}
                                                    onChange={(e) => setAllowDuet(e.target.checked)}
                                                    disabled={creatorInfo && creatorInfo.interactions_disabled?.includes('duet')}
                                                />

                                                <Checkbox
                                                    label="Allow Stitch"
                                                    checked={allowStitch}
                                                    onChange={(e) => setAllowStitch(e.target.checked)}
                                                    disabled={creatorInfo && creatorInfo.interactions_disabled?.includes('stitch')}
                                                />
                                            </>
                                        )}
                                    </Box>
                                    {creatorInfo && creatorInfo.interactions_disabled?.length > 0 && (
                                        <FormHelperText>
                                            Some interactions are disabled based on your TikTok settings
                                        </FormHelperText>
                                    )}
                                </FormControl>

                                {/* Commercial Content */}
                                <FormControl sx={{ mb: 3 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                                        <FormLabel htmlFor="commercial-content-switch" sx={{ mb: 0 }}>
                                            Content Disclosure:
                                        </FormLabel>
                                        <Switch
                                            id="commercial-content-switch"
                                            checked={isCommercialContent}
                                            onChange={(e) => setIsCommercialContent(e.target.checked)}
                                        />
                                        <Typography level="body-sm">
                                            Indicate if this content promotes yourself, a brand, product or service
                                        </Typography>
                                    </Box>

                                    {isCommercialContent && (
                                        <Box sx={{ ml: 4 }}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                                <Checkbox
                                                    label="Your Brand (promoting yourself or your business)"
                                                    checked={commercialTypes.yourBrand}
                                                    onChange={() => handleCommercialTypeChange('yourBrand')}
                                                />

                                                <Checkbox
                                                    label="Branded Content (promoting another brand or third party)"
                                                    checked={commercialTypes.brandedContent}
                                                    onChange={() => handleCommercialTypeChange('brandedContent')}
                                                />
                                            </Box>

                                            {(commercialTypes.yourBrand || commercialTypes.brandedContent) && (
                                                <Typography level="body-sm" sx={{ mt: 1, fontStyle: 'italic' }}>
                                                    {getCommercialContentLabel()}
                                                </Typography>
                                            )}

                                            {!commercialTypes.yourBrand && !commercialTypes.brandedContent && (
                                                <FormHelperText>
                                                    <InfoIcon size={12} style={{ marginRight: '4px' }} />
                                                    You need to indicate if your content promotes yourself, a third party, or both
                                                </FormHelperText>
                                            )}
                                        </Box>
                                    )}
                                </FormControl>

                                {/* TikTok Terms Agreement */}
                                <FormControl required sx={{ mb: 3 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                                        <Checkbox
                                            checked={agreedToTerms}
                                            onChange={(e) => setAgreedToTerms(e.target.checked)}
                                        />
                                        <Typography level="body-sm">
                                            {getConsentDeclaration()}
                                        </Typography>
                                    </Box>
                                </FormControl>
                            </>
                        )}
                    </Box>
                </Box>

                {/* Error message */}
                {error && (
                    <Box
                        sx={{
                            p: 2,
                            mb: 2,
                            mt: 2,
                            borderRadius: 'md',
                            bgcolor: 'danger.50',
                            border: '1px solid',
                            borderColor: 'danger.200'
                        }}
                    >
                        <Typography level="body-sm" color="danger">
                            {error}
                        </Typography>
                    </Box>
                )}

                {/* Publish status */}
                {publishStatus.status !== 'idle' && (
                    <Box
                        sx={{
                            p: 2,
                            mb: 2,
                            mt: 2,
                            borderRadius: 'md',
                            bgcolor: publishStatus.status === 'error' ? 'danger.50' :
                                publishStatus.status === 'success' ? 'success.50' : 'primary.50',
                            border: '1px solid',
                            borderColor: publishStatus.status === 'error' ? 'danger.200' :
                                publishStatus.status === 'success' ? 'success.200' : 'primary.200',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1
                        }}
                    >
                        {(publishStatus.status === 'publishing' || publishStatus.status === 'processing') &&
                            <Loader size={16} className="animate-spin" />}
                        {publishStatus.status === 'success' && <Check size={16} color="success" />}
                        {publishStatus.status === 'error' && <AlertCircle size={16} color="danger" />}

                        <Typography
                            level="body-sm"
                            color={
                                publishStatus.status === 'error' ? 'danger' :
                                    publishStatus.status === 'success' ? 'success' : 'primary'
                            }
                        >
                            {publishStatus.message}
                        </Typography>
                    </Box>
                )}

                {/* Action buttons */}
                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
                    <Button
                        variant="plain"
                        color="neutral"
                        onClick={handleClose}
                        disabled={publishStatus.status === 'publishing' || publishStatus.status === 'processing'}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handlePublish}
                        loading={publishStatus.status === 'publishing' || publishStatus.status === 'processing'}
                        disabled={
                            // General conditions
                            !selectedAccount ||
                            fetchingAccounts ||
                            publishStatus.status === 'success' ||
                            publishStatus.status === 'publishing' ||
                            publishStatus.status === 'processing' ||

                            // Platform specific conditions
                            (selectedPlatform === 'tiktok' && (
                                tiktokAccounts.length === 0 ||
                                !privacyStatus ||
                                (isCommercialContent && !commercialTypes.yourBrand && !commercialTypes.brandedContent) ||
                                !agreedToTerms
                            )) ||
                            (selectedPlatform === 'instagram' && instagramAccounts.length === 0) ||
                            (selectedPlatform === 'facebook' && facebookPages.length === 0)
                        }
                    >
                        Publish Now
                    </Button>
                </Box>
            </ModalDialog>
        </Modal>
    );
};

// Helper component for info icon
const InfoIcon = ({ size = 16, style = {} }) => {
    return <Info size={size} style={style} />;
};

export default VideoPublishModal;
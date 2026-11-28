// CustomScriptPage.jsx
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box as MBox } from "@mui/joy";
import {
    ChevronRight, ArrowLeft, Home, Play, Pause,
    Save, Crown, Volume2, VolumeX, Loader, RefreshCw,
    Zap, Info
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Sidebar from '../../components/Sidebar';
import { toast } from "sonner";
import supabase from "../../../utils/supabase.js";
import axios from "axios";
import { API_URL } from '@/config';

// API config

// Logger utility
const logger = {
    info: (message, data) => {
        console.log(`[CUSTOM SCRIPT PAGE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[CUSTOM SCRIPT PAGE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[CUSTOM SCRIPT PAGE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[CUSTOM SCRIPT PAGE DEBUG] ${message}`, data || '');
    }
};

// Sample script templates for quick selection
const SAMPLE_SCRIPTS = [
    {
        id: 1,
        title: "Product Introduction",
        content: "Hi there! I'm excited to tell you about [Product]. It's designed to [benefit] and helps you [outcome]. What I love most about it is [feature]. Have you been looking for something like this?"
    },
    {
        id: 2,
        title: "Testimonial",
        content: "I've been using [Product] for [time period], and it's completely changed how I [activity]. Before, I struggled with [problem], but now [solution]. If you're dealing with [common issue], I highly recommend giving this a try!"
    },
    {
        id: 3,
        title: "Tutorial",
        content: "Today I'm going to show you how to use [Product]. First, you'll want to [step 1]. Then, [step 2]. The most important thing to remember is [tip]. Let me know if you have any questions!"
    }
];

const CustomScriptPage = () => {
    const { actorId } = useParams();
    const navigate = useNavigate();
    const [actor, setActor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadingVoices, setLoadingVoices] = useState(true);
    const [voices, setVoices] = useState([]);
    const [selectedVoice, setSelectedVoice] = useState(null);
    const [script, setScript] = useState('');
    const [isPlaying, setIsPlaying] = useState(false);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [audioRef] = useState(new Audio());
    const [isMuted, setIsMuted] = useState(false);
    const [scriptTemplates, setScriptTemplates] = useState([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generationProgress, setGenerationProgress] = useState(0);
    const [taskId, setTaskId] = useState(null);
    const [finalVideoUrl, setFinalVideoUrl] = useState(null);
    const [showSuccessMessage, setShowSuccessMessage] = useState(false);
    const [isPreviewEnabled, setIsPreviewEnabled] = useState(true);
    const [characterCount, setCharacterCount] = useState(0);
    const [maxCharacters, setMaxCharacters] = useState(300);
    const progressInterval = useRef(null);
    const statusCheckInterval = useRef(null);
    const [userId, setUserId] = useState('');

    // Credit system states
    const [userCredits, setUserCredits] = useState(null);
    const [creditCheckError, setCreditCheckError] = useState(null);
    const creditsRequired = 10; // 10 credits per video generation

    // Start simulated progress for better UX during processing
    const startProgressSimulation = () => {
        // Clear any existing interval
        if (progressInterval.current) clearInterval(progressInterval.current);

        // Reset progress
        setGenerationProgress(5);

        // Set up interval to simulate progress
        progressInterval.current = setInterval(() => {
            setGenerationProgress(prev => {
                // Slow down as we get closer to 90%
                const increment = prev < 30 ? 5 : prev < 60 ? 3 : prev < 80 ? 1 : 0.5;
                const newProgress = Math.min(prev + increment, 90);
                return newProgress;
            });
        }, 3000);
    };

    // Poll for task status - MOVED OUTSIDE USEEFFECT
    const startStatusPolling = (id) => {
        // Clear any existing interval
        if (statusCheckInterval.current) clearInterval(statusCheckInterval.current);

        // Set up interval to check status
        statusCheckInterval.current = setInterval(async () => {
            try {
                const response = await axios.get(`${API_URL}/talking-actor/status/${id}`, {
                    params: {
                        userId: userId
                    }
                });

                const status = response.data.status;
                logger.info(`Task ${id} status:`, status);

                // Handle different status values
                if (status === 'COMPLETED') {
                    // Success! Video is ready
                    clearInterval(statusCheckInterval.current);
                    clearInterval(progressInterval.current);

                    setGenerationProgress(100);
                    setFinalVideoUrl(response.data.output_video_url);
                    setShowSuccessMessage(true);
                    setIsGenerating(false);

                    toast.success("Video generated successfully!");
                } else if (status === 'FAILED' || status === 'CANCELLED') {
                    // Task failed
                    clearInterval(statusCheckInterval.current);
                    clearInterval(progressInterval.current);

                    setIsGenerating(false);
                    setGenerationProgress(0);

                    toast.error(`Video generation failed: ${response.data.error_message || 'Unknown error'}`);
                }
                // For PENDING and PROCESSING statuses, continue polling

            } catch (error) {
                console.error('Error checking task status:', error);
                // Don't stop polling on temporary errors
            }
        }, 5000); // Check every 5 seconds
    };

    // Cancel video generation - MOVED OUTSIDE USEEFFECT
    const cancelGeneration = async () => {
        if (!taskId) return;

        try {
            await axios.post(`${API_URL}/talking-actor/cancel/${taskId}`, {
                userId: userId
            });

            clearInterval(statusCheckInterval.current);
            clearInterval(progressInterval.current);

            setIsGenerating(false);
            setGenerationProgress(0);
            setTaskId(null);

            toast.info("Video generation cancelled");
        } catch (error) {
            console.error('Error cancelling generation:', error);
            toast.error("Failed to cancel video generation");
        }
    };

    // View final video - MOVED OUTSIDE USEEFFECT
    const viewFinalVideo = () => {
        if (finalVideoUrl) {
            // Open videos library with this video pre-selected
            navigate('/videos?highlight=' + taskId);
        }
    };

    // Create new video with same actor - MOVED OUTSIDE USEEFFECT
    const createNewVideo = () => {
        setScript('');
        setPreviewUrl(null);
        audioRef.pause();
        audioRef.src = '';
        setIsPlaying(false);
        setFinalVideoUrl(null);
        setShowSuccessMessage(false);
        setTaskId(null);
        setGenerationProgress(0);
    };

    // Check and deduct credits
    const checkAndDeductCredits = async () => {
        try {
            const response = await fetch(`${API_URL}/credits/check`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    featureType: 'talking_actor_video',
                    resolution: actor?.video_duration || '10s',
                    creditsRequired,
                    userId
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Failed to process credits');
            }

            // Update local credit count
            setUserCredits(data.remainingCredits);
            return true;
        } catch (error) {
            console.error('Credit check error:', error);
            toast.error(error.message || 'Insufficient credits. Please upgrade your plan.');
            return false;
        }
    };

    // Fetch actor details
    useEffect(() => {
        const fetchActor = async () => {
            try {
                logger.info('Fetching actor data', { actorId });
                setLoading(true);

                const { data, error } = await supabase
                    .from('actors')
                    .select('*')
                    .eq('id', actorId)
                    .single();

                if (error) {
                    logger.error('Error fetching actor:', error);
                    toast.error("Failed to load actor. Please try again.");
                    throw error;
                }

                logger.info('Successfully fetched actor', data);
                setActor(data);

                // Calculate max characters based on video duration
                const charsPerSecond = 15; // Average speaking rate
                const calculatedMaxChars = (data.video_duration || 10) * charsPerSecond;
                setMaxCharacters(calculatedMaxChars);

            } catch (error) {
                console.error('Error fetching actor:', error);
                navigate('/actors');
            } finally {
                setLoading(false);
            }
        };

        fetchActor();

        // Clean up audio on unmount
        return () => {
            audioRef.pause();
            audioRef.src = '';
            if (progressInterval.current) clearInterval(progressInterval.current);
            if (statusCheckInterval.current) clearInterval(statusCheckInterval.current);
        };
    }, [actorId, navigate, audioRef]);

    // Fetch user authentication data
    useEffect(() => {
        logger.info('Fetching user authentication data');
        const fetchUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    logger.info('User authenticated successfully', { userId: user.id });
                    setUserId(user.id);
                } else {
                    logger.error("No authenticated user found");
                    toast.error("Authentication required. Please log in again.");
                    navigate('/login');
                }
            } catch (error) {
                logger.error("Error fetching user authentication", error);
                toast.error("Failed to retrieve user information");
            }
        };

        fetchUser();
    }, [navigate]);

    // Fetch user credits
    useEffect(() => {
        const fetchUserCredits = async () => {
            try {
                if (!userId) return;

                const { data: subscriptionData, error: subscriptionError } = await supabase
                    .from('subscriptions')
                    .select('entitlement_status, is_trial, trial_used, expiration_date, plan, credits')
                    .eq('user_id', userId)
                    .single();

                if (subscriptionError) {
                    console.error('Error fetching subscription data:', subscriptionError.message);
                    setCreditCheckError('Unable to fetch your subscription data');
                    return;
                }

                setUserCredits(subscriptionData.credits || 0);
            } catch (error) {
                console.error('Error fetching credits:', error);
                setCreditCheckError('Unable to fetch your available credits');
            }
        };

        if (userId) {
            fetchUserCredits();
        }
    }, [userId]);

    // Fetch voice options
    useEffect(() => {
        const fetchVoices = async () => {
            if (!userId) return; // Wait until we have userId

            try {
                logger.info('Fetching voices');
                setLoadingVoices(true);

                // First try to fetch from API
                try {
                    const response = await axios.get(`${API_URL}/talking-actor/voices`, {
                        params: {
                            userId: userId
                        }
                    });

                    if (response.data && response.data.length > 0) {
                        logger.info('Successfully fetched voices from API', response.data);
                        setVoices(response.data);
                        setSelectedVoice(response.data[0]);
                        return;
                    }
                } catch (apiError) {
                    logger.warn('Could not fetch voices from API, falling back to Supabase', apiError);
                }

                // Fallback to direct Supabase query
                const { data, error } = await supabase
                    .from('voice_options')
                    .select('*')
                    .eq('is_active', true)
                    .order('name');

                if (error) {
                    logger.error('Error fetching voices:', error);
                    toast.error("Failed to load voice options. Please try again.");
                    throw error;
                }

                logger.info('Successfully fetched voices from Supabase', data);
                setVoices(data);

                // Set first voice as default
                if (data && data.length > 0) {
                    setSelectedVoice(data[0]);
                }

            } catch (error) {
                console.error('Error fetching voices:', error);
            } finally {
                setLoadingVoices(false);
            }
        };

        fetchVoices();
    }, [userId]);

    // Fetch script templates
    useEffect(() => {
        const fetchScriptTemplates = async () => {
            if (!userId) return; // Wait until we have userId

            try {
                logger.info('Fetching script templates');

                // First try to fetch from API
                try {
                    const response = await axios.get(`${API_URL}/talking-actor/templates`, {
                        params: {
                            userId: userId
                        }
                    });

                    if (response.data && response.data.length > 0) {
                        logger.info('Successfully fetched script templates from API', response.data);
                        setScriptTemplates(response.data);
                        return;
                    }
                } catch (apiError) {
                    logger.warn('Could not fetch script templates from API, using default templates', apiError);
                }

                // Fallback to local templates
                setScriptTemplates(SAMPLE_SCRIPTS);

            } catch (error) {
                console.error('Error fetching script templates:', error);
                // Use the local sample scripts
                setScriptTemplates(SAMPLE_SCRIPTS);
            }
        };

        fetchScriptTemplates();
    }, [userId]);

    // Update character count when script changes
    useEffect(() => {
        setCharacterCount(script.length);
    }, [script]);

    // Setup audio handlers
    useEffect(() => {
        // Handle audio play/pause events
        audioRef.onplaying = () => setIsPlaying(true);
        audioRef.onpause = () => setIsPlaying(false);
        audioRef.onended = () => setIsPlaying(false);

        // Handle mute state
        audioRef.muted = isMuted;

        return () => {
            audioRef.onplaying = null;
            audioRef.onpause = null;
            audioRef.onended = null;
        };
    }, [audioRef, isMuted]);

    // Generate voice preview
    const generateVoicePreview = async () => {
        if (!selectedVoice || !script || script.trim() === '') {
            toast.error("Please select a voice and enter a script");
            return;
        }

        if (script.length > maxCharacters) {
            toast.error(`Script is too long! Please keep it under ${maxCharacters} characters.`);
            return;
        }

        try {
            setPreviewLoading(true);
            audioRef.pause();
            setIsPlaying(false);

            // Call the ElevenLabs API through your backend proxy
            const response = await axios.post(`${API_URL}/elevenlabs/preview`, {
                userId: userId,
                voiceId: selectedVoice.provider_voice_id,
                text: script,
                stability: selectedVoice.stability || 0.5,
                similarity_boost: selectedVoice.similarity_boost || 0.75
            }, {
                responseType: 'blob'
            });

            // Create a blob URL for the audio
            const blob = new Blob([response.data], { type: 'audio/mpeg' });
            const url = URL.createObjectURL(blob);

            // Clean up previous audio URL if it exists
            if (previewUrl) URL.revokeObjectURL(previewUrl);

            // Set the new audio URL
            setPreviewUrl(url);
            audioRef.src = url;

            // Automatically play after generating
            audioRef.play().catch(error => {
                console.error('Error playing audio:', error);
                toast.error("Could not play audio preview. Check your browser settings.");
            });

        } catch (error) {
            console.error('Error generating voice preview:', error);
            toast.error("Failed to generate voice preview. Please try again.");
        } finally {
            setPreviewLoading(false);
        }
    };

    // Toggle audio playback
    const togglePlayback = () => {
        if (!previewUrl) {
            generateVoicePreview();
            return;
        }

        if (isPlaying) {
            audioRef.pause();
        } else {
            audioRef.play().catch(error => {
                console.error('Error playing audio:', error);
                toast.error("Could not play audio. Check your browser settings.");
            });
        }
    };

    // Toggle mute
    const toggleMute = () => {
        const newMuteState = !isMuted;
        setIsMuted(newMuteState);
        audioRef.muted = newMuteState;
    };

    // Apply script template
    const applyTemplate = (templateContent) => {
        setScript(templateContent);
        // Reset preview since the script has changed
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
            audioRef.pause();
            audioRef.src = '';
            setIsPlaying(false);
        }
    };

    // Generate talking actor video
    const generateVideo = async () => {
        if (!selectedVoice || !script || script.trim() === '') {
            toast.error("Please select a voice and enter a script");
            return;
        }

        if (script.length > maxCharacters) {
            toast.error(`Script is too long! Please keep it under ${maxCharacters} characters.`);
            return;
        }

        // Check if user has enough credits
        if (userCredits < creditsRequired) {
            toast.error(`Insufficient credits. You need ${creditsRequired} credits for generating a video.`);
            return;
        }

        // First check and deduct credits
        const creditCheckSuccess = await checkAndDeductCredits();
        if (!creditCheckSuccess) {
            return;
        }

        try {
            setIsGenerating(true);
            setGenerationProgress(5);
            audioRef.pause();
            setIsPlaying(false);

            // Create the task in the backend
            const response = await axios.post(`${API_URL}/talking-actor/generate`, {
                userId: userId,
                actorId: actorId,
                voiceId: selectedVoice.id,
                script: script,
                optimizeScript: true,
                maxDuration: actor.video_duration
            });

            if (response.data && response.data.taskId) {
                logger.info('Successfully created talking actor task', response.data);
                setTaskId(response.data.taskId);

                // Start polling for task status
                startStatusPolling(response.data.taskId);

                // Set up fake progress bar for UX
                startProgressSimulation();

                toast.success("Video generation started! This may take a few minutes.");
            } else {
                throw new Error('Invalid response from server');
            }

        } catch (error) {
            console.error('Error generating talking actor video:', error);
            setIsGenerating(false);
            setGenerationProgress(0);

            // Show appropriate error message
            if (error.response && error.response.status === 403) {
                toast.error("Premium subscription required for this content");
            } else {
                toast.error("Failed to generate video. Please try again.");
            }
        }
    };

    return (
        <MBox sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>
            {/* Sidebar */}
            <MBox
                sx={{
                    display: {xs: "none", sm: "block"},
                    width: "auto",
                }}
            >
                <Sidebar/>
            </MBox>

            <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
                <main className="flex-1 flex flex-col w-full h-full overflow-y-auto">
                    <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
                        {/* Breadcrumb navigation */}
                        <div className="flex items-center">
                            <nav className="pl-0" aria-label="breadcrumbs">
                                <ol className="flex items-center text-sm">
                                    <li>
                                        <a href="/dashboard" aria-label="Home" className="text-gray-500 hover:text-gray-700">
                                            <Home size={16} />
                                        </a>
                                    </li>
                                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                    <li>
                                        <a href="/dashboard" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                                            AI Studio
                                        </a>
                                    </li>
                                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                    <li>
                                        <a href="/actors" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                                            Select Actor
                                        </a>
                                    </li>
                                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                    <li><span className="text-gray-800 text-xs font-medium">Customize Script</span></li>
                                </ol>
                            </nav>
                        </div>

                        <div>
                            <a href="/actors" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                <ArrowLeft size={16} className="mr-1" />
                                Back to actors
                            </a>
                        </div>

                        {/* Page Header */}
                        <div className="mb-2">
                            <h1 className="text-2xl font-bold text-gray-800">Customize Your Actor Script</h1>
                            <p className="text-gray-600 mt-1">Personalize your script and voice for this actor</p>
                        </div>

                        {/* Credits information */}
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center">
                                    <Zap size={18} className="text-yellow-500 mr-2" />
                                    <h3 className="font-medium text-gray-800">Your Credits</h3>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="text-sm">
                                        <span className="font-semibold text-gray-700">{userCredits !== null ? userCredits : '--'} credits</span> available
                                    </div>
                                    <div className="bg-purple-50 px-3 py-1 rounded-full text-sm">
                                        <span className="text-purple-700 font-medium">{creditsRequired} credits</span> required per video
                                    </div>
                                    <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                                </div>
                            </div>
                        </div>

                        {/* Main content */}
                        {loading ? (
                            <div className="flex justify-center items-center h-64">
                                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
                            </div>
                        ) : (
                            showSuccessMessage ? (
                                /* Success message after generation */
                                <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 text-center">
                                    <div className="flex justify-center mb-4">
                                        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                    </div>
                                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Video Generated Successfully!</h2>
                                    <p className="text-gray-600 mb-6">Your talking actor video has been created and is ready to use.</p>

                                    {/* Video preview */}
                                    <div className="max-w-xs mx-auto mb-6">
                                        <div className="relative w-full pt-[177.78%] bg-gray-100 rounded-lg overflow-hidden">
                                            {finalVideoUrl && (
                                                <video
                                                    src={finalVideoUrl}
                                                    controls
                                                    className="absolute top-0 left-0 w-full h-full object-cover"
                                                    poster={actor?.thumbnail_path}
                                                />
                                            )}
                                        </div>
                                    </div>


                                    <div className="flex flex-wrap gap-4 justify-center">
                                        <Button
                                            onClick={viewFinalVideo}
                                            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                                        >
                                            View in My Videos
                                        </Button>
                                        <Button
                                            onClick={createNewVideo}
                                            className="px-4 py-2 bg-white text-purple-600 border border-purple-600 rounded-lg hover:bg-purple-50"
                                        >
                                            Create Another Video
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                /* Main script customization UI */
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    {/* Actor preview section */}
                                    <div className="md:col-span-1">
                                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                            <h2 className="text-lg font-semibold text-gray-800 mb-3">Actor Preview</h2>

                                            {/* Actor image */}
                                            <div className="aspect-[3/4] bg-gray-100 rounded-lg overflow-hidden mb-4">
                                                {actor && (
                                                    <img
                                                        src={actor.thumbnail_path}
                                                        alt={actor.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                )}
                                            </div>

                                            {/* Actor info */}
                                            <div className="mb-2">
                                                <h3 className="font-medium text-gray-900">{actor?.name}</h3>
                                                <p className="text-sm text-gray-500 capitalize">{actor?.style} • {actor?.emotion}</p>
                                            </div>

                                            {/* Duration info */}
                                            <div className="mt-4 p-2 bg-gray-50 rounded-lg text-sm">
                                                <p className="text-gray-600">
                                                    <span className="font-medium">Video Duration:</span> {actor?.video_duration || 10} seconds
                                                </p>
                                                <p className="text-gray-600 mt-1">
                                                    <span className="font-medium">Max Characters:</span> {maxCharacters}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Voice selection section */}
                                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mt-4">
                                            <h2 className="text-lg font-semibold text-gray-800 mb-3">Voice Selection</h2>

                                            {loadingVoices ? (
                                                <div className="flex justify-center items-center h-24">
                                                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500"></div>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="space-y-4 max-h-60 overflow-y-auto">
                                                        {voices.map(voice => (
                                                            <div
                                                                key={voice.id}
                                                                className={`p-3 border rounded-lg cursor-pointer flex items-center justify-between ${
                                                                    selectedVoice?.id === voice.id
                                                                        ? 'border-purple-500 bg-purple-50'
                                                                        : 'border-gray-200 hover:bg-gray-50'
                                                                }`}
                                                                onClick={() => {
                                                                    setSelectedVoice(voice);
                                                                    // Reset preview when changing voice
                                                                    if (previewUrl) {
                                                                        URL.revokeObjectURL(previewUrl);
                                                                        setPreviewUrl(null);
                                                                        audioRef.pause();
                                                                        audioRef.src = '';
                                                                        setIsPlaying(false);
                                                                    }
                                                                }}
                                                            >
                                                                <div>
                                                                    <div className="font-medium text-gray-900 flex items-center">
                                                                        {voice.name}
                                                                        {voice.is_premium && (
                                                                            <Crown size={14} className="ml-1 text-amber-500" />
                                                                        )}
                                                                    </div>
                                                                    <div className="text-xs text-gray-500">
                                                                        {voice.gender} • {voice.accent}
                                                                    </div>
                                                                </div>
                                                                {selectedVoice?.id === voice.id && (
                                                                    <div className="h-3 w-3 bg-purple-500 rounded-full"></div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>

                                                    {/* Preview controls */}
                                                    <div className="mt-4 flex items-center justify-between">
                                                        <Button
                                                            onClick={generateVoicePreview}
                                                            disabled={!selectedVoice || !script || previewLoading || !isPreviewEnabled}
                                                            className={`px-3 py-2 rounded-lg flex items-center gap-2 ${
                                                                !selectedVoice || !script || previewLoading || !isPreviewEnabled
                                                                    ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                                                    : 'bg-purple-600 text-white hover:bg-purple-700'
                                                            }`}
                                                        >
                                                            {previewLoading ? (
                                                                <>
                                                                    <Loader size={16} className="animate-spin" />
                                                                    Generating...
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <RefreshCw size={16} />
                                                                    Refresh Preview
                                                                </>
                                                            )}
                                                        </Button>

                                                        <div className="flex items-center">
                                                            <Button
                                                                onClick={togglePlayback}
                                                                disabled={(!previewUrl && (!selectedVoice || !script)) || previewLoading || !isPreviewEnabled}
                                                                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                                                                    (!previewUrl && (!selectedVoice || !script)) || previewLoading || !isPreviewEnabled
                                                                        ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                                                        : 'bg-purple-600 text-white hover:bg-purple-700'
                                                                }`}
                                                            >
                                                                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                                                            </Button>

                                                            <Button
                                                                onClick={toggleMute}
                                                                disabled={!previewUrl || !isPreviewEnabled}
                                                                className="ml-2 w-10 h-10 rounded-full flex items-center justify-center bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-50"
                                                            >
                                                                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Script section */}
                                    <div className="md:col-span-2">
                                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                            <h2 className="text-lg font-semibold text-gray-800 mb-3">Write Your Script</h2>

                                            {/* Character counter */}
                                            <div className={`text-right text-sm mb-2 ${
                                                characterCount > maxCharacters ? 'text-red-500' : 'text-gray-500'
                                            }`}>
                                                {characterCount}/{maxCharacters} characters
                                            </div>

                                            {/* Script textarea */}
                                            <textarea
                                                value={script}
                                                onChange={(e) => setScript(e.target.value)}
                                                placeholder="Enter what you want the actor to say..."
                                                className={`w-full h-60 p-3 border rounded-lg focus:ring-2 focus:outline-none resize-none ${
                                                    characterCount > maxCharacters
                                                        ? 'border-red-300 focus:ring-red-500'
                                                        : 'border-gray-300 focus:ring-purple-500'
                                                }`}
                                                disabled={isGenerating}
                                            />

                                            {characterCount > maxCharacters && (
                                                <p className="mt-1 text-sm text-red-500">
                                                    Script is too long! Please reduce by {characterCount - maxCharacters} characters.
                                                </p>
                                            )}

                                            {/* Template suggestions */}
                                            <div className="mt-4">
                                                <h3 className="font-medium text-gray-700 mb-2">Script Templates</h3>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    {scriptTemplates.slice(0, 4).map(template => (
                                                        <div
                                                            key={template.id}
                                                            className="p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50"
                                                            onClick={() => applyTemplate(template.content)}
                                                        >
                                                            <h4 className="font-medium text-gray-800 text-sm">{template.title}</h4>
                                                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                                                                {template.content.substring(0, 100)}...
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Generate button */}
                                            <div className="mt-6">
                                                {isGenerating ? (
                                                    /* Generation progress indicator */
                                                    <div>
                                                        <div className="flex items-center justify-between mb-2">
                                                            <span className="text-sm font-medium text-gray-700">Generating your video...</span>
                                                            <span className="text-sm text-gray-500">{Math.round(generationProgress)}%</span>
                                                        </div>
                                                        <div className="w-full bg-gray-200 rounded-full h-2.5">
                                                            <div
                                                                className="bg-purple-600 h-2.5 rounded-full"
                                                                style={{ width: `${generationProgress}%` }}
                                                            ></div>
                                                        </div>
                                                        <Button
                                                            onClick={cancelGeneration}
                                                            className="mt-4 px-4 py-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 w-full sm:w-auto"
                                                        >
                                                            Cancel Generation
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <Button
                                                            onClick={generateVideo}
                                                            disabled={!selectedVoice || !script || characterCount > maxCharacters || userCredits < creditsRequired}
                                                            className={`px-4 py-3 rounded-lg w-full sm:w-auto ${
                                                                !selectedVoice || !script || characterCount > maxCharacters || userCredits < creditsRequired
                                                                    ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                                                    : 'bg-purple-600 text-white hover:bg-purple-700'
                                                            }`}
                                                        >
                                                            {userCredits < creditsRequired ? 'Not Enough Credits' : 'Generate Talking Actor Video'}
                                                        </Button>

                                                        {userCredits < creditsRequired && (
                                                            <Alert className="mt-4 bg-amber-50 border-amber-200">
                                                                <Info className="h-4 w-4 text-amber-600" />
                                                                <AlertTitle className="text-amber-800">Insufficient Credits</AlertTitle>
                                                                <AlertDescription className="text-amber-700">
                                                                    You need at least {creditsRequired} credits to generate a video. Please purchase more credits.
                                                                </AlertDescription>
                                                            </Alert>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )
                        )}
                    </div>
                </main>
            </div>
        </MBox>
    );
};

export default CustomScriptPage;
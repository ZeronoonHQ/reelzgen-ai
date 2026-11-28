import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box as MBox } from "@mui/joy";
import {
    ChevronRight, ArrowLeft, Home, Play, Pause,
    Save, Crown, Volume2, VolumeX, Loader, RefreshCw,
    Upload, Video, Wand2, Clock, FileVideo
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Sidebar from '../../src/components/Sidebar';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import axios from "axios";
import AssetSelector from '../components/AssetSelector.jsx';
import { API_URL } from '@/config';

// API config

// Logger utility
const logger = {
    info: (message, data) => {
        console.log(`[BROLL VOICEOVER PAGE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[BROLL VOICEOVER PAGE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[BROLL VOICEOVER PAGE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[BROLL VOICEOVER PAGE DEBUG] ${message}`, data || '');
    }
};

const BrollVoiceoverPage = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [loadingVoices, setLoadingVoices] = useState(true);
    const [voices, setVoices] = useState([]);
    const [selectedVoice, setSelectedVoice] = useState(null);
    const [script, setScript] = useState('');
    const [enhancedScript, setEnhancedScript] = useState('');
    const [isEnhancing, setIsEnhancing] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [audioRef] = useState(new Audio());
    const [isMuted, setIsMuted] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generationProgress, setGenerationProgress] = useState(0);
    const [taskId, setTaskId] = useState(null);
    const [finalVideoUrl, setFinalVideoUrl] = useState(null);
    const [showSuccessMessage, setShowSuccessMessage] = useState(false);
    const [characterCount, setCharacterCount] = useState(0);
    const [maxCharacters, setMaxCharacters] = useState(1000);
    const [videoFile, setVideoFile] = useState(null);
    const [videoPreviewUrl, setVideoPreviewUrl] = useState(null);
    const [videoTitle, setVideoTitle] = useState('');
    const [videoUploading, setVideoUploading] = useState(false);
    const [videoDuration, setVideoDuration] = useState(0);
    const progressInterval = useRef(null);
    const statusCheckInterval = useRef(null);
    const [userId, setUserId] = useState('');
    const videoRef = useRef(null);
    const fileInputRef = useRef(null);

    // Asset selector state
    const [assetSelectorOpen, setAssetSelectorOpen] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState(null);

    // Start simulated progress for better UX during processing
    const startProgressSimulation = () => {
        if (progressInterval.current) clearInterval(progressInterval.current);
        setGenerationProgress(5);
        progressInterval.current = setInterval(() => {
            setGenerationProgress(prev => {
                const increment = prev < 30 ? 5 : prev < 60 ? 3 : prev < 80 ? 1 : 0.5;
                const newProgress = Math.min(prev + increment, 90);
                return newProgress;
            });
        }, 3000);
    };

    // Poll for task status
    const startStatusPolling = (id) => {
        if (statusCheckInterval.current) clearInterval(statusCheckInterval.current);
        statusCheckInterval.current = setInterval(async () => {
            try {
                const response = await axios.get(`${API_URL}/broll/status/${id}`, {
                    params: {
                        userId: userId
                    }
                });

                const status = response.data.status;
                logger.info(`Task ${id} status:`, status);

                if (status === 'COMPLETED') {
                    clearInterval(statusCheckInterval.current);
                    clearInterval(progressInterval.current);
                    setGenerationProgress(100);
                    setFinalVideoUrl(response.data.output_video_url);
                    setShowSuccessMessage(true);
                    setIsGenerating(false);
                    toast.success("Video generated successfully!");
                } else if (status === 'FAILED' || status === 'CANCELLED') {
                    clearInterval(statusCheckInterval.current);
                    clearInterval(progressInterval.current);
                    setIsGenerating(false);
                    setGenerationProgress(0);
                    toast.error(`Video generation failed: ${response.data.error_message || 'Unknown error'}`);
                }
            } catch (error) {
                console.error('Error checking task status:', error);
            }
        }, 5000);
    };

    // Cancel video generation
    const cancelGeneration = async () => {
        if (!taskId) return;
        try {
            await axios.post(`${API_URL}/broll/cancel/${taskId}`, {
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

    // View final video
    const viewFinalVideo = () => {
        if (finalVideoUrl) {
            navigate('/videos?highlight=' + taskId);
        }
    };

    // Create new video
    const createNewVideo = () => {
        setScript('');
        setEnhancedScript('');
        setPreviewUrl(null);
        audioRef.pause();
        audioRef.src = '';
        setIsPlaying(false);
        setFinalVideoUrl(null);
        setShowSuccessMessage(false);
        setTaskId(null);
        setGenerationProgress(0);
        setVideoFile(null);
        setVideoPreviewUrl(null);
        setVideoTitle('');
        setSelectedAsset(null);
    };

    // Trigger the file input click event
    const triggerFileInput = () => {
        if (fileInputRef.current) {
            fileInputRef.current.click();
        }
    };

    // Open asset selector modal
    const openAssetSelector = () => {
        setAssetSelectorOpen(true);
    };

    // Handle asset selection from the selector
    const handleAssetSelect = (asset) => {
        logger.info('Asset selected from library', asset);
        setSelectedAsset(asset);
        setVideoFile(null); // Clear any uploaded file
        setVideoPreviewUrl(asset.url);
        setVideoTitle(asset.name.replace(/\.[^/.]+$/, "")); // Remove extension from filename

        // Reset video duration - will be recalculated when video loads
        setVideoDuration(0);
        setMaxCharacters(1000);
    };

    // Fetch auth user
    useEffect(() => {
        logger.info('Fetching user authentication data');
        const fetchUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    logger.info('User authenticated successfully', { userId: user.id });
                    setUserId(user.id);
                    setLoading(false);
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

        return () => {
            audioRef.pause();
            audioRef.src = '';
            if (progressInterval.current) clearInterval(progressInterval.current);
            if (statusCheckInterval.current) clearInterval(statusCheckInterval.current);
        };
    }, [navigate, audioRef]);

    // Fetch voice options
    useEffect(() => {
        const fetchVoices = async () => {
            if (!userId) return;
            try {
                logger.info('Fetching voices');
                setLoadingVoices(true);

                try {
                    const response = await axios.get(`${API_URL}/broll/voices`, {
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

    // Update character count when script changes
    useEffect(() => {
        setCharacterCount(script.length);
    }, [script]);

    // Setup audio handlers
    useEffect(() => {
        audioRef.onplaying = () => setIsPlaying(true);
        audioRef.onpause = () => setIsPlaying(false);
        audioRef.onended = () => setIsPlaying(false);
        audioRef.muted = isMuted;

        return () => {
            audioRef.onplaying = null;
            audioRef.onpause = null;
            audioRef.onended = null;
        };
    }, [audioRef, isMuted]);

    // Handle video upload - Use the app-wide upload route
    const handleVideoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.type.startsWith('video/')) {
            toast.error("Please select a valid video file");
            return;
        }

        if (file.size > 100 * 1024 * 1024) {
            toast.error("Video file size is too large. Please select a file under 100MB.");
            return;
        }

        setVideoUploading(true);
        setVideoFile(file);
        setSelectedAsset(null); // Clear any selected library asset

        // Create a preview URL
        const objectUrl = URL.createObjectURL(file);
        setVideoPreviewUrl(objectUrl);

        // Set a default title from the filename
        const fileName = file.name.replace(/\.[^/.]+$/, "");
        setVideoTitle(fileName);

        // Don't upload immediately, wait for the generate step
        setVideoUploading(false);
    };

    // Handle metadata when video loads
    const handleVideoLoad = () => {
        if (videoRef.current) {
            setVideoDuration(Math.round(videoRef.current.duration));
            const charsPerSecond = 15;
            const calculatedMaxChars = Math.round(videoRef.current.duration) * charsPerSecond;
            setMaxCharacters(calculatedMaxChars);
            logger.info('Video loaded', {
                duration: Math.round(videoRef.current.duration),
                maxChars: calculatedMaxChars
            });
        }
    };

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

            const textToUse = enhancedScript && enhancedScript.trim() !== '' ? enhancedScript : script;

            const response = await axios.post(`${API_URL}/elevenlabs/preview`, {
                userId: userId,
                voiceId: selectedVoice.provider_voice_id,
                text: textToUse,
                stability: selectedVoice.stability || 0.5,
                similarity_boost: selectedVoice.similarity_boost || 0.75
            }, {
                responseType: 'blob'
            });

            const blob = new Blob([response.data], { type: 'audio/mpeg' });
            const url = URL.createObjectURL(blob);

            if (previewUrl) URL.revokeObjectURL(previewUrl);

            setPreviewUrl(url);
            audioRef.src = url;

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

    // Enhance script with AI
    const enhanceScript = async () => {
        if (!script || script.trim() === '') {
            toast.error("Please enter a script to enhance");
            return;
        }

        try {
            setIsEnhancing(true);

            const response = await axios.post(`${API_URL}/broll/enhance-script`, {
                userId: userId,
                script: script,
                duration: videoDuration || 30,
                context: videoTitle || 'video'
            });

            if (response.data && response.data.enhancedScript) {
                setEnhancedScript(response.data.enhancedScript);
                toast.success("Script enhanced successfully");
            } else {
                throw new Error('Invalid response from server');
            }

        } catch (error) {
            console.error('Error enhancing script:', error);
            toast.error("Failed to enhance script. Please try again.");
        } finally {
            setIsEnhancing(false);
        }
    };

    // Generate final video with voiceover
    const generateVideo = async () => {
        // Check if we have a video source (either selected from assets or uploaded)
        if (!videoPreviewUrl) {
            toast.error("Please select a video file or choose one from your assets");
            return;
        }

        if (!selectedVoice || !script || script.trim() === '') {
            toast.error("Please select a voice and enter a script");
            return;
        }

        if (script.length > maxCharacters) {
            toast.error(`Script is too long! Please keep it under ${maxCharacters} characters.`);
            return;
        }

        try {
            setIsGenerating(true);
            setGenerationProgress(5);
            audioRef.pause();
            setIsPlaying(false);

            let videoUrl;

            // If using a selected asset, use its URL directly
            if (selectedAsset) {
                videoUrl = selectedAsset.url;
                logger.info('Using selected asset:', { videoUrl });
            }
            // Otherwise upload the file
            else if (videoFile) {
                // Upload the video file using the app-wide upload route
                const uploadFormData = new FormData();
                uploadFormData.append('file', videoFile);

                const uploadResponse = await axios.post(`${API_URL}/upload`, uploadFormData, {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    },
                    onUploadProgress: (progressEvent) => {
                        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                        logger.info('Upload progress:', percentCompleted);
                    }
                });

                if (!uploadResponse.data || !uploadResponse.data.url) {
                    throw new Error('Failed to upload video');
                }

                videoUrl = uploadResponse.data.url;
                logger.info('Video uploaded successfully', { videoUrl });
            } else {
                throw new Error('No video source found');
            }

            // Use the enhanced script if available, otherwise use the original script
            const textToUse = enhancedScript && enhancedScript.trim() !== '' ? enhancedScript : script;

            // Create the task in the backend
            const response = await axios.post(`${API_URL}/broll/generate`, {
                userId: userId,
                videoUrl: videoUrl,
                title: videoTitle || 'Untitled Broll Video',
                voiceId: selectedVoice.id,
                script: textToUse,
                duration: videoDuration || 30
            });

            if (response.data && response.data.taskId) {
                logger.info('Successfully created broll task', response.data);
                setTaskId(response.data.taskId);
                startStatusPolling(response.data.taskId);
                startProgressSimulation();
                toast.success("Video generation started! This may take a few minutes.");
            } else {
                throw new Error('Invalid response from server');
            }

        } catch (error) {
            console.error('Error generating broll video:', error);
            setIsGenerating(false);
            setGenerationProgress(0);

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
                                    <li><span className="text-gray-800 text-xs font-medium">Broll + Voiceover</span></li>
                                </ol>
                            </nav>
                        </div>

                        <div>
                            <a href="/dashboard" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                <ArrowLeft size={16} className="mr-1" />
                                Back to dashboard
                            </a>
                        </div>

                        {/* Page Header */}
                        <div className="mb-2">
                            <h1 className="text-2xl font-bold text-gray-800">Broll + Voiceover Generator</h1>
                            <p className="text-gray-600 mt-1">Add a professional voiceover to your video content</p>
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
                                    <p className="text-gray-600 mb-6">Your Broll + Voiceover video has been created and is ready to use.</p>

                                    {/* Video preview */}
                                    <div className="max-w-xs mx-auto mb-6">
                                        <div
                                            className="relative w-full pt-[177.78%] bg-gray-100 rounded-lg overflow-hidden">
                                            {finalVideoUrl && (
                                                <video
                                                    src={finalVideoUrl}
                                                    controls
                                                    className="absolute top-0 left-0 w-full h-full object-cover"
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
                                /* Main customization UI */
                                <div className="grid grid-cols-1 md:grid-cols-7 gap-6">
                                    {/* Video upload and preview section */}
                                    <div className="md:col-span-3">
                                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                            <h2 className="text-lg font-semibold text-gray-800 mb-3">Choose Your Video</h2>

                                            {videoPreviewUrl ? (
                                                /* Video preview */
                                                <div className="mb-4">
                                                    <div className="aspect-video bg-gray-100 rounded-lg overflow-hidden">
                                                        <video
                                                            ref={videoRef}
                                                            src={videoPreviewUrl}
                                                            controls
                                                            className="w-full h-full object-cover"
                                                            onLoadedMetadata={handleVideoLoad}
                                                        />
                                                    </div>
                                                    <div className="mt-2">
                                                        <input
                                                            type="text"
                                                            value={videoTitle}
                                                            onChange={(e) => setVideoTitle(e.target.value)}
                                                            placeholder="Enter a title for your video"
                                                            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:outline-none"
                                                        />
                                                    </div>
                                                    <div className="mt-2 flex justify-between items-center">
                                                        <div className="text-sm text-gray-500">
                                                            {videoDuration > 0 ? (
                                                                <span><Clock size={14} className="inline mr-1" /> {Math.floor(videoDuration / 60)}:{String(videoDuration % 60).padStart(2, '0')}</span>
                                                            ) : (
                                                                <span>Processing video...</span>
                                                            )}
                                                        </div>
                                                        <Button
                                                            onClick={() => {
                                                                setVideoFile(null);
                                                                setVideoPreviewUrl(null);
                                                                setVideoTitle('');
                                                                setSelectedAsset(null);
                                                            }}
                                                            className="text-sm text-red-500 hover:text-red-700"
                                                        >
                                                            Remove video
                                                        </Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                /* Upload options */
                                                <div className="mb-4">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        {/* Upload from device */}
                                                        <div
                                                            className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-purple-400 hover:bg-purple-50 transition-colors"
                                                            onClick={triggerFileInput}
                                                        >
                                                            <div className="flex justify-center mb-3">
                                                                <Upload size={36} className="text-purple-500" />
                                                            </div>
                                                            <p className="text-gray-700 font-medium mb-2">Upload from Device</p>
                                                            <p className="text-gray-500 text-xs">MP4, MOV, AVI (max 100MB)</p>
                                                            <input
                                                                type="file"
                                                                id="video-upload"
                                                                ref={fileInputRef}
                                                                className="hidden"
                                                                accept="video/*"
                                                                onChange={handleVideoUpload}
                                                            />
                                                        </div>

                                                        {/* Select from library */}
                                                        <div
                                                            className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-purple-400 hover:bg-purple-50 transition-colors"
                                                            onClick={openAssetSelector}
                                                        >
                                                            <div className="flex justify-center mb-3">
                                                                <FileVideo size={36} className="text-purple-500" />
                                                            </div>
                                                            <p className="text-gray-700 font-medium mb-2">Select from Library</p>
                                                            <p className="text-gray-500 text-xs">Choose from your brand assets</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Voice selection section */}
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
                                                            disabled={!selectedVoice || !script || previewLoading}
                                                            className={`px-3 py-2 rounded-lg flex items-center gap-2 ${
                                                                !selectedVoice || !script || previewLoading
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
                                                                    Preview Voice
                                                                </>
                                                            )}
                                                        </Button>

                                                        <div className="flex items-center">
                                                            <Button
                                                                onClick={togglePlayback}
                                                                disabled={(!previewUrl && (!selectedVoice || !script)) || previewLoading}
                                                                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                                                                    (!previewUrl && (!selectedVoice || !script)) || previewLoading
                                                                        ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                                                        : 'bg-purple-600 text-white hover:bg-purple-700'
                                                                }`}
                                                            >
                                                                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                                                            </Button>

                                                            <Button
                                                                onClick={toggleMute}
                                                                disabled={!previewUrl}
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
                                    <div className="md:col-span-4">
                                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                            <div className="flex justify-between items-center mb-3">
                                                <h2 className="text-lg font-semibold text-gray-800">Write Your Script</h2>
                                                <div className={`text-sm ${
                                                    characterCount > maxCharacters ? 'text-red-500' : 'text-gray-500'
                                                }`}>
                                                    {characterCount}/{maxCharacters} characters
                                                </div>
                                            </div>

                                            {/* Script textarea */}
                                            <textarea
                                                value={script}
                                                onChange={(e) => setScript(e.target.value)}
                                                placeholder="Enter what you want the voiceover to say..."
                                                className={`w-full h-40 p-3 border rounded-lg focus:ring-2 focus:outline-none resize-none ${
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

                                            {/* AI Enhancement Button */}
                                            <div className="mt-4 flex justify-end">
                                                <Button
                                                    onClick={enhanceScript}
                                                    disabled={!script || isEnhancing || isGenerating}
                                                    className={`px-4 py-2 rounded-lg flex items-center gap-2 ${
                                                        !script || isEnhancing || isGenerating
                                                            ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                                                    }`}
                                                >
                                                    {isEnhancing ? (
                                                        <>
                                                            <Loader size={16} className="animate-spin" />
                                                            Enhancing...
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Wand2 size={16} />
                                                            Enhance with AI
                                                        </>
                                                    )}
                                                </Button>
                                            </div>

                                            {/* Enhanced Script */}
                                            {enhancedScript && (
                                                <div className="mt-4">
                                                    <h3 className="font-medium text-gray-700 mb-2">Enhanced Script</h3>
                                                    <div className="p-3 border border-indigo-200 bg-indigo-50 rounded-lg">
                                                        <p className="text-gray-800">{enhancedScript}</p>
                                                    </div>
                                                </div>
                                            )}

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
                                                    <Button
                                                        onClick={generateVideo}
                                                        disabled={!videoPreviewUrl || !selectedVoice || !script || characterCount > maxCharacters}
                                                        className={`px-4 py-3 rounded-lg w-full ${
                                                            !videoPreviewUrl || !selectedVoice || !script || characterCount > maxCharacters
                                                                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                                                : 'bg-purple-600 text-white hover:bg-purple-700'
                                                        }`}
                                                    >
                                                        Generate Broll + Voiceover Video
                                                    </Button>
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

            {/* Asset Selector Modal */}
            {userId && (
                <AssetSelector
                    isOpen={assetSelectorOpen}
                    onClose={() => setAssetSelectorOpen(false)}
                    onSelectAsset={handleAssetSelect}
                    userId={userId}
                    allowedTypes={['video']}
                />
            )}
        </MBox>
    );
};

export default BrollVoiceoverPage;
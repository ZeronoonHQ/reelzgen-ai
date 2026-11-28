import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box as MBox } from "@mui/joy";
import {
    ChevronRight, ArrowLeft, Home, Play, Pause,
    Save, Loader, RefreshCw, Upload, FileVideo, ArrowRight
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
        console.log(`[VIDEO JOINER PAGE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[VIDEO JOINER PAGE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[VIDEO JOINER PAGE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[VIDEO JOINER PAGE DEBUG] ${message}`, data || '');
    }
};

const PortraitVideoJoinerPage = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState('');

    // Video states for first and second videos
    const [firstVideo, setFirstVideo] = useState(null);
    const [secondVideo, setSecondVideo] = useState(null);
    const [firstVideoPreview, setFirstVideoPreview] = useState(null);
    const [secondVideoPreview, setSecondVideoPreview] = useState(null);

    // Processing states
    const [isProcessing, setIsProcessing] = useState(false);
    const [generationProgress, setGenerationProgress] = useState(0);
    const [resultVideo, setResultVideo] = useState(null);
    const [taskId, setTaskId] = useState(null);
    const [showSuccessMessage, setShowSuccessMessage] = useState(false);

    // Transition options
    const [selectedTransition, setSelectedTransition] = useState('none');
    const transitions = [
        { id: 'none', name: 'No Transition' },
        { id: 'fade', name: 'Fade' },
        { id: 'wipe-left', name: 'Wipe Left' },
        { id: 'wipe-right', name: 'Wipe Right' },
        { id: 'dissolve', name: 'Dissolve' },
    ];

    // Asset selector state
    const [showLibrary, setShowLibrary] = useState(false);
    const [activeSlot, setActiveSlot] = useState(null);
    const [selectedAsset1, setSelectedAsset1] = useState(null);
    const [selectedAsset2, setSelectedAsset2] = useState(null);

    // Refs for file inputs
    const firstFileInput = useRef(null);
    const secondFileInput = useRef(null);
    const progressInterval = useRef(null);
    const statusCheckInterval = useRef(null);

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
            if (progressInterval.current) clearInterval(progressInterval.current);
            if (statusCheckInterval.current) clearInterval(statusCheckInterval.current);
        };
    }, [navigate]);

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
                const response = await axios.get(`${API_URL}/video-joiner/status/${id}`, {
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
                    setResultVideo(response.data.output_video_url);
                    setShowSuccessMessage(true);
                    setIsProcessing(false);
                    toast.success("Videos joined successfully!");
                } else if (status === 'FAILED' || status === 'CANCELLED') {
                    clearInterval(statusCheckInterval.current);
                    clearInterval(progressInterval.current);
                    setIsProcessing(false);
                    setGenerationProgress(0);
                    toast.error(`Video joining failed: ${response.data.error_message || 'Unknown error'}`);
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
            await axios.post(`${API_URL}/video-joiner/cancel/${taskId}`, {
                userId: userId
            });
            clearInterval(statusCheckInterval.current);
            clearInterval(progressInterval.current);
            setIsProcessing(false);
            setGenerationProgress(0);
            setTaskId(null);
            toast.info("Video joining cancelled");
        } catch (error) {
            console.error('Error cancelling video joining:', error);
            toast.error("Failed to cancel video joining");
        }
    };

    // View final video
    const viewFinalVideo = () => {
        if (resultVideo) {
            navigate('/videos?highlight=' + taskId);
        }
    };

    // Create new video
    const createNewVideo = () => {
        setFirstVideo(null);
        setSecondVideo(null);
        setFirstVideoPreview(null);
        setSecondVideoPreview(null);
        setResultVideo(null);
        setShowSuccessMessage(false);
        setTaskId(null);
        setGenerationProgress(0);
        setSelectedTransition('none');
        setSelectedAsset1(null);
        setSelectedAsset2(null);
    };

    // Handle file selection
    const handleFileChange = (slot, e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file type and size
        if (!file.type.startsWith('video/')) {
            toast.error("Please select a valid video file");
            return;
        }

        if (file.size > 100 * 1024 * 1024) {
            toast.error("Video file size is too large. Please select a file under 100MB.");
            return;
        }

        // Create a preview URL
        const fileUrl = URL.createObjectURL(file);

        if (slot === 'first') {
            setFirstVideo(file);
            setFirstVideoPreview(fileUrl);
            setSelectedAsset1(null); // Clear any selected asset
        } else {
            setSecondVideo(file);
            setSecondVideoPreview(fileUrl);
            setSelectedAsset2(null); // Clear any selected asset
        }
    };

    // Trigger file input dialog
    const handleUpload = (slot) => {
        setActiveSlot(null);
        if (slot === 'first') {
            firstFileInput.current.click();
        } else {
            secondFileInput.current.click();
        }
    };

    // Open asset library for a specific slot
    const openLibrary = (slot) => {
        setActiveSlot(slot);
        setShowLibrary(true);
    };

    // Select asset from library
    const handleAssetSelect = (asset) => {
        logger.info('Asset selected from library', asset);

        if (activeSlot === 'first') {
            setSelectedAsset1(asset);
            setFirstVideo(null); // Clear any uploaded file
            setFirstVideoPreview(asset.url);
        } else {
            setSelectedAsset2(asset);
            setSecondVideo(null); // Clear any uploaded file
            setSecondVideoPreview(asset.url);
        }

        setShowLibrary(false);
    };

    // Remove a selected video
    const removeVideo = (slot) => {
        if (slot === 'first') {
            setFirstVideo(null);
            setFirstVideoPreview(null);
            setSelectedAsset1(null);
            if (firstFileInput.current) firstFileInput.current.value = '';
        } else {
            setSecondVideo(null);
            setSecondVideoPreview(null);
            setSelectedAsset2(null);
            if (secondFileInput.current) secondFileInput.current.value = '';
        }
    };

    // Process videos with ffmpeg
    const joinVideos = async () => {
        if ((!firstVideo && !selectedAsset1) || (!secondVideo && !selectedAsset2)) {
            toast.error("Please select both videos first");
            return;
        }

        setIsProcessing(true);
        startProgressSimulation();

        try {
            // Prepare form data to send to your backend
            const formData = new FormData();

            // Handle first video
            if (firstVideo instanceof File) {
                // If the first video is a file upload, upload it
                const firstUploadFormData = new FormData();
                firstUploadFormData.append('file', firstVideo);

                const firstUploadResponse = await axios.post(`${API_URL}/upload`, firstUploadFormData, {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    }
                });

                if (!firstUploadResponse.data || !firstUploadResponse.data.url) {
                    throw new Error('Failed to upload first video');
                }

                formData.append('firstVideoUrl', firstUploadResponse.data.url);
            } else if (selectedAsset1) {
                // If using a selected asset, use its URL directly
                formData.append('firstVideoUrl', selectedAsset1.url);
            } else {
                throw new Error('No first video source found');
            }

            // Handle second video
            if (secondVideo instanceof File) {
                // If the second video is a file upload, upload it
                const secondUploadFormData = new FormData();
                secondUploadFormData.append('file', secondVideo);

                const secondUploadResponse = await axios.post(`${API_URL}/upload`, secondUploadFormData, {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    }
                });

                if (!secondUploadResponse.data || !secondUploadResponse.data.url) {
                    throw new Error('Failed to upload second video');
                }

                formData.append('secondVideoUrl', secondUploadResponse.data.url);
            } else if (selectedAsset2) {
                // If using a selected asset, use its URL directly
                formData.append('secondVideoUrl', selectedAsset2.url);
            } else {
                throw new Error('No second video source found');
            }

            // Add transition type
            formData.append('transition', selectedTransition);
            formData.append('userId', userId);

            // Send to your backend endpoint for processing
            const response = await axios.post(`${API_URL}/video-joiner/process`, formData);

            if (response.data && response.data.taskId) {
                logger.info('Successfully created video joining task', response.data);
                setTaskId(response.data.taskId);
                startStatusPolling(response.data.taskId);
                toast.success("Video joining started! This may take a moment.");
            } else {
                throw new Error('Invalid response from server');
            }
        } catch (error) {
            console.error('Error joining videos:', error);
            setIsProcessing(false);
            setGenerationProgress(0);
            clearInterval(progressInterval.current);
            toast.error("Failed to join videos. Please try again.");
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
                                    <li><span className="text-gray-800 text-xs font-medium">Portrait Video Joiner</span></li>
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
                            <h1 className="text-2xl font-bold text-gray-800">Portrait Video Joiner</h1>
                            <p className="text-gray-600 mt-1">Simply join two portrait videos together with optional transitions</p>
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
                                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Videos Joined Successfully!</h2>
                                    <p className="text-gray-600 mb-6">Your portrait videos have been combined and are ready to use.</p>

                                    {/* Video preview */}
                                    <div className="max-w-xs mx-auto mb-6">
                                        <div
                                            className="relative w-full pt-[177.78%] bg-gray-100 rounded-lg overflow-hidden">
                                            {resultVideo && (
                                                <video
                                                    src={resultVideo}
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
                                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-7 gap-8">
                                        {/* First Video */}
                                        <div className="md:col-span-3">
                                            <div className="flex flex-col items-center">
                                                <h2 className="text-lg font-semibold mb-4 text-gray-800">First Video</h2>
                                                <div className="relative w-48 h-80 bg-gray-100 rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center overflow-hidden">
                                                    {firstVideoPreview ? (
                                                        <>
                                                            <video
                                                                src={firstVideoPreview}
                                                                className="w-full h-full object-cover"
                                                                controls
                                                            />
                                                            <button
                                                                onClick={() => removeVideo('first')}
                                                                className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-8 h-8 flex items-center justify-center"
                                                            >
                                                                ×
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <div className="p-4 flex flex-col items-center gap-4">
                                                            <p className="text-gray-500 text-sm text-center">Select your first video</p>
                                                            <button
                                                                onClick={() => handleUpload('first')}
                                                                className="px-3 py-2 bg-indigo-600 text-white text-sm rounded-md hover:bg-indigo-700 flex items-center"
                                                            >
                                                                <Upload size={16} className="mr-2" />
                                                                Upload
                                                            </button>
                                                            <button
                                                                onClick={() => openLibrary('first')}
                                                                className="px-3 py-2 bg-gray-600 text-white text-sm rounded-md hover:bg-gray-700 flex items-center"
                                                            >
                                                                <FileVideo size={16} className="mr-2" />
                                                                Library
                                                            </button>
                                                            <input
                                                                type="file"
                                                                ref={firstFileInput}
                                                                onChange={(e) => handleFileChange('first', e)}
                                                                accept="video/*"
                                                                className="hidden"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Transition Selector */}
                                        <div className="md:col-span-1 flex flex-col items-center justify-center">
                                            <div className="flex flex-col items-center">
                                                <div className="mb-4">
                                                    <ArrowRight size={32} className="text-indigo-500" />
                                                </div>
                                                <select
                                                    value={selectedTransition}
                                                    onChange={(e) => setSelectedTransition(e.target.value)}
                                                    className="px-3 py-2 bg-white border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                                    disabled={isProcessing}
                                                >
                                                    {transitions.map(transition => (
                                                        <option key={transition.id} value={transition.id}>
                                                            {transition.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        {/* Second Video */}
                                        <div className="md:col-span-3">
                                            <div className="flex flex-col items-center">
                                                <h2 className="text-lg font-semibold mb-4 text-gray-800">Second Video</h2>
                                                <div className="relative w-48 h-80 bg-gray-100 rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center overflow-hidden">
                                                    {secondVideoPreview ? (
                                                        <>
                                                            <video
                                                                src={secondVideoPreview}
                                                                className="w-full h-full object-cover"
                                                                controls
                                                            />
                                                            <button
                                                                onClick={() => removeVideo('second')}
                                                                className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-8 h-8 flex items-center justify-center"
                                                            >
                                                                ×
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <div className="p-4 flex flex-col items-center gap-4">
                                                            <p className="text-gray-500 text-sm text-center">Select your second video</p>
                                                            <button
                                                                onClick={() => handleUpload('second')}
                                                                className="px-3 py-2 bg-indigo-600 text-white text-sm rounded-md hover:bg-indigo-700 flex items-center"
                                                            >
                                                                <Upload size={16} className="mr-2" />
                                                                Upload
                                                            </button>
                                                            <button
                                                                onClick={() => openLibrary('second')}
                                                                className="px-3 py-2 bg-gray-600 text-white text-sm rounded-md hover:bg-gray-700 flex items-center"
                                                            >
                                                                <FileVideo size={16} className="mr-2" />
                                                                Library
                                                            </button>
                                                            <input
                                                                type="file"
                                                                ref={secondFileInput}
                                                                onChange={(e) => handleFileChange('second', e)}
                                                                accept="video/*"
                                                                className="hidden"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bottom action area */}
                                    <div className="mt-12 flex justify-center">
                                        {isProcessing ? (
                                            /* Processing indicator */
                                            <div className="w-full max-w-md">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-sm font-medium text-gray-700">Joining your videos...</span>
                                                    <span className="text-sm text-gray-500">{Math.round(generationProgress)}%</span>
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-2.5">
                                                    <div
                                                        className="bg-purple-600 h-2.5 rounded-full"
                                                        style={{ width: `${generationProgress}%` }}
                                                    ></div>
                                                </div>
                                                <div className="mt-4 flex justify-center">
                                                    <Button
                                                        onClick={cancelGeneration}
                                                        className="px-4 py-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200"
                                                    >
                                                        Cancel Process
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <Button
                                                onClick={joinVideos}
                                                disabled={(!firstVideoPreview || !secondVideoPreview)}
                                                className={`px-8 py-3 rounded-lg ${
                                                    (!firstVideoPreview || !secondVideoPreview)
                                                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                                        : 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700'
                                                }`}
                                            >
                                                Join Videos
                                            </Button>
                                        )}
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
                    isOpen={showLibrary}
                    onClose={() => setShowLibrary(false)}
                    onSelectAsset={handleAssetSelect}
                    userId={userId}
                    allowedTypes={['video']}
                />
            )}
        </MBox>
    );
};

export default PortraitVideoJoinerPage;
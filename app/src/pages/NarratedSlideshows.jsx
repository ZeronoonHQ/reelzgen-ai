// src/components/NarratedSlideshow.jsx
// Complete implementation with improved error handling, status updates, and credit system

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../utils/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '@/components/ui/select';
import {
    Progress
} from '@/components/ui/progress';
import {
    Box as MBox
} from '@mui/joy';

import Spinner from '../components/Spinner';
import {
    Home,
    ChevronRight,
    ArrowLeft,
    RefreshCw,
    AlertCircle,
    Zap
} from 'lucide-react';
import { toast } from "sonner";
import Sidebar from '../components/Sidebar';
import { API_URL } from '@/config';

// Create a logger utility for consistent logging
const logger = {
    info: (message, data) => {
        console.log(`[SLIDESHOW INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[SLIDESHOW WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[SLIDESHOW ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[SLIDESHOW DEBUG] ${message}`, data || '');
    }
};

const NarratedSlideshows = () => {
    const navigate = useNavigate();

    const [title, setTitle] = useState('');
    const [prompt, setPrompt] = useState('');
    const [avatarType, setAvatarType] = useState('default');
    const [isLoading, setIsLoading] = useState(false);
    const [slideshows, setSlideshows] = useState([]);
    const [isLoadingSlideshows, setIsLoadingSlideshows] = useState(true);
    const [selectedSlideshow, setSelectedSlideshow] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [userId, setUserId] = useState('');
    const [user, setUser] = useState(null);
    const [progressPolling, setProgressPolling] = useState({});
    const [userCredits, setUserCredits] = useState(null);

    useEffect(() => {
        const fetchUser = async () => {
            try {
                logger.info('Fetching user authentication data');
                const { data: { user } } = await supabase.auth.getUser();

                if (user) {
                    logger.info('User authenticated successfully', { userId: user.id });
                    const id = user.id || '';
                    setUserId(id);
                    setUser(user);
                } else {
                    logger.error("No authenticated user found");
                    toast.error("Authentication required. Please log in again.");
                }
            } catch (error) {
                logger.error("Error fetching user authentication", error);
                toast.error("Failed to retrieve user information");
            }
        };

        fetchUser();
    }, []);

    // Fetch user credits
    useEffect(() => {
        const fetchUserCredits = async () => {
            try {
                if (!userId) {
                    logger.debug('Skipping credit fetch - no userId available');
                    return;
                }

                logger.info('Fetching user credits', { userId });
                const { data: subscriptionData, error: subscriptionError } = await supabase
                    .from('subscriptions')
                    .select('credits')
                    .eq('user_id', userId)
                    .single();

                if (subscriptionError) {
                    logger.error('Error fetching subscription data', subscriptionError);
                    return;
                }

                const credits = subscriptionData.credits || 0;
                logger.info('User credits fetched successfully', { credits });
                setUserCredits(credits);
            } catch (error) {
                logger.error('Error fetching credits', error);
            }
        };

        if (userId) {
            fetchUserCredits();
        }
    }, [userId]);

    useEffect(() => {
        if (user) {
            fetchSlideshows();
        }
    }, [user]);

    // Set up polling for processing slideshows
    useEffect(() => {
        // Clean up previous intervals
        Object.values(progressPolling).forEach(interval => clearInterval(interval));
        const newPolling = {};

        // Set up polling for processing slideshows
        slideshows.forEach(slideshow => {
            if (slideshow.status === 'processing') {
                const intervalId = setInterval(() => checkSlideshowStatus(slideshow.id), 5000);
                newPolling[slideshow.id] = intervalId;
            }
        });

        setProgressPolling(newPolling);

        // Cleanup function
        return () => {
            Object.values(newPolling).forEach(interval => clearInterval(interval));
        };
    }, [slideshows]);

    const fetchSlideshows = async () => {
        try {
            logger.info('Fetching slideshows', { userId: user?.id });
            setIsLoadingSlideshows(true);

            const { data, error } = await supabase
                .from('narrated_slideshows')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });

            if (error) {
                logger.error('Error fetching slideshows', error);
                throw error;
            }

            logger.info(`Slideshows fetched successfully`, { count: data?.length });
            setSlideshows(data || []);
        } catch (error) {
            logger.error('Exception fetching slideshows', error);
            toast.error('Error fetching slideshows');
        } finally {
            setIsLoadingSlideshows(false);
        }
    };

    const checkSlideshowStatus = async (slideshowId) => {
        try {
            const response = await fetch(`${API_URL}/slide/narrated-slideshows/${slideshowId}/status`);
            const data = await response.json();

            // If status changed, refresh the full list
            if (data.status !== 'processing') {
                // Clear the interval for this slideshow
                if (progressPolling[slideshowId]) {
                    clearInterval(progressPolling[slideshowId]);
                    setProgressPolling(prev => {
                        const newPolling = {...prev};
                        delete newPolling[slideshowId];
                        return newPolling;
                    });
                }

                fetchSlideshows();

                // Show toast if completed or failed
                if (data.status === 'completed') {
                    toast.success('Slideshow is ready to view!');
                } else if (data.status === 'failed') {
                    toast.error(`Slideshow creation failed: ${data.error || 'Unknown error'}`);
                }
            } else {
                // Just update the progress without a full refresh
                setSlideshows(prev =>
                    prev.map(show =>
                        show.id === slideshowId
                            ? {
                                ...show,
                                remotion_progress: data.progress || 0,
                                remotion_status: data.remotionStatus
                            }
                            : show
                    )
                );
            }
        } catch (error) {
            logger.error('Error checking slideshow status', { slideshowId, error });
        }
    };

    const handleCreateSlideshow = async (e) => {
        e.preventDefault();

        if (!title.trim() || !prompt.trim()) {
            logger.warn('Missing required fields for slideshow creation');
            toast.error('Please fill all required fields');
            return;
        }

        // Check if user has enough credits
        if (userCredits < 15) {
            logger.warn(`Insufficient credits for slideshow creation`, { userCredits });
            toast.error('You need at least 15 credits to create a narrated slideshow');
            return;
        }

        try {
            logger.info('Processing slideshow creation request', {
                title,
                avatarType,
                userId: user?.id
            });
            setIsLoading(true);

            const response = await fetch(`${API_URL}/slide/narrated-slideshows`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    title,
                    prompt,
                    userId: user.id,
                    avatarType,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to create slideshow');
            }

            // Update user credits
            logger.info('Updating user credits', { currentCredits: userCredits, newCredits: userCredits - 15 });
            const { error: creditsError } = await supabase
                .from('subscriptions')
                .update({ credits: userCredits - 15 })
                .eq('user_id', userId);

            if (creditsError) {
                logger.error('Error updating credits', creditsError);
                toast.error('Failed to update credits, but slideshow creation was started');
            } else {
                // Update local state
                setUserCredits(userCredits - 15);
            }

            logger.info('Slideshow creation started successfully');
            toast.success('Slideshow creation started. Your slideshow is being generated. This may take a few minutes.');

            // Reset form
            setTitle('');
            setPrompt('');
            setAvatarType('default');

            // Refresh the list
            fetchSlideshows();
        } catch (error) {
            logger.error('Error creating slideshow', error);
            toast.error(error.message || 'Error creating slideshow');
        } finally {
            setIsLoading(false);
        }
    };

    const handleViewSlideshow = (slideshow) => {
        logger.debug('Viewing slideshow', { slideshowId: slideshow.id });
        setSelectedSlideshow(slideshow);
        setIsModalOpen(true);
    };

    const handleRefresh = () => {
        logger.info('Manual refresh requested');
        fetchSlideshows();
    };

    // Helper function to get status badge color
    const getStatusColorClass = (status) => {
        switch (status) {
            case 'completed':
                return 'bg-green-100 text-green-800';
            case 'processing':
                return 'bg-blue-100 text-blue-800';
            case 'failed':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    // Format the duration in minutes and seconds
    const formatDuration = (seconds) => {
        if (!seconds) return 'N/A';
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    };

    return (
        <MBox sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>
            {/* Sidebar: Visible only on small and larger screens */}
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
                                    <li><span className="text-gray-800 text-xs font-medium">Narrated Slideshows</span></li>
                                </ol>
                            </nav>
                        </div>
                        <div>
                            <a href="/dashboard" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                <ArrowLeft size={16} className="mr-1" />
                                Back to dashboard
                            </a>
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
                                        <span className="text-purple-700 font-medium">15 credits</span> needed for narrated slideshow
                                    </div>
                                    <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                                </div>
                            </div>
                        </div>

                        {/* Page Header */}
                        <div className="flex justify-between items-center">
                            <h1 className="text-2xl font-bold">Narrated Slideshows</h1>
                        </div>

                        {/* Create New Slideshow */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                            <h2 className="text-lg font-semibold mb-4">Create New Slideshow</h2>

                            <form onSubmit={handleCreateSlideshow}>
                                <div className="space-y-4">
                                    <div>
                                        <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
                                            Title
                                        </label>
                                        <Input
                                            id="title"
                                            value={title}
                                            onChange={(e) => setTitle(e.target.value)}
                                            placeholder="Enter slideshow title"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label htmlFor="prompt" className="block text-sm font-medium text-gray-700 mb-1">
                                            Prompt
                                        </label>
                                        <Textarea
                                            id="prompt"
                                            value={prompt}
                                            onChange={(e) => setPrompt(e.target.value)}
                                            placeholder="Describe what you want in your slideshow (topic, style, purpose, etc.)"
                                            rows={4}
                                            required
                                        />
                                    </div>

                                    {/*<div>*/}
                                    {/*    <label htmlFor="avatarType" className="block text-sm font-medium text-gray-700 mb-1">*/}
                                    {/*        Avatar Style*/}
                                    {/*    </label>*/}
                                    {/*    <Select*/}
                                    {/*        value={avatarType}*/}
                                    {/*        onValueChange={(value) => setAvatarType(value)}*/}
                                    {/*    >*/}
                                    {/*        <SelectTrigger>*/}
                                    {/*            <SelectValue placeholder="Select avatar style" />*/}
                                    {/*        </SelectTrigger>*/}
                                    {/*        <SelectContent>*/}
                                    {/*            <SelectItem value="default">Default Male</SelectItem>*/}
                                    {/*            <SelectItem value="female">Default Female</SelectItem>*/}
                                    {/*        </SelectContent>*/}
                                    {/*    </Select>*/}
                                    {/*</div>*/}

                                    <Button
                                        type="submit"
                                        className="w-full"
                                        disabled={isLoading || userCredits < 15}
                                    >
                                        {isLoading ? (
                                            <span className="flex items-center">
                                                <Spinner size="sm" className="mr-2" />
                                                Creating...
                                            </span>
                                        ) : userCredits < 15 ?
                                            'Insufficient Credits' :
                                            'Create Slideshow (15 Credits)'}
                                    </Button>
                                </div>
                            </form>
                        </div>

                        {/* Your Slideshows */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-lg font-semibold">Your Slideshows</h2>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleRefresh}
                                    className="flex items-center"
                                >
                                    <RefreshCw size={14} className="mr-2" />
                                    Refresh
                                </Button>
                            </div>

                            {isLoadingSlideshows ? (
                                <div className="flex justify-center items-center py-12">
                                    <Spinner size="md" />
                                    <span className="ml-3 text-gray-600">Loading your slideshows...</span>
                                </div>
                            ) : slideshows.length === 0 ? (
                                <div className="text-center py-12 border border-dashed border-gray-200 rounded-lg">
                                    <p className="text-gray-700 font-medium">You don't have any slideshows yet</p>
                                    <p className="text-gray-500 mt-2">Create your first slideshow to see it here!</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {slideshows.map((slideshow) => (
                                        <Card key={slideshow.id} className="overflow-hidden">
                                            <div className="relative">
                                                {slideshow.output_url ? (
                                                    <div className="relative h-48 w-full">
                                                        <img
                                                            src={`${slideshow.output_url}?t=${new Date().getTime()}`}
                                                            alt={slideshow.title}
                                                            className="h-48 w-full object-cover"
                                                            onError={(e) => {
                                                                logger.error('Image loading error', {
                                                                    slideshowId: slideshow.id,
                                                                    src: slideshow.output_url
                                                                });
                                                                e.target.src = "https://via.placeholder.com/400x225?text=Preview+Unavailable";
                                                            }}
                                                        />
                                                        <div className="absolute inset-0 flex items-center justify-center">
                                                            <div className="bg-black bg-opacity-40 rounded-full p-2">
                                                                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="white">
                                                                    <path d="M8 5v14l11-7z" />
                                                                </svg>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="h-48 w-full bg-gray-100 flex items-center justify-center flex-col">
                                                        {slideshow.status === 'processing' ? (
                                                            <>
                                                                <Spinner size="lg" className="mb-3" />
                                                                <div className="w-3/4 mt-2">
                                                                    <Progress
                                                                        value={slideshow.remotion_progress * 100 || 0}
                                                                        className="h-2"
                                                                    />
                                                                    <p className="text-xs text-gray-500 mt-1 text-center">
                                                                        {slideshow.remotion_status === 'rendering'
                                                                            ? `Rendering: ${Math.round(slideshow.remotion_progress * 100)}% |  (approx ~6min)`
                                                                            : 'Preparing assets... |  (approx ~6min)'}
                                                                    </p>
                                                                </div>
                                                            </>
                                                        ) : slideshow.status === 'failed' ? (
                                                            <>
                                                                <AlertCircle size={32} className="text-red-500 mb-2" />
                                                                <p className="text-red-500 text-xs px-4 text-center">Processing failed</p>
                                                            </>
                                                        ) : (
                                                            <p className="text-gray-500">No preview available</p>
                                                        )}
                                                    </div>
                                                )}
                                                <div className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-medium ${getStatusColorClass(slideshow.status)}`}>
                                                    {slideshow.status}
                                                </div>
                                            </div>

                                            <CardContent className="p-4">
                                                <h3 className="font-medium text-lg mb-2 truncate">{slideshow.title}</h3>
                                                <p className="text-gray-600 text-sm line-clamp-2 mb-4">{slideshow.prompt}</p>
                                                <div className="flex justify-between text-xs text-gray-500">
                                                    <span>Created: {new Date(slideshow.created_at).toLocaleDateString()}</span>
                                                    {slideshow.duration && (
                                                        <span>Duration: {formatDuration(slideshow.duration)}</span>
                                                    )}
                                                </div>

                                                {slideshow.error_message && slideshow.status === 'failed' && (
                                                    <div className="mt-3 p-2 bg-red-50 text-red-700 text-xs rounded">
                                                        Error: {slideshow.error_message}
                                                    </div>
                                                )}
                                            </CardContent>

                                            <CardFooter className="pt-0 pb-4 px-4">
                                                <Button
                                                    className="w-full"
                                                    disabled={slideshow.status !== 'completed'}
                                                    onClick={() => handleViewSlideshow(slideshow)}
                                                >
                                                    {slideshow.status === 'completed' ? 'View Slideshow' : 'Processing...'}
                                                </Button>
                                            </CardFooter>
                                        </Card>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>

            {/* Video Player Modal */}
            {isModalOpen && selectedSlideshow && (
                <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-lg max-w-4xl w-full mx-4">
                        <div className="p-4 border-b flex justify-between items-center">
                            <h3 className="font-semibold text-lg">{selectedSlideshow?.title}</h3>
                            <button
                                className="text-gray-500 hover:text-gray-700"
                                onClick={() => setIsModalOpen(false)}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                        <div className="p-6">
                            {selectedSlideshow?.output_url && (
                                <div>
                                    <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                                        <video
                                            controls
                                            autoPlay
                                            playsInline
                                            width="100%"
                                            poster={`${selectedSlideshow.output_url}?t=${new Date().getTime()}`}
                                            className="w-full h-full"
                                            key={`video-${selectedSlideshow.id}`} // Force component re-render for each video
                                        >
                                            <source src={`${selectedSlideshow.output_url}?t=${new Date().getTime()}`} type="video/mp4" />
                                            Your browser does not support the video tag.
                                        </video>
                                    </div>

                                    <div className="flex justify-between mt-4 text-sm text-gray-500">
                                        <span>Duration: {formatDuration(selectedSlideshow.duration)}</span>
                                        <span>Created: {new Date(selectedSlideshow.created_at).toLocaleDateString()}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="p-4 border-t flex justify-end">
                            <Button onClick={() => setIsModalOpen(false)}>Close</Button>
                        </div>
                    </div>
                </div>
            )}
        </MBox>
    );
};

export default NarratedSlideshows;
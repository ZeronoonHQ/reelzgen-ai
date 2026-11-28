import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from "react-router-dom";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Box as MBox } from "@mui/joy";
import AIHookGenerator from '../components/AIHookGenerator'; // Import the new component

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '@/components/ui/select';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger
} from '@/components/ui/tabs';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import {
    Home,
    ChevronRight,
    ArrowLeft,
    Plus,
    Type,
    Layout,
    Save,
    Zap
} from 'lucide-react';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import { API_URL } from '@/config';

// Create a logger utility for consistent logging
const logger = {
    info: (message, data) => {
        console.log(`[UGC INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[UGC WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[UGC ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[UGC DEBUG] ${message}`, data || '');
    }
};

const UGCCreationPage = () => {
    logger.info('Component rendering initiated');
    const router = useNavigate();
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState('');
    const [userCredits, setUserCredits] = useState(null);
    const videoRef = useRef(null);

    // UGC creation states
    const [hook, setHook] = useState('POV: You were made to go viral.');
    const [selectedAvatar, setSelectedAvatar] = useState(null);
    const [templates, setTemplates] = useState([]);
    const [userCreators, setUserCreators] = useState([]);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [textPosition, setTextPosition] = useState('bottom'); // top, middle, bottom
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [activeTab, setActiveTab] = useState('templates');

    // Fetch user and authentication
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

    // Fetch templates and user creators
    useEffect(() => {
        if (userId) {
            logger.info('UserId available, fetching templates and creators', { userId });
            fetchTemplates();
            fetchUserCreators();
        }
    }, [userId]);

    // Play video when avatar is selected
    useEffect(() => {
        if (videoRef.current && selectedAvatar) {
            logger.debug('Attempting to play avatar video', {
                avatarId: selectedAvatar.id,
                videoSrc: selectedAvatar.video_url
            });

            videoRef.current.play().catch(error => {
                logger.error("Error playing video", error);
            });
        }
    }, [selectedAvatar]);

    const fetchTemplates = async () => {
        logger.info('Fetching UGC templates');
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('ugc_templates')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) {
                logger.error('Error fetching templates', error);
                toast.error('Failed to load templates');
                return;
            }

            logger.info(`Templates fetched successfully`, { count: data?.length });
            setTemplates(data || []);

            // Select first template by default
            if (data && data.length > 0 && !selectedTemplate) {
                logger.debug('Setting default template and avatar', { templateId: data[0].id });
                setSelectedTemplate(data[0]);
                setSelectedAvatar(data[0]);
            }
        } catch (error) {
            logger.error('Exception fetching templates', error);
            toast.error('Failed to load templates');
        } finally {
            setLoading(false);
        }
    };

    const fetchUserCreators = async () => {
        logger.info('Fetching user creators', { userId });
        try {
            const { data, error } = await supabase
                .from('creators')
                .select(`
                    *,
                    ai_models(*)
                `)
                .eq('user_id', userId)
                .order('created_at', { ascending: false });

            if (error) {
                logger.error('Error fetching creators', error);
                toast.error('Failed to load your creators');
                return;
            }

            logger.info(`User creators fetched successfully`, { count: data?.length });
            setUserCreators(data || []);
        } catch (error) {
            logger.error('Exception fetching creators', error);
            toast.error('Failed to load your creators');
        }
    };

    const handleSaveUGC = async () => {
        logger.info('Save UGC initiated', {
            hook,
            selectedAvatarId: selectedAvatar?.id,
            textPosition,
            activeTab
        });

        if (!hook || !selectedAvatar) {
            logger.warn('Missing required fields for UGC creation');
            toast.error('Please fill in all required fields');
            return;
        }

        if (userCredits < 3) {
            logger.warn(`Insufficient credits for UGC creation`, { userCredits });
            toast.error('You need at least 3 credits to create a UGC video');
            return;
        }

        try {
            setLoading(true);
            logger.info('Processing UGC creation request');

            // Determine the correct ID based on the active tab
            let creatorId = null;
            let templateId = null;

            if (activeTab === 'templates') {
                // When using a template, set template_id but leave creator_id as null
                templateId = selectedAvatar.id;
                logger.debug('Using template for UGC', { templateId });
            } else {
                // When using user's creator, set creator_id
                creatorId = selectedAvatar.id;
                logger.debug('Using user creator for UGC', { creatorId });
            }

            // Create the UGC video record
            logger.info('Creating UGC video record in database');
            const { data, error } = await supabase
                .from('ugc_videos')
                .insert([
                    {
                        user_id: userId,
                        hook_text: hook,
                        creator_id: creatorId,
                        text_position: textPosition,
                        template_id: templateId,
                        status: 'processing', // Initial status
                    }
                ])
                .select();

            if (error) {
                logger.error('Error creating UGC video record', error);
                toast.error('Failed to create UGC video');
                return;
            }

            const videoId = data[0].id;
            logger.info('UGC video record created successfully', { videoId });

            // Update user credits
            logger.info('Updating user credits', { currentCredits: userCredits, newCredits: userCredits - 3 });
            const { error: creditsError } = await supabase
                .from('subscriptions')
                .update({ credits: userCredits - 3 })
                .eq('user_id', userId);

            if (creditsError) {
                logger.error('Error updating credits', creditsError);
                toast.error('Failed to update credits');
                return;
            }

            // Get the current session to include the auth token
            logger.info('Getting auth session for API call');
            const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

            if (sessionError) {
                logger.error('Error getting session', sessionError);
                toast.error('Authentication error');
                return;
            }

            // Trigger the render process via API
            logger.info('Triggering render process via API', { videoId, userId });

            // Log request details before making the API call
            logger.debug('API request details', {
                url: `${API_URL}/trigger-render`,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${sessionData.session.access_token.substring(0, 10)}...`, // Log partial token for security
                },
                body: {
                    videoId: videoId,
                    userId: userId,
                }
            });

            const response = await fetch(`${API_URL}/trigger-render`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${sessionData.session.access_token}`,
                },
                body: JSON.stringify({
                    videoId: videoId,
                    userId: userId,
                }),
            });

            if (!response.ok) {
                const responseText = await response.text();
                logger.error('Error triggering render', {
                    status: response.status,
                    statusText: response.statusText,
                    responseText
                });
                toast.error('Video created but render could not be started');
            } else {
                const responseData = await response.json().catch(() => null);
                logger.info('Render triggered successfully', responseData || { status: 'OK' });
            }

            toast.success('UGC video creation started successfully');
            logger.info('Redirecting to videos page');
            router('/videos');
        } catch (error) {
            logger.error('Exception during UGC creation process', error);
            toast.error('Something went wrong while creating the UGC video');
        } finally {
            setLoading(false);
        }
    };

    const handleAvatarSelection = (item) => {
        logger.debug('Avatar selected', {
            avatarId: item.id,
            type: activeTab === 'templates' ? 'template' : 'creator'
        });
        setSelectedAvatar(item);
    };

    const renderAvatarGrid = () => {
        const avatarsToDisplay = activeTab === 'templates' ? templates : userCreators;
        logger.debug('Rendering avatar grid', {
            activeTab,
            count: avatarsToDisplay.length
        });

        return (
            <div className="grid grid-cols-5 gap-3">
                {avatarsToDisplay.map((item) => (
                    <div
                        key={item.id}
                        className={`cursor-pointer rounded-lg overflow-hidden border-2 ${selectedAvatar?.id === item.id ? 'border-blue-500' : 'border-transparent'}`}
                        onClick={() => handleAvatarSelection(item)}
                    >
                        <div className="aspect-square relative">
                            {/* Check for video URL in either templates or creators */}
                            {((activeTab === 'templates' && item.video_url) ||
                                (activeTab === 'myUGC' && item.video_url)) ? (
                                <video
                                    src={item.video_url}
                                    className="w-full h-full object-cover"
                                    muted
                                    loop
                                    playsInline
                                    onMouseOver={(e) => {
                                        logger.debug('Video hover play', { avatarId: item.id });
                                        e.target.play().catch(err => logger.error('Error playing video on hover', err));
                                    }}
                                    onMouseOut={(e) => {
                                        logger.debug('Video hover pause', { avatarId: item.id });
                                        e.target.pause();
                                    }}
                                    poster={item.thumbnail_url}
                                    onError={(e) => logger.error('Video loading error', {
                                        avatarId: item.id,
                                        src: item.video_url,
                                        error: e.target.error
                                    })}
                                />
                            ) : (
                                <img
                                    src={activeTab === 'templates' ? item.thumbnail_url : item.thumbnail_url || item.ai_models?.image_url}
                                    alt={item.name}
                                    className="w-full h-full object-cover"
                                    onError={(e) => logger.error('Image loading error', {
                                        avatarId: item.id,
                                        src: activeTab === 'templates' ? item.thumbnail_url : item.thumbnail_url || item.ai_models?.image_url
                                    })}
                                />
                            )}
                        </div>
                    </div>
                ))}
            </div>
        );
    };


    const renderSkeletonLoader = () => {
        logger.debug('Rendering skeleton loader');
        return (
            <div className="grid grid-cols-5 gap-3">
                {Array(10).fill().map((_, i) => (
                    <Skeleton key={i} className="aspect-square rounded-lg" />
                ))}
            </div>
        );
    };

    const renderPagination = () => {
        logger.debug('Rendering pagination', { currentPage, totalPages });
        return (
            <div className="flex items-center justify-between mt-4">
                <button
                    className="p-1 rounded-full disabled:opacity-50"
                    disabled={currentPage === 1}
                    onClick={() => {
                        const newPage = Math.max(currentPage - 1, 1);
                        logger.debug('Pagination previous clicked', { from: currentPage, to: newPage });
                        setCurrentPage(newPage);
                    }}
                >
                    <ChevronRight className="transform rotate-180" size={20} />
                </button>
                <span className="text-sm">
                    {currentPage}/{totalPages}
                </span>
                <button
                    className="p-1 rounded-full disabled:opacity-50"
                    disabled={currentPage === totalPages}
                    onClick={() => {
                        const newPage = Math.min(currentPage + 1, totalPages);
                        logger.debug('Pagination next clicked', { from: currentPage, to: newPage });
                        setCurrentPage(newPage);
                    }}
                >
                    <ChevronRight size={20} />
                </button>
            </div>
        );
    };

    // Log component state on major state changes
    useEffect(() => {
        logger.debug('Component state updated', {
            userId,
            userCredits,
            selectedAvatarId: selectedAvatar?.id,
            templatesCount: templates.length,
            creatorsCount: userCreators.length,
            activeTab,
            textPosition,
            loading
        });
    }, [userId, userCredits, selectedAvatar, templates, userCreators, activeTab, textPosition, loading]);

    return (
        <MBox sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>

            {/* Sidebar: Visible only on small and larger screens */}
            <MBox
                sx={{
                    display: {xs: "none", sm: "block"},
                    width: "auto", // Adjust width dynamically
                }}
            >
                <Sidebar/>
            </MBox>

            <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
                {/*<Header />*/}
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
                                    <li><span className="text-gray-800 text-xs font-medium">Create UGC</span></li>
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
                                        <span className="text-purple-700 font-medium">3 credits</span> needed for UGC video
                                    </div>
                                    <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                                </div>
                            </div>
                        </div>

                        {/* Page Header */}
                        <div className="flex justify-between items-center">
                            <h1 className="text-2xl font-bold">Create UGC</h1>
                        </div>

                        {/* UGC Creation Workspace */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Left Side - Content Configuration (2/3 columns) */}
                            <div className="lg:col-span-2 space-y-6">
                                {/* Step 1: Hook */}
                                <div className="bg-white p-6 rounded-xl shadow-sm">
                                    <h2 className="text-lg font-semibold mb-4 flex items-center">
                                        <span className="bg-gray-100 rounded-full w-6 h-6 flex items-center justify-center text-sm mr-2">1</span>
                                        Hook
                                    </h2>
                                    <div className="flex">
                                        <AIHookGenerator
                                            value={hook}
                                            onChange={(newHook) => {
                                                logger.debug('Hook text changed', { text: newHook });
                                                setHook(newHook);
                                            }}
                                            logger={logger}
                                        />
                                    </div>
                                </div>

                                {/* Step 2: AI Avatar */}
                                <div className="bg-white p-6 rounded-xl shadow-sm">
                                    <h2 className="text-lg font-semibold mb-4 flex items-center">
                                        <span className="bg-gray-100 rounded-full w-6 h-6 flex items-center justify-center text-sm mr-2">2</span>
                                        AI Avatar
                                    </h2>

                                    <Tabs defaultValue="templates" onValueChange={(value) => {
                                        logger.debug('Tab changed', { from: activeTab, to: value });
                                        setActiveTab(value);
                                    }} className="w-full">
                                        <TabsList className="grid w-full grid-cols-2 mb-4">
                                            <TabsTrigger value="templates">Templates</TabsTrigger>
                                            <TabsTrigger value="myUGC">My Creators</TabsTrigger>
                                        </TabsList>

                                        <TabsContent value="templates" className="mt-0">
                                            {loading ? renderSkeletonLoader() : renderAvatarGrid()}
                                            {renderPagination()}
                                        </TabsContent>

                                        <TabsContent value="myUGC" className="mt-0">
                                            {userCreators.length === 0 ? (
                                                <div className="text-center py-8">
                                                    <p className="text-gray-500 mb-4">You don't have any custom creators yet</p>
                                                    <Button onClick={() => {
                                                        logger.info('Navigating to video model creation');
                                                        router('/video-model');
                                                    }}>
                                                        <Plus size={16} className="mr-2" />
                                                        Create a Custom Avatar
                                                    </Button>
                                                </div>
                                            ) : (
                                                renderAvatarGrid()
                                            )}
                                        </TabsContent>
                                    </Tabs>
                                </div>

                                {/* Step 3: Text Position */}
                                <div className="bg-white p-6 rounded-xl shadow-sm">
                                    <h2 className="text-lg font-semibold mb-4 flex items-center">
                                        <span className="bg-gray-100 rounded-full w-6 h-6 flex items-center justify-center text-sm mr-2">3</span>
                                        Text Position
                                    </h2>
                                    <div className="grid grid-cols-3 gap-3">
                                        {['top', 'middle', 'bottom'].map((position) => (
                                            <div
                                                key={position}
                                                className={`cursor-pointer border rounded-lg p-4 flex flex-col items-center ${textPosition === position ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
                                                onClick={() => {
                                                    logger.debug('Text position changed', { from: textPosition, to: position });
                                                    setTextPosition(position);
                                                }}
                                            >
                                                <Layout size={20} className={textPosition === position ? 'text-blue-500' : 'text-gray-400'} />
                                                <span className="mt-2 capitalize">{position}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Save Button */}
                                <Button
                                    className="w-full py-6 text-lg"
                                    onClick={() => {
                                        logger.info('Save button clicked');
                                        handleSaveUGC();
                                    }}
                                    disabled={!hook || !selectedAvatar || userCredits < 3 || loading}
                                >
                                    <Save size={18} className="mr-2" />
                                    Create UGC Video {loading && '...'}
                                </Button>
                            </div>

                            {/* Right Side - Preview (1/3 column) */}
                            <div className="bg-white p-4 rounded-xl shadow-sm flex flex-col items-center">
                                <h2 className="text-lg font-semibold mb-4 self-start">Preview</h2>

                                {/* Phone-style container for video preview */}
                                <div className="relative max-w-xs mx-auto">
                                    <div className="bg-black rounded-2xl overflow-hidden relative aspect-[9/16] w-full shadow-lg">
                                        {selectedAvatar ? (
                                            <>
                                                {/* Video preview */}
                                                {((activeTab === 'templates' && selectedAvatar.video_url) ||
                                                    (activeTab === 'myUGC' && selectedAvatar.video_url)) ? (
                                                    <video
                                                        ref={videoRef}
                                                        src={selectedAvatar.video_url}
                                                        className="w-full h-full object-cover"
                                                        autoPlay
                                                        muted
                                                        loop
                                                        playsInline
                                                        onError={(e) => logger.error('Preview video error', {
                                                            error: e.target.error,
                                                            src: selectedAvatar.video_url
                                                        })}
                                                        onPlay={() => logger.debug('Preview video started playing')}
                                                    />
                                                ) : (
                                                    <img
                                                        src={activeTab === 'templates' ? selectedAvatar.thumbnail_url : selectedAvatar.thumbnail_url || selectedAvatar.ai_models?.image_url}
                                                        alt="Preview"
                                                        className="w-full h-full object-cover"
                                                        onError={(e) => logger.error('Preview image error', {
                                                            src: activeTab === 'templates' ? selectedAvatar.thumbnail_url : selectedAvatar.thumbnail_url || selectedAvatar.ai_models?.image_url
                                                        })}
                                                        onLoad={() => logger.debug('Preview image loaded successfully')}
                                                    />
                                                )}

                                                {/* Text overlay with TikTok style */}
                                                {hook && (
                                                    <div className={`absolute left-0 right-0 px-4 text-center
                                                    ${textPosition === 'top' ? 'top-6' :
                                                        textPosition === 'middle' ? 'top-1/2 transform -translate-y-1/2' :
                                                            'bottom-10'}`}>
                                                        <p className="text-2xl md:text-3xl font-bold text-white"
                                                           style={{
                                                               textShadow: '2px 2px 4px rgba(0,0,0,0.8), -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000',
                                                               letterSpacing: '0.5px'
                                                           }}>
                                                            {hook}
                                                        </p>
                                                    </div>
                                                )}
                                            </>

                                        ) : (
                                            <div className="flex items-center justify-center h-full">
                                                <p className="text-gray-400">Select an avatar to see preview</p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Phone-style notch */}
                                    <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-1/3 h-6 bg-black rounded-b-xl"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </MBox>
    );
};

export default UGCCreationPage;
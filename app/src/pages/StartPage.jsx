import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { Box as MBox } from "@mui/joy";
import { Play, ChevronRight, ArrowLeft, Home, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import Sidebar from '../components/Sidebar';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import { DEMO_MEDIA_URL, SUPABASE_PUBLIC_STORAGE_URL } from '@/config';

// Logger utility from the original UGCCreationPage
const logger = {
    info: (message, data) => {
        console.log(`[START PAGE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[START PAGE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[START PAGE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[START PAGE DEBUG] ${message}`, data || '');
    }
};

const StartPage = () => {
    const router = useNavigate();
    const [userId, setUserId] = useState('');
    const [userCredits, setUserCredits] = useState(null);
    const [videoOptions, setVideoOptions] = useState([
        {
            id: 'product-actor-ugc',
            name: 'Product Actor',
            description: 'Create videos of your AI model holding and showcasing your product with natural speech and movements.',
            image: '/images/product-actor-preview.jpg',
            video: `${SUPABASE_PUBLIC_STORAGE_URL}/mybucket//cd19-21de-4f6a-9503-179503e465d5%20(online-video-cutter.com).mp4`,
            route: '/hold-product',
            creditCost: 15,
            isNew: true,
            isFeatured: true
        },
        {
            id: 'broll-voiceover',
            name: 'Broll + Voiceover',
            description: 'Add professional AI-generated voiceovers to your existing video content for a polished result.',
            image: '/images/broll-voiceover-preview.jpg',
            video: 'https://videos.pexels.com/video-files/8776998/8776998-sd_360_640_25fps.mp4',
            route: '/broll-voiceover',
            creditCost: 5,
            isNew: true,
            isPopular: true
        },
        {
            id: 'viral-text-ugc',
            name: 'Viral Text UGC',
            description: 'Short-form videos with engaging text overlays that grab attention and drive engagement.',
            image: '/images/viral-text-preview.jpg',
            video: `${DEMO_MEDIA_URL}/renders/4kmsj7ep8d/out.mp4`,
            route: '/create',
            creditCost: 3,
            isPopular: true
        },
        {
            id: 'talking-avatar',
            name: 'AI Talking Avatar',
            description: 'Create personalized talking avatar videos with natural movements and expressions for engaging content.',
            image: '/images/viral-text-preview.jpg',
            video: `${SUPABASE_PUBLIC_STORAGE_URL}/actors/Videos/IMG_0547%20(online-video-cutter.com).mp4`,
            route: '/actors',
            creditCost: 10,
            isPopular: true
        },
        {
            id: 'narrated-slide-ugc',
            name: 'Narrated Slide UGC',
            description: 'Voice-over videos with dynamic slide transitions perfect for educational and explainer content.',
            image: '/images/narrated-slide-preview.jpg',
            video: `${DEMO_MEDIA_URL}/renders/0eakkd19wd/slideshow-e7637f50-b9db-4097-b18e-c89219207a96.mp4`,
            route: '/slideshows',
            creditCost: 15,
            isNew: true
        },
    ]);

    // Fetch user authentication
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
                    router('/login');
                }
            } catch (error) {
                logger.error("Error fetching user authentication", error);
                toast.error("Failed to retrieve user information");
            }
        };

        fetchUser();
    }, [router]);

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

    const handleVideoOptionClick = (option) => {
        logger.info('Video option selected', { optionId: option.id, route: option.route });

        // if (userCredits < option.creditCost) {
        //     logger.warn(`Insufficient credits for video creation`, {
        //         userCredits,
        //         requiredCredits: option.creditCost
        //     });
        //     toast.error(`You need at least ${option.creditCost} credits to create this type of video.`);
        //     return;
        // }

        router(option.route);
    };

    const [hoveredOption, setHoveredOption] = useState(null);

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
                                    <li><span className="text-gray-800 text-xs font-medium">Create New Video</span></li>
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
                                    <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                                </div>
                            </div>
                        </div>

                        {/* Page Header */}
                        <div className="mb-2">
                            <h1 className="text-2xl font-bold">Create New Video</h1>
                            <p className="text-gray-600 mt-1">Select the type of video you want to create</p>
                        </div>

                        {/* Video Options Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {videoOptions.map((option) => (
                                <div
                                    key={option.id}
                                    className="relative"
                                    onMouseEnter={() => setHoveredOption(option.id)}
                                    onMouseLeave={() => setHoveredOption(null)}
                                >
                                    <Card
                                        className={`cursor-pointer transition-all duration-300 h-full overflow-hidden
                                            ${hoveredOption === option.id ? 'shadow-lg ring-2 ring-purple-400' : 'shadow hover:shadow-md'}
                                            ${option.isFeatured ? 'ring-2 ring-purple-500' : ''}`}
                                        onClick={() => handleVideoOptionClick(option)}
                                    >
                                        <div className="flex flex-col h-full">
                                            {/* iPhone Style Media Preview */}
                                            <div className="py-6 flex justify-center items-center bg-gradient-to-b from-gray-100 to-gray-200">
                                                {/* iPhone Frame */}
                                                <div className="relative rounded-3xl overflow-hidden bg-black border-8 border-gray-800 shadow-xl" style={{width: '240px', height: '426px'}}>
                                                    {/* Screen Content */}
                                                    <div className="relative h-full aspect-[9/16] bg-black overflow-hidden">
                                                        <video
                                                            src={option.video || option.image}
                                                            className="w-full h-full object-cover"
                                                            autoPlay
                                                            muted
                                                            loop
                                                            playsInline
                                                        />

                                                        {/* iPhone Home Indicator */}
                                                        <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 w-1/3 h-1 bg-white rounded-full opacity-80"></div>
                                                    </div>
                                                </div>

                                                {/* Badges - Moved outside the phone for visibility */}
                                                <div className="absolute top-3 right-3 flex flex-col gap-2">
                                                    {option.isPopular && (
                                                        <span className="bg-yellow-500 text-white text-xs px-2 py-1 rounded-full">
                                                            Popular
                                                        </span>
                                                    )}
                                                    {option.isNew && (
                                                        <span className="bg-blue-500 text-white text-xs px-2 py-1 rounded-full">
                                                            New
                                                        </span>
                                                    )}
                                                    {option.isFeatured && (
                                                        <span className="bg-purple-500 text-white text-xs px-2 py-1 rounded-full">
                                                            Featured
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Content */}
                                            <CardContent className="flex flex-col flex-grow p-5">
                                                <div className="flex justify-between items-center mb-2">
                                                    <h3 className="text-xl font-semibold text-gray-900">{option.name}</h3>
                                                    <div className="bg-purple-50 px-3 py-1 rounded-full">
                                                        <span className="text-purple-700 text-sm font-medium">{option.creditCost} credits</span>
                                                    </div>
                                                </div>
                                                <p className="text-gray-600 mb-4 flex-grow">{option.description}</p>
                                                <Button
                                                    className="w-full justify-center mt-auto"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleVideoOptionClick(option);
                                                    }}
                                                    // disabled={userCredits < option.creditCost}
                                                >
                                                    {/*{userCredits < option.creditCost ? 'Need More Credits' : 'Create This Video'}*/}
                                                    Create This Video
                                                </Button>
                                            </CardContent>
                                        </div>
                                    </Card>
                                </div>
                            ))}
                        </div>

                        {/* Future Video Types (Coming Soon) */}
                        <div className="mt-8">
                            <h2 className="text-lg font-semibold text-gray-700 mb-3">Coming Soon</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <Card className="bg-gray-50 border border-dashed border-gray-300">
                                    <CardContent className="p-5 flex items-center justify-between h-44">
                                        <div className="max-w-xs">
                                            <h3 className="text-lg font-medium text-gray-500 mb-2">Interactive Product Demo</h3>
                                            <p className="text-gray-400">Show off your products with interactive elements and call-to-actions</p>
                                        </div>

                                        {/* iPhone wireframe placeholder */}
                                        <div className="relative rounded-3xl overflow-hidden bg-gray-200 border-8 border-gray-300 opacity-50" style={{width: '100px', height: '200px'}}>
                                            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-1/3 h-4 bg-gray-300 rounded-b-lg"></div>
                                            <div className="h-full w-full flex items-center justify-center">
                                                <span className="text-gray-400 text-4xl">?</span>
                                            </div>
                                            <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 w-1/3 h-1 bg-gray-400 rounded-full"></div>
                                        </div>
                                    </CardContent>
                                </Card>
                                <Card className="bg-gray-50 border border-dashed border-gray-300">
                                    <CardContent className="p-5 flex items-center justify-between h-44">
                                        <div className="max-w-xs">
                                            <h3 className="text-lg font-medium text-gray-500 mb-2">AI Interview Format</h3>
                                            <p className="text-gray-400">Create engaging Q&A style videos with multiple AI avatars</p>
                                        </div>

                                        {/* iPhone wireframe placeholder */}
                                        <div className="relative rounded-3xl overflow-hidden bg-gray-200 border-8 border-gray-300 opacity-50" style={{width: '100px', height: '200px'}}>
                                            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-1/3 h-4 bg-gray-300 rounded-b-lg"></div>
                                            <div className="h-full w-full flex items-center justify-center">
                                                <span className="text-gray-400 text-4xl">?</span>
                                            </div>
                                            <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 w-1/3 h-1 bg-gray-400 rounded-full"></div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </MBox>
    );
};

export default StartPage;
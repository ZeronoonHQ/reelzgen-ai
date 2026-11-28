import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { Box, CssVarsProvider } from "@mui/joy";
import {
    Home,
    ChevronRight,
    ArrowLeft,
    Plus,
    Download,
    Share,
    Trash2,
    Zap,
    Clock
} from 'lucide-react';
import { toast } from "sonner";
import { formatDistanceToNow } from 'date-fns';
import supabase from "../../utils/supabase.js";

const CreatorDetailPage = () => {
    const { creatorId } = useParams();
    const router = useNavigate();
    const [loading, setLoading] = useState(true);
    const [creator, setCreator] = useState(null);
    const [userId, setUserId] = useState('');
    const [error, setError] = useState(null);
    const [userCredits, setUserCredits] = useState(null);

    useEffect(() => {
        const fetchUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    setUserId(user.id);
                } else {
                    console.error("No authenticated user found");
                    setError("Authentication required. Please log in again.");
                    toast.error("Authentication required. Please log in again.");
                }
            } catch (error) {
                console.error("Error fetching user:", error);
                setError("Failed to retrieve user information");
                toast.error("Failed to retrieve user information");
            }
        };

        fetchUser();
    }, []);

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
                    return;
                }

                setUserCredits(subscriptionData.credits || 0);
            } catch (error) {
                console.error('Error fetching credits:', error);
            }
        };

        if (userId) {
            fetchUserCredits();
        }
    }, [userId]);

    useEffect(() => {
        if (userId && creatorId) {
            fetchCreatorDetails();
        }
    }, [userId, creatorId]);

    const fetchCreatorDetails = async () => {
        try {
            const { data, error } = await supabase
                .from('creators')
                .select(`
          *,
          ai_models(*)
        `)
                .eq('id', creatorId)
                .eq('user_id', userId)
                .single();

            if (error) throw error;
            setCreator(data);
        } catch (error) {
            console.error('Error fetching creator details:', error);
            toast.error('Failed to load creator details');
            setError('Creator not found or you do not have permission to view it');
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteCreator = async () => {
        const confirmed = window.confirm('Are you sure you want to delete this creator?');
        if (!confirmed) return;

        try {
            const { error } = await supabase
                .from('creators')
                .delete()
                .eq('id', creatorId)
                .eq('user_id', userId);

            if (error) throw error;

            toast.success('Creator deleted successfully');
            router('/creators-library');
        } catch (error) {
            console.error('Error deleting creator:', error);
            toast.error('Failed to delete creator');
        }
    };

    const handleDownload = () => {
        if (creator?.video_url) {
            const a = document.createElement('a');
            a.href = creator.video_url;
            a.download = `${creator.name || 'creator'}-video.mp4`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } else {
            toast.error('No video available to download');
        }
    };

    const handleCreateNew = () => {
        router('/video-model');
    };

    if (error) {
        return (
            <CssVarsProvider disableTransitionOnChange>
                <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
                    <Header />
                    <Box sx={{ display: { xs: 'none', sm: 'block' }, width: 'auto' }}>
                        <Sidebar />
                    </Box>
                    <main className="flex-1 flex flex-col w-full h-full overflow-y-auto">
                        <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
                            <div>
                                <a href="/creators-library" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                    <ArrowLeft size={16} className="mr-1" />
                                    Back to creators library
                                </a>
                            </div>
                            <Card className="p-8 text-center">
                                <div className="mx-auto w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-red-500 mb-4">
                                    <Clock size={28} />
                                </div>
                                <h3 className="text-lg font-medium mb-2">Error</h3>
                                <p className="text-gray-500 mb-6">{error}</p>
                                <Button onClick={() => router('/creators-library')}>
                                    Return to Creators Library
                                </Button>
                            </Card>
                        </div>
                    </main>
                </div>
            </CssVarsProvider>
        );
    }

    return (
        <CssVarsProvider disableTransitionOnChange>
            <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
                <Header />
                <Box sx={{ display: { xs: 'none', sm: 'block' }, width: 'auto' }}>
                    <Sidebar />
                </Box>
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
                                        <a href="/creators-library" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                                            Creators Library
                                        </a>
                                    </li>
                                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                    <li>
                    <span className="text-gray-800 text-xs font-medium">
                      {loading ? 'Loading...' : creator?.name || 'Creator Details'}
                    </span>
                                    </li>
                                </ol>
                            </nav>
                        </div>
                        <div>
                            <a href="/creators-library" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                <ArrowLeft size={16} className="mr-1" />
                                Back to creators library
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
                                        <span className="text-purple-700 font-medium">5-10 credits</span> required per video
                                    </div>
                                    <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                                </div>
                            </div>
                        </div>

                        {loading ? (
                            // Loading state
                            <div className="space-y-6">
                                <Skeleton className="h-12 w-1/3" />
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <Skeleton className="h-96 rounded-lg" />
                                    <div className="space-y-4">
                                        <Skeleton className="h-10 w-full" />
                                        <Skeleton className="h-24 w-full" />
                                        <Skeleton className="h-10 w-2/3" />
                                        <Skeleton className="h-10 w-full" />
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Creator Header */}
                                <div className="flex justify-between items-center">
                                    <h1 className="text-2xl font-bold">{creator?.name || 'Unnamed Creator'}</h1>
                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" onClick={handleCreateNew}>
                                            <Plus size={16} className="mr-2" />
                                            Create New
                                        </Button>
                                        <Button variant="destructive" size="sm" onClick={handleDeleteCreator}>
                                            <Trash2 size={16} className="mr-2" />
                                            Delete
                                        </Button>
                                    </div>
                                </div>

                                {/* Creator Content */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    {/* Left: Video Display */}
                                    <Card className="overflow-hidden">
                                        <div className="aspect-video bg-black flex items-center justify-center relative">
                                            {creator?.video_url ? (
                                                <video
                                                    src={creator.video_url}
                                                    controls
                                                    poster={creator.ai_models?.image_url}
                                                    className="w-full h-full"
                                                />
                                            ) : creator?.ai_models?.image_url ? (
                                                <div className="relative w-full h-full">
                                                    <img
                                                        src={creator.ai_models.image_url}
                                                        alt={creator.name || 'AI Model'}
                                                        className="object-contain w-full h-full"
                                                    />
                                                    <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 text-white">
                                                        <p>No video available</p>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="text-gray-500">No media available</div>
                                            )}
                                        </div>
                                        <CardContent className="p-4">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center">
                                                    {creator?.ai_models?.image_url && (
                                                        <img
                                                            src={creator.ai_models.image_url}
                                                            alt="Model"
                                                            className="w-8 h-8 rounded-full object-cover mr-2"
                                                        />
                                                    )}
                                                    <div>
                                                        <p className="font-medium">{creator?.name || 'Unnamed Creator'}</p>
                                                        <p className="text-xs text-gray-500">
                                                            Created {formatDistanceToNow(new Date(creator?.created_at), { addSuffix: true })}
                                                        </p>
                                                    </div>
                                                </div>
                                                <Button variant="ghost" size="icon" onClick={handleDownload} disabled={!creator?.video_url}>
                                                    <Download size={18} />
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* Right: Details */}
                                    <div className="space-y-6">
                                        <Card>
                                            <CardContent className="p-6">
                                                <h2 className="text-lg font-semibold mb-4">Creator Details</h2>

                                                <div className="space-y-4">
                                                    {creator?.prompt && (
                                                        <div>
                                                            <h3 className="text-sm font-medium text-gray-500 mb-1">Prompt</h3>
                                                            <p className="text-sm">{creator.prompt}</p>
                                                        </div>
                                                    )}

                                                    {creator?.negative_prompt && (
                                                        <div>
                                                            <h3 className="text-sm font-medium text-gray-500 mb-1">Negative Prompt</h3>
                                                            <p className="text-sm">{creator.negative_prompt}</p>
                                                        </div>
                                                    )}

                                                    <div>
                                                        <h3 className="text-sm font-medium text-gray-500 mb-1">Duration</h3>
                                                        <p>{creator?.duration || '--'} seconds</p>
                                                    </div>

                                                    <div>
                                                        <h3 className="text-sm font-medium text-gray-500 mb-1">Resolution</h3>
                                                        <p>{creator?.resolution || '768:1280'}</p>
                                                    </div>

                                                    <div>
                                                        <h3 className="text-sm font-medium text-gray-500 mb-1">Created</h3>
                                                        <p>{new Date(creator?.created_at).toLocaleString()}</p>
                                                    </div>

                                                    {creator?.ai_models && (
                                                        <div>
                                                            <h3 className="text-sm font-medium text-gray-500 mb-1">Base AI Model</h3>
                                                            <div className="flex items-center">
                                                                {creator.ai_models.image_url && (
                                                                    <img
                                                                        src={creator.ai_models.image_url}
                                                                        alt="AI Model"
                                                                        className="w-8 h-8 rounded object-cover mr-2"
                                                                    />
                                                                )}
                                                                <p className="text-sm truncate">{creator.ai_models.prompt || 'Custom AI Model'}</p>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </CardContent>
                                        </Card>

                                        <Card>
                                            <CardContent className="p-6">
                                                <h2 className="text-lg font-semibold mb-4">Actions</h2>
                                                <div className="grid grid-cols-2 gap-3">
                                                    <Button className="w-full" onClick={handleDownload} disabled={!creator?.video_url}>
                                                        <Download size={16} className="mr-2" />
                                                        Download
                                                    </Button>
                                                    <Button variant="outline" className="w-full">
                                                        <Share size={16} className="mr-2" />
                                                        Share
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        className="w-full col-span-2"
                                                        onClick={() => creator?.ai_models?.id && router(`/video-model?modelId=${creator.ai_models.id}`)}
                                                        disabled={!creator?.ai_models?.id}
                                                    >
                                                        <Plus size={16} className="mr-2" />
                                                        Create Similar Video
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </main>
            </div>
        </CssVarsProvider>
    );
};

export default CreatorDetailPage;
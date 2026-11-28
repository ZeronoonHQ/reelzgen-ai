import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Box } from "@mui/joy";
import MobileHeader from "../components/MobileHeader";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Home,
    ChevronRight,
    Download,
    Share,
    Trash2,
    Clock,
    CheckCircle,
    AlertCircle,
    Play,
    Pause,
    Check
} from 'lucide-react';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import VideoPublishModal from './VideoPublishModal';

const VideosPage = () => {
    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState('');
    const [playingVideo, setPlayingVideo] = useState(null);
    const [selectMode, setSelectMode] = useState(false);
    const [selectedVideos, setSelectedVideos] = useState([]);
    const [publishModalOpen, setPublishModalOpen] = useState(false);

    // Fetch user and authentication
    useEffect(() => {
        const fetchUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    setUserId(user.id);
                } else {
                    console.error("No authenticated user found");
                    toast.error("Authentication required. Please log in again.");
                }
            } catch (error) {
                console.error("Error fetching user:", error);
                toast.error("Failed to retrieve user information");
            }
        };

        fetchUser();
    }, []);

    // Normalize video data from different sources
    const normalizeVideo = (data, type) => {
        const commonFields = {
            id: data.id,
            type: type,
            created_at: data.created_at,
            user_id: data.user_id
        };

        switch (type) {
            case 'ugc':
                return {
                    ...commonFields,
                    title: data.hook_text,
                    status: data.status,
                    output_url: data.output_url,
                    thumbnail_url: data.creators?.thumbnail_url || data.ugc_templates?.thumbnail_url,
                    error_message: data.error_message,
                    duration: data.duration,
                    original_data: data
                };

            case 'creator':
                return {
                    ...commonFields,
                    title: data.name || 'Untitled Creator',
                    status: data.video_url ? 'completed' : 'processing',
                    output_url: data.video_url,
                    thumbnail_url: data.thumbnail_url,
                    duration: data.duration,
                    original_data: data
                };

            case 'broll':
                return {
                    ...commonFields,
                    title: data.title,
                    status: data.status,
                    output_url: data.output_url,
                    thumbnail_url: data.thumbnail_url,
                    error_message: data.error_message,
                    duration: data.duration,
                    original_data: data
                };

            case 'talking_actor':
                return {
                    ...commonFields,
                    title: data.script?.substring(0, 50) + '...' || 'Talking Actor',
                    status: data.status?.toLowerCase(),
                    output_url: data.output_video_url,
                    thumbnail_url: data.thumbnail_url,
                    error_message: data.error_message,
                    duration: data.duration,
                    original_data: data
                };

            case 'slideshow':
                return {
                    ...commonFields,
                    title: data.title,
                    status: data.status,
                    output_url: data.output_url,
                    thumbnail_url: data.thumbnail_url || (data.image_urls && data.image_urls[0]),
                    error_message: data.error_message,
                    duration: data.duration,
                    original_data: data
                };

            default:
                return commonFields;
        }
    };

    // Fetch videos from all sources
    const fetchVideos = async () => {
        setLoading(true);
        try {
            // Fetch from all tables in parallel
            const [ugcVideos, creators, brollVoiceovers, talkingActors, slideshows] = await Promise.all([
                // UGC Videos
                supabase
                    .from('ugc_videos')
                    .select(`*, creators(*), ugc_templates(*)`)
                    .eq('user_id', userId),

                // Creators
                supabase
                    .from('creators')
                    .select('*')
                    .eq('user_id', "userId"),

                // Broll Voiceovers
                supabase
                    .from('broll_voiceovers')
                    .select('*')
                    .eq('user_id', "userId"),

                // Talking Actor Tasks
                supabase
                    .from('talking_actor_tasks')
                    .select('*')
                    .eq('user_id', "userId"),

                // Narrated Slideshows
                supabase
                    .from('narrated_slideshows')
                    .select('*')
                    .eq('user_id', "userId")
            ]);

            // Check for errors
            const queries = [ugcVideos, creators, brollVoiceovers, talkingActors, slideshows];
            const errors = queries.filter(query => query.error);

            if (errors.length > 0) {
                console.error('Error fetching videos:', errors);
                toast.error('Failed to load some videos');
            }

            // Normalize and combine all videos
            const allVideos = [
                ...(ugcVideos.data || []).map(v => normalizeVideo(v, 'ugc')),
                ...(creators.data || []).map(v => normalizeVideo(v, 'creator')),
                ...(brollVoiceovers.data || []).map(v => normalizeVideo(v, 'broll')),
                ...(talkingActors.data || []).map(v => normalizeVideo(v, 'talking_actor')),
                ...(slideshows.data || []).map(v => normalizeVideo(v, 'slideshow'))
            ];

            // Sort by creation date (newest first)
            allVideos.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            setVideos(allVideos);
        } catch (error) {
            console.error('Error fetching videos:', error);
            toast.error('Failed to load your videos');
        } finally {
            setLoading(false);
        }
    };

    // Set up realtime subscriptions for all tables
    useEffect(() => {
        if (userId) {
            fetchVideos();

            // Set up Supabase realtime subscriptions for all tables
            const channels = [];

            // UGC Videos channel
            const ugcChannel = supabase
                .channel('ugc_videos_channel')
                .on('postgres_changes', {
                    event: '*',
                    schema: 'public',
                    table: 'ugc_videos',
                    filter: `user_id=eq.${userId}`
                }, (payload) => handleRealtimeUpdate(payload, 'ugc'))
                .subscribe();

            channels.push(ugcChannel);

            // Creators channel
            const creatorsChannel = supabase
                .channel('creators_channel')
                .on('postgres_changes', {
                    event: '*',
                    schema: 'public',
                    table: 'creators',
                    filter: `user_id=eq.${userId}`
                }, (payload) => handleRealtimeUpdate(payload, 'creator'))
                .subscribe();

            channels.push(creatorsChannel);

            // Broll Voiceovers channel
            const brollChannel = supabase
                .channel('broll_voiceovers_channel')
                .on('postgres_changes', {
                    event: '*',
                    schema: 'public',
                    table: 'broll_voiceovers',
                    filter: `user_id=eq.${userId}`
                }, (payload) => handleRealtimeUpdate(payload, 'broll'))
                .subscribe();

            channels.push(brollChannel);

            // Talking Actor Tasks channel
            const talkingActorChannel = supabase
                .channel('talking_actor_tasks_channel')
                .on('postgres_changes', {
                    event: '*',
                    schema: 'public',
                    table: 'talking_actor_tasks',
                    filter: `user_id=eq.${userId}`
                }, (payload) => handleRealtimeUpdate(payload, 'talking_actor'))
                .subscribe();

            channels.push(talkingActorChannel);

            // Narrated Slideshows channel
            const slideshowChannel = supabase
                .channel('narrated_slideshows_channel')
                .on('postgres_changes', {
                    event: '*',
                    schema: 'public',
                    table: 'narrated_slideshows',
                    filter: `user_id=eq.${userId}`
                }, (payload) => handleRealtimeUpdate(payload, 'slideshow'))
                .subscribe();

            channels.push(slideshowChannel);

            return () => {
                channels.forEach(channel => supabase.removeChannel(channel));
            };
        }
    }, [userId]);

    // Handle realtime updates for all video types
    const handleRealtimeUpdate = (payload, type) => {
        console.log('Received realtime update:', payload, type);

        if (payload.eventType === 'UPDATE') {
            const updatedVideo = normalizeVideo(payload.new, type);

            // Check if status changed
            if (payload.old.status !== payload.new.status) {
                if (payload.new.status === 'completed') {
                    toast.success(`Your video "${updatedVideo.title?.substring(0, 20)}..." is ready!`);
                } else if (payload.new.status === 'failed') {
                    toast.error(`Video processing failed: ${updatedVideo.error_message || 'Unknown error'}`);
                }
            }

            // Update the specific video in state
            setVideos(prevVideos =>
                prevVideos.map(video =>
                    video.id === updatedVideo.id && video.type === type ? updatedVideo : video
                )
            );
        } else if (payload.eventType === 'INSERT') {
            // Add the new video to the list
            const newVideo = normalizeVideo(payload.new, type);
            setVideos(prevVideos => [newVideo, ...prevVideos]);
        } else if (payload.eventType === 'DELETE') {
            // Remove the deleted video from the list
            setVideos(prevVideos =>
                prevVideos.filter(video => !(video.id === payload.old.id && video.type === type))
            );
        }
    };

    const handlePlayVideo = (video) => {
        if (playingVideo === video.id) {
            setPlayingVideo(null);
        } else {
            setPlayingVideo(video.id);
        }
    };

    const handleDownload = async (video) => {
        try {
            if (!video.output_url) {
                toast.error('Video is not ready for download yet');
                return;
            }

            const a = document.createElement('a');
            a.href = video.output_url;
            a.download = `${video.type}-video-${video.id}.mp4`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);

            toast.success('Download started');
        } catch (error) {
            console.error('Error downloading video:', error);
            toast.error('Failed to download video');
        }
    };

    const handleShare = async (video) => {
        try {
            if (!video.output_url) {
                toast.error('Video is not ready for sharing yet');
                return;
            }

            if (navigator.share) {
                await navigator.share({
                    title: `Check out my ${video.type} video`,
                    text: video.title,
                    url: video.output_url
                });
                toast.success('Shared successfully!');
            } else if (navigator.clipboard) {
                await navigator.clipboard.writeText(video.output_url);
                toast.success('Video URL copied to clipboard!');
            } else {
                prompt('Copy this link to share your video:', video.output_url);
            }
        } catch (error) {
            console.error('Error sharing video:', error);
            toast.error('Failed to share video');
        }
    };

    const handleDelete = async (video) => {
        if (!confirm(`Are you sure you want to delete this ${video.type} video?`)) {
            return;
        }

        try {
            let tableName;
            switch (video.type) {
                case 'ugc':
                    tableName = 'ugc_videos';
                    break;
                case 'creator':
                    tableName = 'creators';
                    break;
                case 'broll':
                    tableName = 'broll_voiceovers';
                    break;
                case 'talking_actor':
                    tableName = 'talking_actor_tasks';
                    break;
                case 'slideshow':
                    tableName = 'narrated_slideshows';
                    break;
                default:
                    throw new Error('Unknown video type');
            }

            const { error } = await supabase
                .from(tableName)
                .delete()
                .eq('id', video.id);

            if (error) {
                console.error('Error deleting video:', error);
                toast.error('Failed to delete video');
                return;
            }

            setVideos(videos.filter(v => v.id !== video.id));
            toast.success('Video deleted successfully');
        } catch (error) {
            console.error('Error deleting video:', error);
            toast.error('Failed to delete video');
        }
    };

    const toggleVideoSelection = (video) => {
        if (selectedVideos.some(v => v.id === video.id)) {
            setSelectedVideos(selectedVideos.filter(v => v.id !== video.id));
        } else {
            setSelectedVideos([...selectedVideos, video]);
        }
    };

    const toggleSelectMode = () => {
        setSelectMode(!selectMode);
        if (selectMode) {
            setSelectedVideos([]);
        }
    };

    const renderStatusBadge = (status) => {
        switch (status) {
            case 'processing':
            case 'pending':
                return (
                    <div className="flex items-center text-yellow-600 bg-yellow-50 px-2 py-1 rounded-full text-xs">
                        <Clock size={12} className="mr-1" />
                        Processing
                    </div>
                );
            case 'completed':
                return (
                    <div className="flex items-center text-green-600 bg-green-50 px-2 py-1 rounded-full text-xs">
                        <CheckCircle size={12} className="mr-1" />
                        Completed
                    </div>
                );
            case 'failed':
                return (
                    <div className="flex items-center text-red-600 bg-red-50 px-2 py-1 rounded-full text-xs">
                        <AlertCircle size={12} className="mr-1" />
                        Failed
                    </div>
                );
            default:
                return (
                    <div className="flex items-center text-gray-600 bg-gray-50 px-2 py-1 rounded-full text-xs">
                        {status}
                    </div>
                );
        }
    };

    const renderVideoTypeBadge = (type) => {
        const badges = {
            ugc: { label: 'UGC', color: 'bg-blue-100 text-blue-800' },
            creator: { label: 'Creator', color: 'bg-purple-100 text-purple-800' },
            broll: { label: 'B-Roll', color: 'bg-green-100 text-green-800' },
            talking_actor: { label: 'Talking Actor', color: 'bg-orange-100 text-orange-800' },
            slideshow: { label: 'Slideshow', color: 'bg-pink-100 text-pink-800' }
        };

        const badge = badges[type] || { label: type, color: 'bg-gray-100 text-gray-800' };

        return (
            <div className={`px-2 py-1 rounded-full text-xs font-medium ${badge.color}`}>
                {badge.label}
            </div>
        );
    };

    const renderVideoGrid = () => {
        return (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {videos.map((video) => (
                    <Card key={`${video.type}-${video.id}`} className="overflow-hidden h-full flex flex-col">
                        <div className="relative aspect-[9/16] bg-gray-100">
                            {/* Selection checkbox */}
                            {selectMode && (
                                <div className="absolute top-2 left-2 z-10">
                                    <div
                                        onClick={() => toggleVideoSelection(video)}
                                        className={`w-5 h-5 rounded border ${
                                            selectedVideos.some(v => v.id === video.id)
                                                ? 'bg-purple-600 border-purple-600'
                                                : 'bg-white border-gray-400'
                                        } flex items-center justify-center cursor-pointer`}
                                    >
                                        {selectedVideos.some(v => v.id === video.id) && <Check size={12} className="text-white" />}
                                    </div>
                                </div>
                            )}

                            {/* Preview image or video */}
                            {video.status === 'completed' && video.output_url ? (
                                playingVideo === video.id ? (
                                    <video
                                        src={video.output_url}
                                        className="w-full h-full object-cover"
                                        autoPlay
                                        controls
                                    />
                                ) : (
                                    <>
                                        <img
                                            src={video.thumbnail_url || '/api/placeholder/400/640'}
                                            alt={video.title}
                                            className="w-full h-full object-cover"
                                        />
                                        <div
                                            className="absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center cursor-pointer hover:bg-opacity-30 transition-all"
                                            onClick={() => handlePlayVideo(video)}
                                        >
                                            <div className="bg-white bg-opacity-80 rounded-full p-3">
                                                <Play size={24} className="text-gray-900" />
                                            </div>
                                        </div>
                                    </>
                                )
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gray-200">
                                    {['processing', 'pending'].includes(video.status) ? (
                                        <div className="text-center">
                                            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gray-900 mx-auto mb-2"></div>
                                            <p className="text-sm text-gray-600">Processing...</p>
                                        </div>
                                    ) : video.status === 'failed' ? (
                                        <div className="text-center text-red-500">
                                            <AlertCircle size={32} className="mx-auto mb-2" />
                                            <p className="text-sm">Failed</p>
                                        </div>
                                    ) : (
                                        <img
                                            src={video.thumbnail_url || '/api/placeholder/400/640'}
                                            alt={video.title}
                                            className="w-full h-full object-cover opacity-50"
                                        />
                                    )}
                                </div>
                            )}

                            {/* Status badge */}
                            <div className="absolute top-2 right-2">
                                {renderStatusBadge(video.status)}
                            </div>
                        </div>

                        <CardHeader className="pb-2 px-3 py-3">
                            <div className="flex justify-between items-start mb-1">
                                <CardTitle className="text-sm font-medium line-clamp-2">{video.title}</CardTitle>
                                {renderVideoTypeBadge(video.type)}
                            </div>
                            <CardDescription className="text-xs">
                                {new Date(video.created_at).toLocaleDateString()}
                            </CardDescription>
                        </CardHeader>

                        <CardFooter className="pt-0 px-3 pb-3 flex justify-between mt-auto">
                            <div className="flex space-x-1">
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => handleDownload(video)}
                                    disabled={video.status !== 'completed'}
                                    title="Download"
                                >
                                    <Download size={14} />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => handleShare(video)}
                                    disabled={video.status !== 'completed'}
                                    title="Share"
                                >
                                    <Share size={14} />
                                </Button>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                                onClick={() => handleDelete(video)}
                                title="Delete"
                            >
                                <Trash2 size={14} />
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>
        );
    };

    const renderSkeletonLoader = () => {
        return (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {Array(8).fill().map((_, i) => (
                    <Card key={i} className="overflow-hidden h-full flex flex-col">
                        <Skeleton className="aspect-[9/16] w-full" />
                        <CardHeader className="pb-2 px-3 py-3">
                            <Skeleton className="h-4 w-3/4 mb-2" />
                            <Skeleton className="h-3 w-1/2" />
                        </CardHeader>
                        <CardFooter className="pt-0 px-3 pb-3 flex justify-between mt-auto">
                            <div className="flex space-x-1">
                                <Skeleton className="h-8 w-8 rounded" />
                                <Skeleton className="h-8 w-8 rounded" />
                            </div>
                            <Skeleton className="h-8 w-8 rounded" />
                        </CardFooter>
                    </Card>
                ))}
            </div>
        );
    };

    return (
        <Box sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>
            <Box
                sx={{
                    display: {xs: "none", sm: "block"},
                    width: "auto",
                }}
            >
                <Sidebar/>
            </Box>

            <Box
                sx={{
                    display: {xs: "block", sm: "none"},
                    width: "100%",
                    position: "fixed",
                    top: 0,
                    zIndex: 10
                }}
            >
                <MobileHeader title="My Videos" />
            </Box>

            <div className="flex w-full h-screen overflow-hidden bg-gray-50">
                <main className="flex-1 flex flex-col w-full h-full overflow-y-auto">
                    <div className="flex flex-col gap-4 px-4 pt-16 pb-6 md:px-6 md:pt-12 md:pb-6">
                        {/* Breadcrumb navigation - hidden on mobile */}
                        <div className="hidden md:flex items-center">
                            <nav className="pl-0" aria-label="breadcrumbs">
                                <ol className="flex items-center text-sm">
                                    <li>
                                        <a href="/dashboard" aria-label="Home"
                                           className="text-gray-500 hover:text-gray-700">
                                            <Home size={16}/>
                                        </a>
                                    </li>
                                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400"/></li>
                                    <li>
                                        <a href="/dashboard"
                                           className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                                            AI Studio
                                        </a>
                                    </li>
                                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400"/></li>
                                    <li><span className="text-gray-800 text-xs font-medium">My Videos</span></li>
                                </ol>
                            </nav>
                        </div>

                        {/* Page Header */}
                        <div className="flex justify-between items-center">
                            <h1 className="text-xl md:text-2xl font-bold">My Videos</h1>
                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    variant={selectMode ? "secondary" : "outline"}
                                    onClick={toggleSelectMode}
                                >
                                    {selectMode ? "Cancel Selection" : "Select Videos"}
                                </Button>

                                {selectMode && selectedVideos.length > 0 && (
                                    <Button
                                        size="sm"
                                        onClick={() => setPublishModalOpen(true)}
                                    >
                                        <Share size={14} className="mr-1" />
                                        Publish {selectedVideos.length > 1 ? `(${selectedVideos.length})` : ''}
                                    </Button>
                                )}

                                <Button
                                    size="sm"
                                    onClick={() => window.location.href = '/create'}
                                >
                                    Create New
                                </Button>
                            </div>
                        </div>

                        {/* Videos Grid */}
                        {loading ? (
                            renderSkeletonLoader()
                        ) : videos.length === 0 ? (
                            <div className="text-center py-12">
                                <h3 className="text-lg font-medium text-gray-900 mb-2">No videos yet</h3>
                                <p className="text-gray-500 mb-6">Start creating engaging videos for your brand.</p>
                                <Button onClick={() => window.location.href = '/create'}>
                                    Create Your First Video
                                </Button>
                            </div>
                        ) : (
                            renderVideoGrid()
                        )}
                    </div>
                </main>
            </div>

            <VideoPublishModal
                open={publishModalOpen}
                onClose={() => {
                    setPublishModalOpen(false);
                }}
                selectedVideos={selectedVideos}
                userToken={localStorage.getItem('userToken')}
            />
        </Box>
    );
};

export default VideosPage;
// UserVideos.jsx - Updated with portrait thumbnails
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Box as MBox } from "@mui/joy";
import {
    ChevronRight, ArrowLeft, Home, Download, Share, Star, Trash2,
    Search, Filter, X, Clock, SortDesc, Grid, List, PlayCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Sidebar from '../../components/Sidebar';
import { toast } from "sonner";
import supabase from "../../../utils/supabase.js";
import axios from "axios";
import { API_URL } from '@/config';

// API config

// Logger utility
const logger = {
    info: (message, data) => {
        console.log(`[USER VIDEOS PAGE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[USER VIDEOS PAGE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[USER VIDEOS PAGE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[USER VIDEOS PAGE DEBUG] ${message}`, data || '');
    }
};

const UserVideos = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const searchParams = new URLSearchParams(location.search);
    const highlightedVideoId = searchParams.get('highlight');

    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filteredVideos, setFilteredVideos] = useState([]);
    const [selectedFilter, setSelectedFilter] = useState('all'); // 'all', 'starred', 'recent'
    const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
    const [sortBy, setSortBy] = useState('date'); // 'date', 'title', 'duration'
    const [sortDirection, setSortDirection] = useState('desc'); // 'asc' or 'desc'
    const [detailsVideo, setDetailsVideo] = useState(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [videoToDelete, setVideoToDelete] = useState(null);
    const [userTier, setUserTier] = useState('free'); // 'free' or 'premium'

    const highlightedRef = useRef(null);

    // Fetch user authentication and tier
    useEffect(() => {
        const fetchUserInfo = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    logger.info('User authenticated successfully', { userId: user.id });

                    // Get user tier
                    const { data: userData, error: userError } = await supabase
                        .from('users')
                        .select('subscription_tier')
                        .eq('id', user.id)
                        .single();

                    if (!userError && userData) {
                        setUserTier(userData.subscription_tier);
                    }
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

        fetchUserInfo();
    }, [navigate]);

    // Fetch videos from the API
    useEffect(() => {
        const fetchVideos = async () => {
            try {
                logger.info('Fetching user videos');
                setLoading(true);

                const { data, error } = await supabase
                    .from('user_videos')
                    .select('*');

                if (error) {
                    throw new Error(`Supabase error: ${error.message}`);
                }

                if (data) {
                    logger.info('Successfully fetched user videos', { count: data.length });
                    setVideos(data);
                    setFilteredVideos(data);
                } else {
                    throw new Error('Invalid response from server');
                }
            } catch (error) {
                logger.error('Error fetching user videos:', error);
                toast.error("Failed to load your videos. Please try again.");
                setVideos([]);
                setFilteredVideos([]);
            } finally {
                setLoading(false);
            }
        };

        fetchVideos();
    }, []);

    // Apply search and filters
    useEffect(() => {
        let result = [...videos];

        // Apply search
        if (searchQuery) {
            result = result.filter(video =>
                video.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (video.description && video.description.toLowerCase().includes(searchQuery.toLowerCase()))
            );
        }

        // Apply filters
        if (selectedFilter === 'starred') {
            result = result.filter(video => video.is_starred);
        } else if (selectedFilter === 'recent') {
            // Last 7 days
            const oneWeekAgo = new Date();
            oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
            result = result.filter(video => new Date(video.created_at) >= oneWeekAgo);
        }

        // Apply sorting
        result.sort((a, b) => {
            let comparison = 0;

            if (sortBy === 'date') {
                comparison = new Date(b.created_at) - new Date(a.created_at);
            } else if (sortBy === 'title') {
                comparison = a.title.localeCompare(b.title);
            } else if (sortBy === 'duration') {
                comparison = (a.duration || 0) - (b.duration || 0);
            }

            return sortDirection === 'asc' ? -comparison : comparison;
        });

        setFilteredVideos(result);
    }, [videos, searchQuery, selectedFilter, sortBy, sortDirection]);

    // Scroll to highlighted video
    useEffect(() => {
        if (highlightedVideoId && highlightedRef.current) {
            highlightedRef.current.scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            });
        }
    }, [highlightedVideoId, filteredVideos]);

    // Get auth token function
    const getAuthToken = async () => {
        try {
            const { data } = await supabase.auth.getSession();
            return data.session?.access_token;
        } catch (error) {
            console.error('Error getting auth token:', error);
            return null;
        }
    };

    // Toggle star status
    const toggleStar = async (videoId) => {
        try {
            logger.info('Toggling star status', { videoId });

            const response = await axios.post(
                `${API_URL}/api/talking-actor/videos/${videoId}/star`,
                {},
                {
                    headers: {
                        Authorization: `Bearer ${await getAuthToken()}`
                    }
                }
            );

            if (response.data) {
                // Update local state
                setVideos(prevVideos =>
                    prevVideos.map(video =>
                        video.id === videoId
                            ? { ...video, is_starred: response.data.isStarred }
                            : video
                    )
                );

                toast.success(response.data.isStarred ? "Video added to favorites" : "Video removed from favorites");
            }
        } catch (error) {
            logger.error('Error toggling star status:', error);
            toast.error("Failed to update favorite status");
        }
    };

    // Handle download video
    const downloadVideo = async (video) => {
        try {
            logger.info('Downloading video', { videoId: video.id });

            // Create an anchor element
            const link = document.createElement('a');
            link.href = video.video_url;
            link.setAttribute('download', `${video.title.replace(/\s+/g, '_')}.mp4`);

            // Add to DOM, click it, and remove it
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            toast.success("Video download started");
        } catch (error) {
            logger.error('Error downloading video:', error);
            toast.error("Failed to download video");
        }
    };

    // Handle share video
    const shareVideo = async (video) => {
        try {
            logger.info('Sharing video', { videoId: video.id });

            // Check if Web Share API is available
            if (navigator.share) {
                await navigator.share({
                    title: video.title,
                    text: video.description || 'Check out my AI talking actor video!',
                    url: video.video_url
                });
                toast.success("Video shared successfully");
            } else {
                // Fallback: Copy link to clipboard
                await navigator.clipboard.writeText(video.video_url);
                toast.success("Video link copied to clipboard");
            }
        } catch (error) {
            logger.error('Error sharing video:', error);
            toast.error("Failed to share video");
        }
    };

    // Delete video confirmation
    const confirmDeleteVideo = (video) => {
        setVideoToDelete(video);
        setShowDeleteConfirm(true);
    };

    // Delete video
    const deleteVideo = async () => {
        if (!videoToDelete) return;

        try {
            logger.info('Deleting video', { videoId: videoToDelete.id });

            // Call API to delete video
            await axios.delete(
                `${API_URL}/api/talking-actor/videos/${videoToDelete.id}`,
                {
                    headers: {
                        Authorization: `Bearer ${await getAuthToken()}`
                    }
                }
            );

            // Update local state
            setVideos(prevVideos => prevVideos.filter(v => v.id !== videoToDelete.id));
            setDetailsVideo(null);

            toast.success("Video deleted successfully");
        } catch (error) {
            logger.error('Error deleting video:', error);
            toast.error("Failed to delete video");
        } finally {
            setShowDeleteConfirm(false);
            setVideoToDelete(null);
        }
    };

    // View video details
    const viewDetails = (video) => {
        setDetailsVideo(video);
    };

    // Close details view
    const closeDetails = () => {
        setDetailsVideo(null);
    };

    // Create new talking actor video
    const createNewVideo = () => {
        navigate('/actors');
    };

    // Format date
    const formatDate = (dateString) => {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return new Date(dateString).toLocaleDateString(undefined, options);
    };

    // Get video duration as string
    const getDurationString = (seconds) => {
        if (!seconds) return 'Unknown';
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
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
                                    <li><span className="text-gray-800 text-xs font-medium">My Videos</span></li>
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
                            <h1 className="text-2xl font-bold text-gray-800">My Talking Actor Videos</h1>
                            <p className="text-gray-600 mt-1">Manage your AI talking actor videos</p>
                        </div>

                        {detailsVideo ? (
                            // Video details view
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                                <div className="flex justify-between items-center p-4 border-b border-gray-100">
                                    <h2 className="text-xl font-semibold text-gray-800">Video Details</h2>
                                    <Button
                                        onClick={closeDetails}
                                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                                    >
                                        Back to Videos
                                    </Button>
                                </div>

                                <div className="p-4 md:p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        <div className="md:col-span-2">
                                            {/* Changed from aspect-video to aspect-[3/4] for portrait orientation */}
                                            <div className="aspect-[3/4] bg-gray-100 rounded-lg overflow-hidden mb-4">
                                                <video
                                                    src={detailsVideo.video_url}
                                                    poster={detailsVideo.thumbnail_url}
                                                    controls
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>

                                            <div className="mb-4">
                                                <h3 className="text-lg font-semibold text-gray-800 mb-2">{detailsVideo.title}</h3>
                                                <p className="text-gray-600">{detailsVideo.description}</p>
                                            </div>

                                            <div className="flex flex-wrap gap-2 mb-6">
                                                <Button
                                                    onClick={() => downloadVideo(detailsVideo)}
                                                    className="px-4 py-2 bg-purple-600 text-white rounded-lg flex items-center gap-2 hover:bg-purple-700"
                                                >
                                                    <Download size={16} />
                                                    Download
                                                </Button>

                                                <Button
                                                    onClick={() => shareVideo(detailsVideo)}
                                                    className="px-4 py-2 bg-blue-600 text-white rounded-lg flex items-center gap-2 hover:bg-blue-700"
                                                >
                                                    <Share size={16} />
                                                    Share
                                                </Button>

                                                <Button
                                                    onClick={() => toggleStar(detailsVideo.id)}
                                                    className={`px-4 py-2 rounded-lg flex items-center gap-2 ${
                                                        detailsVideo.is_starred
                                                            ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                                    }`}
                                                >
                                                    <Star size={16} fill={detailsVideo.is_starred ? 'currentColor' : 'none'} />
                                                    {detailsVideo.is_starred ? 'Favorited' : 'Add to Favorites'}
                                                </Button>

                                                <Button
                                                    onClick={() => confirmDeleteVideo(detailsVideo)}
                                                    className="px-4 py-2 bg-red-100 text-red-600 rounded-lg flex items-center gap-2 hover:bg-red-200"
                                                >
                                                    <Trash2 size={16} />
                                                    Delete
                                                </Button>
                                            </div>

                                            {/* Script section */}
                                            <div className="border rounded-lg p-4 bg-gray-50">
                                                <h3 className="text-md font-semibold text-gray-800 mb-2">Script</h3>
                                                <div className="max-h-40 overflow-y-auto">
                                                    <p className="text-gray-600 whitespace-pre-wrap">{detailsVideo.script}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            {/* Video information */}
                                            <div className="bg-gray-50 rounded-lg p-4 mb-4">
                                                <h3 className="text-md font-semibold text-gray-800 mb-3">Information</h3>

                                                <div className="space-y-3">
                                                    <div>
                                                        <p className="text-sm text-gray-500">Created</p>
                                                        <p className="text-gray-700">{formatDate(detailsVideo.created_at)}</p>
                                                    </div>

                                                    <div>
                                                        <p className="text-sm text-gray-500">Duration</p>
                                                        <p className="text-gray-700">{getDurationString(detailsVideo.duration)}s</p>
                                                    </div>

                                                    <div>
                                                        <p className="text-sm text-gray-500">Actor</p>
                                                        <p className="text-gray-700">{detailsVideo.actors?.name || 'Unknown'}</p>
                                                    </div>

                                                    <div>
                                                        <p className="text-sm text-gray-500">Voice</p>
                                                        <p className="text-gray-700">{detailsVideo.voice_options?.name || 'Unknown'}</p>
                                                    </div>

                                                    <div>
                                                        <p className="text-sm text-gray-500">Views</p>
                                                        <p className="text-gray-700">{detailsVideo.view_count || 0}</p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Create similar video */}
                                            <Button
                                                onClick={() => navigate(`/actors/${detailsVideo.actor_id}/customize?voice=${detailsVideo.voice_id}&script=${encodeURIComponent(detailsVideo.script)}`)}
                                                className="w-full px-4 py-3 bg-purple-600 text-white rounded-lg flex items-center justify-center gap-2 hover:bg-purple-700"
                                            >
                                                <PlayCircle size={16} />
                                                Create Similar Video
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Search and filters bar */}
                                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-4">
                                    <div className="flex flex-wrap gap-4 justify-between">
                                        {/* Search input */}
                                        <div className="relative w-full md:w-auto md:flex-grow max-w-md">
                                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                <Search className="h-5 w-5 text-gray-400" />
                                            </div>
                                            <input
                                                type="text"
                                                placeholder="Search videos by title or description"
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                                className="pl-10 pr-4 py-2 w-full rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                            />
                                            {searchQuery && (
                                                <button
                                                    onClick={() => setSearchQuery('')}
                                                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                                                >
                                                    <X className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                                                </button>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                            {/* Filter buttons */}
                                            <div className="flex border rounded-lg overflow-hidden">
                                                <button
                                                    onClick={() => setSelectedFilter('all')}
                                                    className={`px-3 py-2 text-sm flex items-center gap-1 ${
                                                        selectedFilter === 'all'
                                                            ? 'bg-purple-600 text-white'
                                                            : 'bg-white text-gray-700 hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <Filter className="h-4 w-4" />
                                                    All
                                                </button>
                                                <button
                                                    onClick={() => setSelectedFilter('starred')}
                                                    className={`px-3 py-2 text-sm flex items-center gap-1 ${
                                                        selectedFilter === 'starred'
                                                            ? 'bg-purple-600 text-white'
                                                            : 'bg-white text-gray-700 hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <Star className="h-4 w-4" />
                                                    Favorites
                                                </button>
                                                <button
                                                    onClick={() => setSelectedFilter('recent')}
                                                    className={`px-3 py-2 text-sm flex items-center gap-1 ${
                                                        selectedFilter === 'recent'
                                                            ? 'bg-purple-600 text-white'
                                                            : 'bg-white text-gray-700 hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <Clock className="h-4 w-4" />
                                                    Recent
                                                </button>
                                            </div>

                                            {/* Sort dropdown */}
                                            <select
                                                value={`${sortBy}-${sortDirection}`}
                                                onChange={(e) => {
                                                    const [newSortBy, newSortDirection] = e.target.value.split('-');
                                                    setSortBy(newSortBy);
                                                    setSortDirection(newSortDirection);
                                                }}
                                                className="px-3 py-2 border rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                            >
                                                <option value="date-desc">Newest First</option>
                                                <option value="date-asc">Oldest First</option>
                                                <option value="title-asc">Title A-Z</option>
                                                <option value="title-desc">Title Z-A</option>
                                                <option value="duration-desc">Longest First</option>
                                                <option value="duration-asc">Shortest First</option>
                                            </select>

                                            {/* View mode toggle */}
                                            <div className="flex border rounded-lg overflow-hidden">
                                                <button
                                                    onClick={() => setViewMode('grid')}
                                                    className={`px-3 py-2 text-sm flex items-center ${
                                                        viewMode === 'grid'
                                                            ? 'bg-purple-600 text-white'
                                                            : 'bg-white text-gray-700 hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <Grid className="h-4 w-4" />
                                                </button>
                                                <button
                                                    onClick={() => setViewMode('list')}
                                                    className={`px-3 py-2 text-sm flex items-center ${
                                                        viewMode === 'list'
                                                            ? 'bg-purple-600 text-white'
                                                            : 'bg-white text-gray-700 hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <List className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Create new video button - visible on smaller screens */}
                                    <div className="mt-4 md:hidden">
                                        <Button
                                            onClick={createNewVideo}
                                            className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg flex items-center justify-center gap-2 hover:bg-purple-700"
                                        >
                                            <PlayCircle size={16} />
                                            Create New Video
                                        </Button>
                                    </div>
                                </div>

                                {/* Main content */}
                                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                    <div className="flex justify-between items-center mb-4">
                                        <h2 className="text-lg font-semibold text-gray-800">
                                            {filteredVideos.length} {filteredVideos.length === 1 ? 'Video' : 'Videos'}
                                        </h2>

                                        {/* Create new video button - hidden on smaller screens, visible on medium and up */}
                                        <div className="hidden md:block">
                                            <Button
                                                onClick={createNewVideo}
                                                className="px-4 py-2 bg-purple-600 text-white rounded-lg flex items-center gap-2 hover:bg-purple-700"
                                            >
                                                <PlayCircle size={16} />
                                                Create New Video
                                            </Button>
                                        </div>
                                    </div>

                                    {loading ? (
                                        <div className="flex justify-center items-center h-64">
                                            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
                                        </div>
                                    ) : filteredVideos.length === 0 ? (
                                        <div className="text-center py-12">
                                            <div className="mx-auto w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                                <PlayCircle className="h-8 w-8 text-gray-400" />
                                            </div>
                                            <h3 className="text-lg font-medium text-gray-800 mb-2">No videos found</h3>
                                            <p className="text-gray-500 mb-6">
                                                {searchQuery || selectedFilter !== 'all'
                                                    ? "No videos match your current search or filter"
                                                    : "You haven't created any AI talking actor videos yet"}
                                            </p>

                                            {searchQuery || selectedFilter !== 'all' ? (
                                                <Button
                                                    onClick={() => {
                                                        setSearchQuery('');
                                                        setSelectedFilter('all');
                                                    }}
                                                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                                                >
                                                    Clear Filters
                                                </Button>
                                            ) : (
                                                <Button
                                                    onClick={createNewVideo}
                                                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                                                >
                                                    Create Your First Video
                                                </Button>
                                            )}
                                        </div>
                                    ) : viewMode === 'grid' ? (
                                        // Grid View
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                                            {filteredVideos.map(video => (
                                                <div
                                                    key={video.id}
                                                    ref={video.task_id === highlightedVideoId ? highlightedRef : null}
                                                    className={`rounded-lg overflow-hidden border bg-white transition-all ${
                                                        video.task_id === highlightedVideoId ? 'ring-4 ring-purple-500' : 'hover:shadow-md'
                                                    }`}
                                                >
                                                    {/* Changed from aspect-video to aspect-[3/4] for portrait orientation */}
                                                    <div className="relative aspect-[3/4] group">
                                                        <img
                                                            src={video.thumbnail_url}
                                                            alt={video.title}
                                                            className="w-full h-full object-cover"
                                                        />

                                                        {/* Play overlay */}
                                                        <div
                                                            className="absolute inset-0 bg-black bg-opacity-30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                                            onClick={() => viewDetails(video)}
                                                        >
                                                            <div className="rounded-full bg-white bg-opacity-80 p-2">
                                                                <PlayCircle className="h-8 w-8 text-purple-600" />
                                                            </div>
                                                        </div>

                                                        {/* Duration badge */}
                                                        <div className="absolute bottom-2 right-2 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">
                                                            {getDurationString(video.duration)}
                                                        </div>
                                                    </div>

                                                    <div className="p-3">
                                                        <div className="flex justify-between items-start mb-1">
                                                            <h3
                                                                className="font-medium text-gray-900 hover:text-purple-600 cursor-pointer line-clamp-1"
                                                                onClick={() => viewDetails(video)}
                                                            >
                                                                {video.title}
                                                            </h3>
                                                            <button
                                                                onClick={() => toggleStar(video.id)}
                                                                className="text-gray-400 hover:text-amber-500"
                                                            >
                                                                <Star size={16} fill={video.is_starred ? 'currentColor' : 'none'} className={video.is_starred ? 'text-amber-500' : ''} />
                                                            </button>
                                                        </div>

                                                        <p className="text-xs text-gray-500 mb-2">
                                                            {formatDate(video.created_at)}
                                                        </p>

                                                        <div className="flex mt-2 space-x-1">
                                                            <Button
                                                                onClick={() => viewDetails(video)}
                                                                className="flex-1 px-2 py-1 text-xs bg-purple-100 text-purple-700 rounded hover:bg-purple-200"
                                                            >
                                                                View
                                                            </Button>
                                                            <Button
                                                                onClick={() => downloadVideo(video)}
                                                                className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                                                            >
                                                                <Download size={12} />
                                                            </Button>
                                                            <Button
                                                                onClick={() => shareVideo(video)}
                                                                className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                                                            >
                                                                <Share size={12} />
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        // List View
                                        <div className="overflow-hidden rounded-lg border border-gray-200">
                                            <table className="min-w-full divide-y divide-gray-200">
                                                <thead className="bg-gray-50">
                                                <tr>
                                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                        Video
                                                    </th>
                                                    <th scope="col" className="hidden md:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                        Created
                                                    </th>
                                                    <th scope="col" className="hidden lg:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                        Duration
                                                    </th>
                                                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                        Actions
                                                    </th>
                                                </tr>
                                                </thead>
                                                <tbody className="bg-white divide-y divide-gray-200">
                                                {filteredVideos.map(video => (
                                                    <tr
                                                        key={video.id}
                                                        ref={video.task_id === highlightedVideoId ? highlightedRef : null}
                                                        className={`hover:bg-gray-50 ${video.task_id === highlightedVideoId ? 'bg-purple-50' : ''}`}
                                                    >
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="flex items-center">
                                                                {/* Updated to use a more portrait-like aspect ratio */}
                                                                <div className="flex-shrink-0 h-16 w-12 relative">
                                                                    <img
                                                                        src={video.thumbnail_url}
                                                                        alt={video.title}
                                                                        className="h-16 w-12 object-cover rounded"
                                                                    />
                                                                    <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-30 opacity-0 hover:opacity-100 transition-opacity">
                                                                        <PlayCircle className="h-6 w-6 text-white" />
                                                                    </div>
                                                                </div>
                                                                <div className="ml-4">
                                                                    <div className="flex items-center">
                                                                        <div
                                                                            className="text-sm font-medium text-gray-900 hover:text-purple-600 cursor-pointer"
                                                                            onClick={() => viewDetails(video)}
                                                                        >
                                                                            {video.title}
                                                                        </div>
                                                                        {video.is_starred && (
                                                                            <Star size={14} className="ml-1 text-amber-500" fill="currentColor" />
                                                                        )}
                                                                    </div>
                                                                    <div className="text-xs text-gray-500 line-clamp-1 max-w-xs">
                                                                        {video.description}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="hidden md:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                            {formatDate(video.created_at)}
                                                        </td>
                                                        <td className="hidden lg:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                            {getDurationString(video.duration)}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                            <div className="flex justify-end space-x-2">
                                                                <button
                                                                    onClick={() => viewDetails(video)}
                                                                    className="text-purple-600 hover:text-purple-800"
                                                                >
                                                                    View
                                                                </button>
                                                                <button
                                                                    onClick={() => toggleStar(video.id)}
                                                                    className={`${video.is_starred ? 'text-amber-500' : 'text-gray-400'} hover:text-amber-600`}
                                                                >
                                                                    <Star size={16} fill={video.is_starred ? 'currentColor' : 'none'} />
                                                                </button>
                                                                <button
                                                                    onClick={() => downloadVideo(video)}
                                                                    className="text-gray-600 hover:text-gray-800"
                                                                >
                                                                    <Download size={16} />
                                                                </button>
                                                                <button
                                                                    onClick={() => shareVideo(video)}
                                                                    className="text-gray-600 hover:text-gray-800"
                                                                >
                                                                    <Share size={16} />
                                                                </button>
                                                                <button
                                                                    onClick={() => confirmDeleteVideo(video)}
                                                                    className="text-red-600 hover:text-red-800"
                                                                >
                                                                    <Trash2 size={16} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        {/* Delete confirmation modal */}
                        {showDeleteConfirm && (
                            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                                <div className="bg-white rounded-lg max-w-md w-full p-6">
                                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Delete Video</h3>
                                    <p className="text-gray-600 mb-6">
                                        Are you sure you want to delete "{videoToDelete?.title}"? This action cannot be undone.
                                    </p>
                                    <div className="flex justify-end space-x-3">
                                        <Button
                                            onClick={() => setShowDeleteConfirm(false)}
                                            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            onClick={deleteVideo}
                                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                                        >
                                            Delete
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </MBox>
    );
};

export default UserVideos;
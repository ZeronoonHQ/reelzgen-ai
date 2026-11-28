import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '@/components/ui/select';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import VideoCard from '../components/VideoCard';
import { Box, CssVarsProvider } from "@mui/joy";
import {
    Home,
    ChevronRight,
    ArrowLeft,
    Plus,
    Search,
    Filter,
    LayoutGrid,
    List,
    Video,
    Trash2,
    Zap
} from 'lucide-react';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";

const CreatorsLibraryPage = () => {
    const router = useNavigate();
    const [creators, setCreators] = useState([]);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState('');
    const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'processing', 'completed', 'failed'
    const [sortOrder, setSortOrder] = useState('newest'); // 'newest', 'oldest', 'a-z', 'z-a'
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
        if (userId) {
            fetchUserCreators();
        }
    }, [userId, filterStatus, sortOrder, searchQuery]);

    const fetchUserCreators = async () => {
        setLoading(true);
        try {
            let query = supabase
                .from('creators')
                .select(`
          *,
          ai_models(*)
        `)
                .eq('user_id', userId);

            // Apply status filter
            if (filterStatus !== 'all') {
                query = query.eq('status', filterStatus);
            }

            // Apply search filter if query exists
            if (searchQuery) {
                query = query.ilike('name', `%${searchQuery}%`);
            }

            // Apply sorting
            switch (sortOrder) {
                case 'newest':
                    query = query.order('created_at', { ascending: false });
                    break;
                case 'oldest':
                    query = query.order('created_at', { ascending: true });
                    break;
                case 'a-z':
                    query = query.order('name', { ascending: true });
                    break;
                case 'z-a':
                    query = query.order('name', { ascending: false });
                    break;
                default:
                    query = query.order('created_at', { ascending: false });
            }

            const { data, error } = await query;

            if (error) {
                console.error('Supabase error:', error);
                toast.error('Failed to load your creators');
                return;
            }

            setCreators(data || []);
        } catch (err) {
            console.error('Unexpected error:', err);
            toast.error('Something went wrong while fetching creators');
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteCreator = async (creatorId) => {
        const confirmed = window.confirm('Are you sure you want to delete this creator?');
        if (!confirmed) return;

        try {
            const { error } = await supabase
                .from('creators')
                .delete()
                .eq('id', creatorId)
                .eq('user_id', userId); // Safety check

            if (error) throw error;

            // Update local state
            setCreators(creators.filter(creator => creator.id !== creatorId));
            toast.success('Creator deleted successfully');
        } catch (error) {
            console.error('Error deleting creator:', error);
            toast.error('Failed to delete creator');
        }
    };

    const handleCreatorClick = (creatorId) => {
        router(`/creators/${creatorId}`);
    };

    const renderGridView = () => {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {creators.map((creator) => {
                    // Get the latest video for this creator, if any
                    const latestVideo = creator.videos && creator.videos.length > 0
                        ? creator.videos.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]
                        : null;

                    return (
                        <div key={creator.id} onClick={() => handleCreatorClick(creator.id)} className="cursor-pointer">
                            {latestVideo ? (
                                <VideoCard
                                    video={{
                                        ...latestVideo,
                                        avatars: {
                                            image_url: creator.ai_models?.image_url,
                                            name: creator.name
                                        }
                                    }}
                                    onDelete={(e) => {
                                        e.stopPropagation();
                                        handleDeleteCreator(creator.id);
                                    }}
                                />
                            ) : (
                                <Card className="overflow-hidden hover:shadow-md transition-shadow">
                                    <div className="aspect-video relative bg-gray-100 flex items-center justify-center">
                                        {creator.ai_models?.image_url ? (
                                            <img
                                                src={creator.ai_models.image_url}
                                                alt={creator.name}
                                                className="object-cover w-full h-full"
                                            />
                                        ) : (
                                            <div className="text-gray-400">
                                                <Video size={32} />
                                            </div>
                                        )}
                                        <div
                                            className="absolute top-2 right-2 bg-gray-800 bg-opacity-70 rounded-full p-1 text-white hover:bg-red-500"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDeleteCreator(creator.id);
                                            }}
                                        >
                                            <Trash2 size={16} />
                                        </div>
                                    </div>
                                    <CardContent className="p-4">
                                        <div className="flex items-center gap-3 mb-2">
                                            {creator.ai_models?.image_url && (
                                                <img
                                                    src={creator.ai_models.image_url}
                                                    alt="Creator"
                                                    className="w-8 h-8 rounded-full object-cover"
                                                />
                                            )}
                                            <h3 className="font-medium truncate">
                                                {creator.name || 'Untitled Creator'}
                                            </h3>
                                        </div>
                                        <p className="text-xs text-gray-500">
                                            Created {new Date(creator.created_at).toLocaleDateString()}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {creator.videos?.length || 0} videos
                                        </p>
                                    </CardContent>
                                </Card>
                            )}
                        </div>
                    );
                })}

                {/* New Creator Card */}
                <Card
                    className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow border-dashed border-2 border-gray-300 bg-gray-50"
                    onClick={() => router('/video-model')}
                >
                    <div className="aspect-video flex items-center justify-center">
                        <div className="text-center p-4">
                            <div className="mx-auto w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 mb-2">
                                <Plus size={24} />
                            </div>
                            <p className="font-medium text-sm">Create New Creator</p>
                            <p className="text-xs text-gray-500 mt-1">Generate a new avatar video</p>
                        </div>
                    </div>
                </Card>
            </div>
        );
    };

    const renderListView = () => {
        return (
            <div className="space-y-3">
                {creators.map((creator) => {
                    // Get the latest video for this creator, if any
                    const latestVideo = creator.videos && creator.videos.length > 0
                        ? creator.videos.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]
                        : null;

                    return (
                        <Card
                            key={creator.id}
                            className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                            onClick={() => handleCreatorClick(creator.id)}
                        >
                            <div className="flex p-3">
                                <div className="w-24 h-16 bg-gray-100 mr-4 rounded overflow-hidden shrink-0">
                                    {latestVideo?.video_url ? (
                                        <video
                                            src={latestVideo.video_url}
                                            className="object-cover w-full h-full"
                                            poster={creator.ai_models?.image_url}
                                        />
                                    ) : creator.ai_models?.image_url ? (
                                        <img
                                            src={creator.ai_models.image_url}
                                            alt={creator.name}
                                            className="object-cover w-full h-full"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                                            <Video size={20} />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-start mb-1">
                                        <p className="font-medium text-sm truncate pr-2">{creator.name || 'Untitled Creator'}</p>
                                        <button
                                            className="text-gray-400 hover:text-red-500"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDeleteCreator(creator.id);
                                            }}
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-500 mb-1">
                                        Created: {new Date(creator.created_at).toLocaleDateString()}
                                    </p>
                                    <p className="text-xs text-gray-500 truncate">
                                        {creator.videos?.length || 0} videos • {creator.ai_models?.status || 'No Model'}
                                    </p>
                                </div>
                            </div>
                        </Card>
                    );
                })}

                {/* New Creator Card */}
                <Card
                    className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow border-dashed border-2 border-gray-300 bg-gray-50"
                    onClick={() => router('/video-model')}
                >
                    <div className="flex p-4">
                        <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 mr-4">
                            <Plus size={20} />
                        </div>
                        <div>
                            <p className="font-medium">Create New Creator</p>
                            <p className="text-xs text-gray-500 mt-1">Generate a new avatar video</p>
                        </div>
                    </div>
                </Card>
            </div>
        );
    };

    const renderSkeletonLoader = () => {
        if (viewMode === 'grid') {
            return (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    {Array(8).fill().map((_, i) => (
                        <Card key={i} className="overflow-hidden">
                            <Skeleton className="aspect-video w-full" />
                            <CardContent className="p-3">
                                <Skeleton className="h-5 w-full mb-2" />
                                <Skeleton className="h-3 w-1/2" />
                            </CardContent>
                        </Card>
                    ))}
                </div>
            );
        } else {
            return (
                <div className="space-y-3">
                    {Array(5).fill().map((_, i) => (
                        <Card key={i} className="overflow-hidden">
                            <div className="flex p-3">
                                <Skeleton className="w-24 h-16 mr-4 rounded" />
                                <div className="flex-1">
                                    <Skeleton className="h-5 w-3/4 mb-2" />
                                    <Skeleton className="h-3 w-1/2 mb-2" />
                                    <Skeleton className="h-3 w-2/3" />
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            );
        }
    };

    return (
        <CssVarsProvider disableTransitionOnChange>
            <Box sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>

                {/* Sidebar: Visible only on small and larger screens */}
                <Box
                    sx={{
                        display: {xs: "none", sm: "block"},
                        width: "auto", // Adjust width dynamically
                    }}
                >
                    <Sidebar/>


                </Box>
            <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
                {/*<Header />*/}
                {/*<Box sx={{ display: { xs: 'none', sm: 'block' }, width: 'auto' }}>*/}
                {/*    <Sidebar />*/}
                {/*</Box>*/}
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
                                    <li><span className="text-gray-800 text-xs font-medium">Creators Library</span></li>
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
                                        <span className="text-purple-700 font-medium">5+ credits</span> needed for a video
                                    </div>
                                    <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                                </div>
                            </div>
                        </div>

                        {/* Page Header */}
                        <div className="flex justify-between items-center">
                            <h1 className="text-2xl font-bold">Creators Library</h1>
                            <Button
                                onClick={() => router('/video-model')}
                                disabled={userCredits < 5}
                            >
                                <Plus size={16} className="mr-2" />
                                New Creator
                            </Button>
                        </div>

                        {/* Filters and Search */}
                        <div className="flex flex-col sm:flex-row gap-3">
                            <div className="flex-1">
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                    <Input
                                        placeholder="Search creators..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-10"
                                    />
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <Select
                                    value={filterStatus}
                                    onValueChange={setFilterStatus}
                                >
                                    <SelectTrigger className="w-40">
                                        <Filter size={16} className="mr-2 text-gray-500" />
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Status</SelectItem>
                                        <SelectItem value="processing">Processing</SelectItem>
                                        <SelectItem value="completed">Completed</SelectItem>
                                        <SelectItem value="failed">Failed</SelectItem>
                                    </SelectContent>
                                </Select>

                                <Select
                                    value={sortOrder}
                                    onValueChange={setSortOrder}
                                >
                                    <SelectTrigger className="w-40">
                                        <SelectValue placeholder="Sort by" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="newest">Newest First</SelectItem>
                                        <SelectItem value="oldest">Oldest First</SelectItem>
                                        <SelectItem value="a-z">A-Z</SelectItem>
                                        <SelectItem value="z-a">Z-A</SelectItem>
                                    </SelectContent>
                                </Select>

                                <div className="flex rounded-md overflow-hidden border">
                                    <Button
                                        variant={viewMode === 'grid' ? 'default' : 'outline'}
                                        className={`rounded-none ${viewMode === 'grid' ? '' : 'bg-white'}`}
                                        onClick={() => setViewMode('grid')}
                                        size="icon"
                                    >
                                        <LayoutGrid size={18} />
                                    </Button>
                                    <Button
                                        variant={viewMode === 'list' ? 'default' : 'outline'}
                                        className={`rounded-none ${viewMode === 'list' ? '' : 'bg-white'}`}
                                        onClick={() => setViewMode('list')}
                                        size="icon"
                                    >
                                        <List size={18} />
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {/* Creators List/Grid */}
                        <div className="mt-6">
                            {loading ? (
                                renderSkeletonLoader()
                            ) : creators.length === 0 ? (
                                <Card className="p-8 text-center">
                                    <div className="mx-auto w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-4">
                                        <Video size={28} />
                                    </div>
                                    <h3 className="text-lg font-medium mb-2">No creators found</h3>
                                    <p className="text-gray-500 mb-6">
                                        {searchQuery ?
                                            'No creators match your search criteria.' :
                                            'You haven\'t created any avatar creators yet.'
                                        }
                                    </p>
                                    <Button
                                        onClick={() => router('/video-model')}
                                        disabled={userCredits < 5}
                                    >
                                        <Plus size={16} className="mr-2" />
                                        Create Your First Creator
                                    </Button>
                                </Card>
                            ) : viewMode === 'grid' ? (
                                renderGridView()
                            ) : (
                                renderListView()
                            )}
                        </div>
                    </div>
                </main>
            </div>
            </Box>
        </CssVarsProvider>
    );
};

export default CreatorsLibraryPage;
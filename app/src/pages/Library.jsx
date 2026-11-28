import * as React from 'react';
import { useState, useEffect, useContext } from 'react';
import { CssVarsProvider } from '@mui/joy';
import { useNavigate } from 'react-router-dom';
import {
  Home,
  ChevronRight,
  Download,
  Filter,
  Search,
  RefreshCw,
  Video,
  Clock,
  CheckCircle,
  Check,
  AlertCircle,
  X,
  ArrowLeft
} from 'lucide-react';
import {Box} from "@mui/joy";
import supabase from '../../utils/supabase.ts';


import VideoPublishModal from './VideoPublishModal';

import { 
  FaLinkedin, 
  FaTwitter as BrandTwitter, 
  FaTiktok as BrandTiktok, 
  FaShare,
  FaGithub, 
  FaYoutube as BrandYoutube,
  FaInstagram as BrandInstagram
} from 'react-icons/fa';

// Import your local components
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';

import Snackbar from '@mui/joy/Snackbar';
import { API_URL } from '@/config';


export default function VideoLibrary() {
  const navigate = useNavigate();
  const [highlightedVideoId, setHighlightedVideoId] = useState(null);


  
  // State management
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDirection, setSortDirection] = useState('desc');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedVideos, setSelectedVideos] = useState([]);
const [publishModalOpen, setPublishModalOpen] = useState(false);
const [selectMode, setSelectMode] = useState(false);
const [userId, setUserId] = useState('');
const [open, setOpen] = useState(false);
  const [videoState, setVideoState] = useState({
    id: null,
    status: 'idle', // idle, processing, completed, error
    url: null,
    progress: 0
  });
  const [videoGenerationState, setVideoGenerationState] = useState({
    status: 'idle',
    userID: null, // Start with null instead of user.id
    videoUrl: null,
    progress: 0,
    error: null
  });

  const toggleVideoSelection = (video) => {
    if (selectedVideos.some(v => v.id === video.id)) {
      setSelectedVideos(selectedVideos.filter(v => v.id !== video.id));
    } else {
      setSelectedVideos([...selectedVideos, video]);
    }
  };
  

  // Fetch videos from Supabase
  const fetchVideos = async () => {
    try {
      setLoading(true);
      
      // Start with base query
      let query = supabase
        .from('videos')
        .select('*');
      
      // Apply filters
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }
      
      // Apply search if provided
      if (searchQuery) {
        query = query.ilike('title', `%${searchQuery}%`);
      }
      
      // Apply sorting
      query = query.order(sortBy, { ascending: sortDirection === 'asc' });
      
      const { data, error: fetchError } = await query;
      
      if (fetchError) throw fetchError;
      
      setVideos(data || []);
      setError(null);
    } catch (err) {
      console.error('Error fetching videos:', err);
      setError('Failed to load videos. Please try again.');
      setVideos([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {

    const fetchUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();

        
        if (user) {
          const id = user.id || '';

          setUserId(id);
          
          // Don't update videoGenerationState here
          // This state update should happen after userId is confirmed
        } else {
          console.error("No authenticated user found");
          setError("Authentication required. Please log in again.");
        }
      } catch (error) {
        console.error("Error fetching user:", error);
        setError("Failed to retrieve user information");
      }
    };
    
    fetchUser();
  }, []);

  useEffect(() => {
    // Check if there's a highlighted video from URL params
    const urlParams = new URLSearchParams(window.location.search);
    const highlightId = urlParams.get('highlight');
    if (highlightId) {
        setHighlightedVideoId(highlightId);
    }
    
    // Load user's videos
    loadUserVideos();
    
    // Set up polling for processing videos
    const pollingInterval = setInterval(() => {
        updateProcessingVideos();
    }, 5000); // Poll every 5 seconds
    
    return () => clearInterval(pollingInterval);
}, []);

async function loadUserVideos() {
  try {
      setLoading(true);
      const response = await fetch(`/reelzgen/user-videos/${userId}`);
      if (response.ok) {
          const data = await response.json();
          setVideos(data.videos);
      }
  } catch (error) {
      console.error('Error loading videos:', error);
  } finally {
      setLoading(false);
  }
}

async function updateProcessingVideos() {
  // Find videos that are still processing
  const processingVideos = videos.filter(
      video => video.status === 'processing' || video.status === 'pending'
  );
  
  if (processingVideos.length === 0) return;
  
  // Check status for each processing video
  const updatedVideos = [...videos];
  let hasUpdates = false;
  
  for (const video of processingVideos) {
      try {
          const response = await fetch(`/reelzgen/video-status/${video.videoId}`);
          if (response.ok) {
              const status = await response.json();
              
              // Find and update this video's status
              const index = updatedVideos.findIndex(v => v.videoId === video.videoId);
              if (index !== -1) {
                  updatedVideos[index] = {
                      ...updatedVideos[index],
                      ...status
                  };
                  hasUpdates = true;
                  
                  // Show notification if a video completes
                  if (status.status === 'completed' && video.status !== 'completed') {
                    setOpen(true);
                  }

              }
          }
      } catch (error) {
          console.error(`Error checking status for video ${video.videoId}:`, error);
      }
  }
  
  if (hasUpdates) {
      setVideos(updatedVideos);
  }
}

  const pollVideoStatus = async (videoId) => {
    try {
      const response = await fetch(`${API_URL}/reelzgen/video-status/${videoId}`);
      
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.status === 'completed') {
        // Video is ready - Define fullUrl before using it
        const fullUrl = data.url ? `${API_URL}${data.url}` : null;
        
        setVideoState(prev => ({
          ...prev,
          id: videoId,
          status: data.status,
          url: fullUrl,
          progress: 100
        }));
        
        setVideoGenerationState({
          status: 'completed',
          videoId: videoId, // Use videoId consistently (not data.videoId)
          videoUrl: fullUrl,
          progress: 100,
          error: null
        });
        
        // Update the video status in Supabase
        const { error } = await supabase
          .from('videos')
          .update({
            status: 'completed',
            progress: 100,
            url: fullUrl,
            updated_at: new Date().toISOString()
          })
          .eq('video_id', videoId);
        
        if (error) {
          console.error('Error updating video status in Supabase:', error);
        }
        
        // Clear the processing ID from localStorage
        localStorage.removeItem('processingVideoId');
        
      } else if (data.status === 'processing') {
        // Still processing, update progress if available
        const progress = data.progress || 0;
        
        setVideoState(prev => ({
          ...prev,
          id: videoId,
          status: data.status,
          progress: progress
        }));
        
        setVideoGenerationState(prevState => ({
          ...prevState,
          status: 'processing',
          videoId: videoId, // Ensure this is consistent
          progress: progress
        }));
        
        // Update progress in Supabase
        const { error } = await supabase
          .from('videos')
          .update({
            status: 'processing',
            progress: progress,
            updated_at: new Date().toISOString()
          })
          .eq('video_id', videoId);
        
        if (error) {
          console.error('Error updating video progress in Supabase:', error);
        }
        
        // Poll again in 3 seconds
        setTimeout(() => pollVideoStatus(videoId), 3000);
      } else if (data.status === 'failed') {
        throw new Error(data.error || 'Video generation failed');
      } else {
        // Handle other statuses (queued, etc.)
        setVideoState(prev => ({
          ...prev,
          id: videoId,
          status: data.status,
          progress: data.progress || 0
        }));
        
        // Poll again in 3 seconds
        setTimeout(() => pollVideoStatus(videoId), 3000);
      }
    } catch (error) {
      console.error('Error polling video status:', error);
      
      setVideoState(prev => ({
        ...prev,
        id: videoId,
        status: 'error'
      }));
      
      setVideoGenerationState(prevState => ({
        ...prevState,
        status: 'error',
        videoId: videoId,
        error: error.message
      }));
      
      // Update status in Supabase
      const { error: supabaseError } = await supabase
        .from('videos')
        .update({
          status: 'failed',
          updated_at: new Date().toISOString()
        })
        .eq('video_id', videoId);
      
      if (supabaseError) {
        console.error('Error updating video failure in Supabase:', supabaseError);
      }
      
      // Clear the processing ID from localStorage
      localStorage.removeItem('processingVideoId');
    }
  };

  useEffect(() => {
    const processingVideoId = localStorage.getItem('processingVideoId');
    if (processingVideoId) {
      pollVideoStatus(processingVideoId);
    }
  }, []);

  // Initial fetch and set up real-time subscription
  useEffect(() => {
    fetchVideos();
    
    // Set up real-time subscription to videos table
    const subscription = supabase
      .channel('videos_changes')
      .on('postgres_changes', { 
        event: 'UPDATE', 
        schema: 'public', 
        table: 'videos' 
      }, (payload) => {
        console.log('Change received!', payload);
        fetchVideos(); // Refresh videos when changes occur
      })
      .subscribe();
    
    // Clean up subscription
    return () => {
      subscription.unsubscribe();
    };
  }, [searchQuery, statusFilter, sortBy, sortDirection]);

  // Poll for status updates for processing videos
  useEffect(() => {
    const processingVideos = videos.filter(video => video.status === 'processing');
    
    if (processingVideos.length === 0) return;
    
    const intervalId = setInterval(() => {
      // Check status for each processing video
      processingVideos.forEach(async (video) => {
        try {
          const response = await fetch(`${API_URL}/reelzgen/video-status/${video.video_id}`);
          const data = await response.json();
          
          if (data.status !== 'processing') {
            // Update the video status in Supabase if changed
            await supabase
              .from('videos')
              .update({ 
                status: data.status,
                url: data.url || video.url,
                updated_at: new Date().toISOString()
              })
              .eq('id', video.id);
            
            // This will trigger the real-time subscription
          }
        } catch (error) {
          console.error(`Error checking status for video ${video.job_id}:`, error);
        }
      });
    }, 5000); // Poll every 5 seconds
    
    return () => clearInterval(intervalId);
  }, [videos]);

  // Handle download
  const handleDownload = (video) => {
    if (!video.url) return;
    
    // Create a temporary anchor element
    const a = document.createElement('a');
    a.href = video.url;
    a.download = `${video.title.substring(0, 30).replace(/\s+/g, '-')}.mp4`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Status badge component
  const StatusBadge = ({ status }) => {
    let color, Icon, label;
    
    switch (status) {
      case 'processing':
        color = 'bg-yellow-100 text-yellow-800';
        Icon = Clock;
        label = 'Processing';
        break;
      case 'completed':
        color = 'bg-green-100 text-green-800';
        Icon = CheckCircle;
        label = 'Completed';
        break;
      case 'failed':
        color = 'bg-red-100 text-red-800';
        Icon = AlertCircle;
        label = 'Failed';
        break;
      default:
        color = 'bg-gray-100 text-gray-800';
        Icon = Clock;
        label = 'Pending';
    }
    
    return (
      <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${color}`}>
        <Icon size={12} className="mr-1" />
        {label}
      </div>
    );
  };

  // Filter panel component
  const FilterPanel = () => (
    <div className={`absolute right-0 top-full mt-2 bg-white rounded-lg shadow-lg border border-gray-200 p-4 w-72 z-10 transition-all ${isFilterOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-medium text-gray-800">Filter Videos</h3>
        <button 
          onClick={() => setIsFilterOpen(false)}
          className="p-1 rounded-full hover:bg-gray-100"
        >
          <X size={16} />
        </button>
      </div>
      
      <div className="mb-4">
        <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full p-2 border border-gray-300 rounded-md text-sm"
        >
          <option value="all">All statuses</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
      </div>
      
      <div className="mb-4">
        <label className="block text-xs font-medium text-gray-700 mb-1">Sort by</label>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="w-full p-2 border border-gray-300 rounded-md text-sm"
        >
          <option value="created_at">Creation Date</option>
          <option value="title">Title</option>
          <option value="status">Status</option>
        </select>
      </div>
      
      <div className="mb-4">
        <label className="block text-xs font-medium text-gray-700 mb-1">Direction</label>
        <div className="flex gap-2">
          <button
            onClick={() => setSortDirection('asc')}
            className={`flex-1 py-1 px-2 text-sm rounded-md ${sortDirection === 'asc' ? 'bg-purple-100 text-purple-700 border border-purple-300' : 'bg-gray-100 text-gray-700 border border-gray-200'}`}
          >
            Ascending
          </button>
          <button
            onClick={() => setSortDirection('desc')}
            className={`flex-1 py-1 px-2 text-sm rounded-md ${sortDirection === 'desc' ? 'bg-purple-100 text-purple-700 border border-purple-300' : 'bg-gray-100 text-gray-700 border border-gray-200'}`}
          >
            Descending
          </button>
        </div>
      </div>
      
      <button
        onClick={() => {
          setStatusFilter('all');
          setSortBy('created_at');
          setSortDirection('desc');
        }}
        className="w-full py-2 text-sm text-purple-600 hover:text-purple-800"
      >
        Reset filters
      </button>
    </div>
  );

  return (
    <CssVarsProvider disableTransitionOnChange>
      <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
        <Header />
<Box
                    sx={{
                        display: { xs: 'none', sm: 'block' }, // Hide on extra small screens
                        width: 'auto', // Keep width dynamic for larger screens
                    }}
                >
                  <Sidebar />
                </Box>
        <main className="flex-1 flex flex-col w-full h-full overflow-auto">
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
                  <li className="mx-1">
                    <ChevronRight size={14} className="text-gray-400" />
                  </li>
                  <li>
                    <a href="/dashboard" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                      AI Studio
                    </a>
                  </li>
                  <li className="mx-1">
                    <ChevronRight size={14} className="text-gray-400" />
                  </li>
                  <li>
                    <span className="text-gray-800 text-xs font-medium">Video Library</span>
                  </li>
                </ol>
              </nav>
            </div>
            
            {/* Back button */}
            <div>
              <a href="/dashboard" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                <ArrowLeft size={16} className="mr-1" />
                Back to dashboard
              </a>
            </div>
            
            {/* Page Header */}
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Video Library</h1>
              <p className="text-gray-500 mt-1">
                Manage and access all your AI-generated videos
              </p>
            </div>
            
            {/* Error display */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
                <p className="font-medium">Error</p>
                <p className="text-sm">{error}</p>
                <button 
                  onClick={fetchVideos} 
                  className="mt-2 text-sm font-medium text-red-700 hover:text-red-800 inline-flex items-center"
                >
                  <RefreshCw size={14} className="mr-1" />
                  Try again
                </button>
              </div>
            )}
            
            {/* Search and filters */}
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
              <div className="flex flex-col sm:flex-row gap-3">
                {/* Search input */}
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search size={18} className="text-gray-400" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search videos by title..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  />
                </div>
                
                {/* Filter button */}
                <div className="relative">
                  <button
                    onClick={() => setIsFilterOpen(!isFilterOpen)}
                    className={`py-2 px-4 rounded-lg border text-sm inline-flex items-center ${isFilterOpen ? 'bg-purple-50 border-purple-200 text-purple-700' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'}`}
                  >
                    <Filter size={16} className="mr-2" />
                    Filter
                    {statusFilter !== 'all' && <span className="ml-1 w-2 h-2 bg-purple-500 rounded-full"></span>}
                  </button>
                  
                  <FilterPanel />
                </div>

                <button
  onClick={() => setSelectMode(!selectMode)}
  className={`py-2 px-4 rounded-lg border text-sm inline-flex items-center ${
    selectMode ? 'bg-purple-50 border-purple-200 text-purple-700' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
  }`}
>
  {selectMode ? 'Cancel Selection' : 'Select Videos'}
</button>

{/* Conditionally show Publish button when videos are selected */}
{selectMode && selectedVideos.length > 0 && (
  <button
    onClick={() => setPublishModalOpen(true)}
    className="py-2 px-4 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 inline-flex items-center"
  >
    <FaShare size={16} className="mr-2" />
    Publish {selectedVideos.length} Video{selectedVideos.length !== 1 ? 's' : ''}
  </button>
)}
                
                {/* Create new button */}
                <button
                  onClick={() => navigate('/create')}
                  className="py-2 px-4 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 inline-flex items-center"
                >
                  <Video size={16} className="mr-2" />
                  Create New Video
                </button>
              </div>
            </div>
            
            {/* Loading state */}
            {loading && (
              <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center">
                <div className="animate-spin w-12 h-12 border-4 border-purple-200 rounded-full border-t-purple-600 mb-4"></div>
                <h3 className="text-lg font-medium text-gray-800">Loading your videos...</h3>
                <p className="text-gray-500 mt-1">Please wait while we fetch your video library</p>
              </div>
            )}
            
            {/* Videos grid */}
{!loading && videos.length > 0 && (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
    {videos.map((video) => (
      <div key={video.id}  className="bg-white rounded-lg overflow-hidden shadow-sm border border-gray-100 flex flex-col">
        {/* Video thumbnail - Fixed aspect ratio container */}
        <div className="relative aspect-video bg-gray-100 overflow-hidden">
          {video.thumbnail_url ? (
            <img 
              src={video.thumbnail_url} 
              alt={video.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-200">
              <Video size={32} className="text-gray-400" />
            </div>
          )}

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
          
          {/* Status badge */}
          <div className="absolute top-2 right-2">
            <StatusBadge status={video.status} />
          </div>
        </div>
        
        {/* Video info */}
        <div className="p-4 flex flex-col flex-1">
          <h3 className="text-sm font-medium text-gray-800 mb-1 line-clamp-1">
            {video.title}
          </h3>
          
          <p className="text-xs text-gray-500 mb-2">
            Created: {new Date(video.created_at).toLocaleDateString()}
          </p>
          
          {/* Progress indicator for processing videos */}
          {video.status === 'processing' && video.progress !== undefined && (
            <div className="mt-1 mb-2">
              <div className="w-full bg-gray-200 rounded-full h-1.5">
                <div 
                  className="bg-yellow-500 h-1.5 rounded-full" 
                  style={{ width: `${video.progress || 0}%` }}
                ></div>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {video.progress || 0}% complete
              </p>
            </div>
          )}
          
          {/* Error message for failed videos */}
          {video.status === 'failed' && video.error && (
            <p className="text-xs text-red-500 mb-2 line-clamp-2">
              Error: {video.error}
            </p>
          )}
          
          <div className="mt-auto pt-2 flex">
            {/* View button for all videos */}
            <button
              onClick={() => navigate(`/video-details?id=${video.id}`)}
              className="flex-1 py-1.5 text-sm text-gray-600 hover:text-gray-800"
            >
              View Details
            </button>
            
            {/* Download button for completed videos */}
            {video.status === 'completed' && (
              <button
                onClick={() => handleDownload(video)}
                className="flex-1 py-1.5 text-sm text-purple-600 font-medium hover:text-purple-800 inline-flex items-center justify-center"
              >
                <Download size={14} className="mr-1.5" />
                Download
              </button>
            )}
            
            {/* Retry button for failed videos */}
            {video.status === 'failed' && (
              <button
                onClick={() => {
                  // Navigate to generation page with the same prompt
                  navigate(`/generate?query=${encodeURIComponent(video.title)}`);
                }}
                className="flex-1 py-1.5 text-sm text-red-600 font-medium hover:text-red-800 inline-flex items-center justify-center"
              >
                <RefreshCw size={14} className="mr-1.5" />
                Retry
              </button>
            )}
          </div>
        </div>
      </div>
    ))}
  </div>
)}
            
            {/* Empty state */}
            {!loading && videos.length === 0 && (
              <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center">
                <div className="bg-gray-100 p-4 rounded-full mb-4">
                  <Video size={32} className="text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-800">No videos found</h3>
                <p className="text-gray-500 mt-1 mb-4 text-center">
                  {searchQuery || statusFilter !== 'all' 
                    ? "Try adjusting your search or filters to find your videos"
                    : "You haven't created any videos yet. Get started by creating your first video!"}
                </p>
                {searchQuery || statusFilter !== 'all' ? (
                  <button 
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 inline-flex items-center"
                  >
                    <RefreshCw size={16} className="mr-2" />
                    Clear Filters
                  </button>
                ) : (
                  <button 
                    onClick={() => navigate('/create')}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 inline-flex items-center"
                  >
                    <Video size={16} className="mr-2" />
                    Create Your First Video
                  </button>
                )}
              </div>
            )}
          </div>
        </main>

        <VideoPublishModal
  open={publishModalOpen}
  onClose={() => {
    setPublishModalOpen(false);
    // Optionally: setSelectMode(false);
    // Optionally: setSelectedVideos([]);
  }}
  selectedVideos={selectedVideos}
  userToken={localStorage.getItem('userToken')} // Adjust based on how you store user tokens
/>
  
<Snackbar
        autoHideDuration={4000}
        open={open}
        variant="outlined"
        color="success"
        onClose={(event, reason) => {
          if (reason === 'clickaway') {
            return;
          }
          setOpen(false);
        }}
      >
       Video is ready!
      </Snackbar>
        
      </div>
    </CssVarsProvider>

    
  );


}




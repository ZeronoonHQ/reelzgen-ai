import * as React from 'react';
import { useState, useEffect } from 'react';
import { CssVarsProvider } from '@mui/joy';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  Home,
  ChevronRight,
  Download,
  ArrowLeft,
  RefreshCw,
  Video,
  Clock,
  CheckCircle,
  AlertCircle,
  Share2,
  Calendar,
  Edit,
  Trash2,
  Play
} from 'lucide-react';

import {Box} from "@mui/joy";
import supabase from '../../utils/supabase.ts';

// Import your local components
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';

export default function VideoDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const videoId = searchParams.get('id');
  
  // State management
  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [slides, setSlides] = useState([]);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Fetch video details from Supabase
  const fetchVideoDetails = async () => {
    if (!videoId) {
      setError("No video ID provided");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      
      const { data, error: fetchError } = await supabase
        .from('videos')
        .select('*')
        .eq('id', videoId)
        .single();
      
      if (fetchError) throw fetchError;
      
      if (!data) {
        throw new Error("Video not found");
      }
      
      setVideo(data);
      
      // Parse slide data if available
      if (data.slide_data) {
        try {
          const parsedSlides = typeof data.slide_data === 'string' 
            ? JSON.parse(data.slide_data) 
            : data.slide_data;
          
          setSlides(Array.isArray(parsedSlides) ? parsedSlides : []);
        } catch (parseError) {
          console.error('Error parsing slide data:', parseError);
          setSlides([]);
        }
      }
      
      setError(null);
    } catch (err) {
      console.error('Error fetching video details:', err);
      setError(err.message || 'Failed to load video details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch and set up real-time subscription
  useEffect(() => {
    fetchVideoDetails();
    
    // Set up real-time subscription for this video
    if (videoId) {
      const subscription = supabase
        .channel(`video_${videoId}_changes`)
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'videos',
          filter: `id=eq.${videoId}`
        }, (payload) => {
          console.log('Video update received!', payload);
          fetchVideoDetails(); // Refresh video data when changes occur
        })
        .subscribe();
      
      // Clean up subscription
      return () => {
        subscription.unsubscribe();
      };
    }
  }, [videoId]);

  // Handle video playback controls
  useEffect(() => {
    let slideInterval;
    
    if (isPlaying && slides.length > 0) {
      slideInterval = setInterval(() => {
        setActiveSlideIndex(prevIndex => {
          const nextIndex = prevIndex + 1;
          if (nextIndex >= slides.length) {
            setIsPlaying(false); // Stop playing when reaching the end
            return prevIndex;
          }
          return nextIndex;
        });
      }, 3000); // Change slide every 3 seconds
    }
    
    return () => {
      if (slideInterval) clearInterval(slideInterval);
    };
  }, [isPlaying, slides.length]);

  // Handle download
  const handleDownload = () => {
    if (!video || !video.url) return;
    
    // Create a temporary anchor element
    const a = document.createElement('a');
    a.href = video.url;
    a.download = `${video.title.substring(0, 30).replace(/\s+/g, '-')}.mp4`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Handle delete
  const handleDelete = async () => {
    try {
      const { error: deleteError } = await supabase
        .from('videos')
        .delete()
        .eq('id', videoId);
      
      if (deleteError) throw deleteError;
      
      navigate('/video-library', { replace: true });
    } catch (err) {
      console.error('Error deleting video:', err);
      setError('Failed to delete video. Please try again.');
    } finally {
      setDeleteModalOpen(false);
    }
  };

  // Handle share
  const handleShare = () => {
    const shareUrl = `${window.location.origin}/shared-video/${videoId}`;
    
    // Try to use the navigator.share API if available (mobile devices)
    if (navigator.share) {
      navigator.share({
        title: video.title,
        text: `Check out this AI-generated video: ${video.title}`,
        url: shareUrl,
      });
    } else {
      // Fallback to clipboard copy
      navigator.clipboard.writeText(shareUrl).then(() => {
        alert('Share link copied to clipboard!');
      });
    }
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
      <div className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${color}`}>
        <Icon size={12} className="mr-1" />
        {label}
      </div>
    );
  };

  // Delete confirmation modal
  const DeleteModal = () => (
    <div className={`fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 ${deleteModalOpen ? 'block' : 'hidden'}`}>
      <div className="bg-white rounded-lg p-6 max-w-md mx-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Confirm Deletion</h3>
        <p className="text-gray-600 mb-4">
          Are you sure you want to delete this video? This action cannot be undone.
        </p>
        <div className="flex justify-end space-x-3">
          <button
            onClick={() => setDeleteModalOpen(false)}
            className="px-4 py-2 text-sm text-gray-700 hover:text-gray-900 rounded-lg hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            Delete
          </button>
        </div>
      </div>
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
                    <a href="/video-library" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                      Video Library
                    </a>
                  </li>
                  <li className="mx-1">
                    <ChevronRight size={14} className="text-gray-400" />
                  </li>
                  <li>
                    <span className="text-gray-800 text-xs font-medium">Video Details</span>
                  </li>
                </ol>
              </nav>
            </div>
            
            {/* Back button */}
            <div>
              <a href="/video-library" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                <ArrowLeft size={16} className="mr-1" />
                Back to Video Library
              </a>
            </div>
            
            {/* Loading state */}
            {loading && (
              <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center">
                <div className="animate-spin w-12 h-12 border-4 border-purple-200 rounded-full border-t-purple-600 mb-4"></div>
                <h3 className="text-lg font-medium text-gray-800">Loading video details...</h3>
                <p className="text-gray-500 mt-1">Please wait</p>
              </div>
            )}
            
            {/* Error display */}
            {error && !loading && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
                <p className="font-medium">Error</p>
                <p className="text-sm">{error}</p>
                <button 
                  onClick={fetchVideoDetails} 
                  className="mt-2 text-sm font-medium text-red-700 hover:text-red-800 inline-flex items-center"
                >
                  <RefreshCw size={14} className="mr-1" />
                  Try again
                </button>
              </div>
            )}
            
            {/* Video details content */}
            {!loading && !error && video && (
              <>
                {/* Header section with video metadata */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <StatusBadge status={video.status} />
                        {/* <span className="text-gray-500 text-xs">ID: {video.id}</span> */}
                      </div>
                      
                      <h1 className="text-xl font-bold text-gray-800 break-words">{video.title}</h1>
                      
                      <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                        <div className="flex items-center">
                          <Calendar size={14} className="mr-1" />
                          Created: {new Date(video.created_at).toLocaleDateString()}
                        </div>
                        {video.updated_at && (
                          <div className="flex items-center">
                            <RefreshCw size={14} className="mr-1" />
                            Updated: {new Date(video.updated_at).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-2">
                      {video.status === 'completed' && (
                        <button
                          onClick={handleDownload}
                          className="inline-flex items-center px-3 py-1.5 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700"
                        >
                          <Download size={16} className="mr-1.5" />
                          Download
                        </button>
                      )}
                      
                      <button
                        onClick={handleShare}
                        className="inline-flex items-center px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
                      >
                        <Share2 size={16} className="mr-1.5" />
                        Share
                      </button>
                      
                      <button
                        onClick={() => navigate(`/edit-video?id=${videoId}`)}
                        className="inline-flex items-center px-3 py-1.5 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300"
                      >
                        <Edit size={16} className="mr-1.5" />
                        Edit
                      </button>
                      
                      <button
                        onClick={() => setDeleteModalOpen(true)}
                        className="inline-flex items-center px-3 py-1.5 bg-red-100 text-red-700 text-sm rounded-lg hover:bg-red-200"
                      >
                        <Trash2 size={16} className="mr-1.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                  
                  {/* Progress indicator for processing videos */}
                  {video.status === 'processing' && video.progress !== undefined && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-gray-600 font-medium">Processing video</span>
                        <span className="text-sm text-gray-600">{video.progress || 0}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-yellow-500 h-2 rounded-full" 
                          style={{ width: `${video.progress || 0}%` }}
                        ></div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Your video is being rendered. This may take a few minutes.
                      </p>
                    </div>
                  )}
                  
                  {/* Error message for failed videos */}
                  {video.status === 'failed' && video.error && (
                    <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                      <p className="text-sm text-red-600 font-medium">Processing failed</p>
                      <p className="text-xs text-red-600 mt-1">{video.error}</p>
                      <button
                        onClick={() => {
                          // Navigate to generation page with the same prompt
                          navigate(`/generate?query=${encodeURIComponent(video.title)}`);
                        }}
                        className="mt-2 text-xs text-red-700 font-medium hover:text-red-800 inline-flex items-center"
                      >
                        <RefreshCw size={12} className="mr-1" />
                        Retry generation
                      </button>
                    </div>
                  )}
                </div>
                
                {/* Video preview section */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                  <h2 className="text-lg font-medium text-gray-800 mb-4">Video Preview</h2>
                  
                  {video.status === 'completed' && video.url ? (
                    <div className="aspect-video bg-black rounded-lg overflow-hidden">
                      <video 
                        src={video.url} 
                        controls 
                        className="w-full h-full"
                        poster={video.thumbnail_url}
                      >
                        Your browser does not support the video tag.
                      </video>
                    </div>
                  ) : (
                    <div className="aspect-video bg-gray-100 rounded-lg overflow-hidden relative">
                      {slides.length > 0 ? (
                        <>
                          <img 
                            src={slides[activeSlideIndex]?.image_url || video.thumbnail_url} 
                            alt={`Slide ${activeSlideIndex + 1}`}
                            className="w-full h-full object-contain"
                          />
                          
                          {/* Slide navigation controls */}
                          {slides.length > 1 && (
                            <div className="absolute bottom-4 left-0 right-0 flex justify-center">
                              <div className="bg-black bg-opacity-50 rounded-full flex items-center p-1">
                                <button
                                  disabled={activeSlideIndex === 0}
                                  onClick={() => {
                                    setIsPlaying(false);
                                    setActiveSlideIndex(prev => Math.max(0, prev - 1));
                                  }}
                                  className="p-1 text-white opacity-70 hover:opacity-100 disabled:opacity-30"
                                >
                                  <ChevronRight size={18} className="transform rotate-180" />
                                </button>
                                
                                <button
                                  onClick={() => setIsPlaying(!isPlaying)}
                                  className="p-1 text-white opacity-70 hover:opacity-100 mx-2"
                                >
                                  {isPlaying ? (
                                    <span className="w-4 h-4 block bg-white rounded-sm" />
                                  ) : (
                                    <Play size={18} className="ml-0.5" />
                                  )}
                                </button>
                                
                                <button
                                  disabled={activeSlideIndex === slides.length - 1}
                                  onClick={() => {
                                    setIsPlaying(false);
                                    setActiveSlideIndex(prev => Math.min(slides.length - 1, prev + 1));
                                  }}
                                  className="p-1 text-white opacity-70 hover:opacity-100 disabled:opacity-30"
                                >
                                  <ChevronRight size={18} />
                                </button>
                              </div>
                            </div>
                          )}
                          
                          {/* Slide counter */}
                          <div className="absolute top-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                            {activeSlideIndex + 1} / {slides.length}
                          </div>
                        </>
                      ) : (
                        video.thumbnail_url ? (
                          <img 
                            src={video.thumbnail_url} 
                            alt="Video thumbnail"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Video size={32} className="text-gray-400" />
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>
                
                {/* Slides gallery section */}
                {slides.length > 0 && (
                  <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <h2 className="text-lg font-medium text-gray-800 mb-4">Slides Gallery</h2>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                      {slides.map((slide, index) => (
                        <div 
                          key={index}
                          onClick={() => {
                            setIsPlaying(false);
                            setActiveSlideIndex(index);
                          }}
                          className={`cursor-pointer rounded-lg overflow-hidden aspect-video border-2 ${activeSlideIndex === index ? 'border-purple-500' : 'border-transparent hover:border-gray-300'}`}
                        >
                          <img 
                            src={slide.image_url} 
                            alt={`Slide ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Audio narration section (if applicable) */}
                {slides.some(slide => slide.audio_url) && (
                  <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <h2 className="text-lg font-medium text-gray-800 mb-4">Slide Narrations</h2>
                    
                    <div className="space-y-3">
                      {slides.map((slide, index) => {
                        if (!slide.audio_url) return null;
                        
                        return (
                          <div key={index} className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50">
                            <div className="w-16 h-9 flex-shrink-0 bg-gray-100 rounded overflow-hidden">
                              <img 
                                src={slide.image_url} 
                                alt={`Slide ${index + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            
                            <div className="flex-1">
                              <div className="flex justify-between mb-1">
                                <span className="text-sm font-medium text-gray-700">Slide {index + 1}</span>
                              </div>
                              
                              <audio 
                                src={slide.audio_url} 
                                controls 
                                className="w-full h-8"
                              >
                                Your browser does not support the audio element.
                              </audio>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                
                {/* Slide text transcription (if available) */}
                {slides.some(slide => slide.text) && (
                  <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <h2 className="text-lg font-medium text-gray-800 mb-4">Script & Captions</h2>
                    
                    <div className="space-y-4">
                      {slides.map((slide, index) => {
                        if (!slide.text) return null;
                        
                        return (
                          <div key={index} className="flex items-start gap-3">
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-purple-100 text-purple-800 flex items-center justify-center text-sm font-medium">
                              {index + 1}
                            </div>
                            
                            <div className="flex-1">
                              <p className="text-gray-700">{slide.text}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
            
            {/* Empty state */}
            {!loading && !error && !video && (
              <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center">
                <div className="bg-gray-100 p-4 rounded-full mb-4">
                  <Video size={32} className="text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-800">Video not found</h3>
                <p className="text-gray-500 mt-1 mb-4 text-center">
                  The video you're looking for doesn't exist or may have been deleted.
                </p>
                <button 
                  onClick={() => navigate('/video-library')}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 inline-flex items-center"
                >
                  <ArrowLeft size={16} className="mr-2" />
                  Return to Video Library
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
      
      {/* Delete confirmation modal */}
      <DeleteModal />
    </CssVarsProvider>
  );
}
import * as React from 'react';
import { useState, useEffect } from 'react';
import { CssVarsProvider } from '@mui/joy';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Home,
  ChevronRight, 
  Image,
  Edit,
  Trash2,
  Plus,
  Video,
  Save,
  MoveLeft,
  MoveRight,
  Download,
  Mic,
  MessageSquare,
  ArrowLeft,
  RefreshCw
} from 'lucide-react';
import {Box} from "@mui/joy";
import axios from "axios";

import Button from '@mui/joy/Button';
import Stack from '@mui/joy/Stack';
import Snackbar from '@mui/joy/Snackbar';

import supabase from '../../utils/supabase.ts';

// Import your local components
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { API_URL, AI_PROXY_URL } from '@/config';

// Provider calls go through the backend's /ai proxy, which adds the API keys server-side
const API_CONFIG = {
  stabilityUrl: `${AI_PROXY_URL}/stability/v2beta/stable-image/generate/ultra`,
  pexels: {
    baseUrl: `${AI_PROXY_URL}/pexels/v1`,
    defaultHeaders: () => ({
      'Content-Type': 'application/json',
    }),
  },
  openai: {
    baseUrl: `${AI_PROXY_URL}/openai/v1`,
    defaultHeaders: () => ({
      'Content-Type': 'application/json',
    }),
  },
  openaiImage: {
    baseUrl: `${AI_PROXY_URL}/openai/v1`,
    defaultHeaders: () => ({
      'Content-Type': 'application/json',
    }),
  }
};


export default function SlideShowResults() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const prompt = queryParams.get('query') || '';
  
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingSlideIndex, setEditingSlideIndex] = useState(null);
  const [editedCaption, setEditedCaption] = useState('');
  // const [editedVoiceOver, setEditedVoiceOver] = useState('');
  const [selectedContentType, setSelectedContentType] = useState('slideshow');
  const [isLoading, setIsLoading] = useState(false);
  const [videoId, setVideoId] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [userId, setUserId] = useState('');
  const [modelType, setModelType] = useState('stock');
  const [open, setOpen] = React.useState(false);
  const [videoState, setVideoState] = useState({
    id: null,
    status: 'idle', // idle, processing, completed, error
    url: null,
    progress: 0
  });


  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const modelParam = queryParams.get('model') || 'ai';
    console.log("Setting model type to:", modelParam);
    setModelType(modelParam);
  }, [location.search]);
  
  // Second effect to generate slideshow when model type or prompt changes
  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const prompt = queryParams.get('query') || '';
    
    console.log("Current model type:", modelType);
    
    if (prompt) {
      generateSlideshow(prompt);
    }
  }, [location.search, modelType]);

  // Replace the top-level await with a useEffect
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
    // Only update videoGenerationState when userId is set
    if (userId) {
      setVideoGenerationState(prev => ({
        ...prev,
        userID: userId
      }));
    }
  }, [userId]); // This effect runs when userId changes

  // Add this at the top of your component
useEffect(() => {
  const checkAuth = async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      navigate('/login'); // Redirect to login if no session
    }
  };
  
  checkAuth();
}, [navigate]);

  // Error handling
  const [error, setError] = useState(null);
  // First, let's update the state management for video generation
  const [videoGenerationState, setVideoGenerationState] = useState({
    status: 'idle',
    userID: null, // Start with null instead of user.id
    videoUrl: null,
    progress: 0,
    error: null
  });

  const generateAIImage = async (prompt) => {
    try {
      // Create form data for the multipart request
      const formData = new FormData();
      formData.append('prompt', prompt);
      formData.append('aspect_ratio', '1:1'); // Default 1:1 ratio, similar to original 1024x1024
      formData.append('output_format', 'png');

      const response = await fetch(API_CONFIG.stabilityUrl, {
        method: 'POST',
        headers: {
          'Accept': 'image/*' // Get the image directly
        },
        body: formData
      });

      if (!response.ok) {
        // For error cases, try to parse as JSON if possible
        let errorMessage = `Status ${response.status}`;
        try {
          const errorText = await response.text();
          errorMessage = errorText;
        } catch (e) {
          // If we can't parse the error, just use the status code
        }
        throw new Error(`Stability AI API error: ${errorMessage}`);
      }

      // Get the image data as a blob
      const imageBlob = await response.blob();

      // Create a URL for the blob
      const imageUrl = URL.createObjectURL(imageBlob);

      return {
        id: `ai-image-${Date.now()}`,
        url: imageUrl,
        photographer: 'AI Generated (Stable Diffusion)',
        photographerUrl: '#',
        attributionUrl: '#',
        // Add the blob to allow cleanup later
        blob: imageBlob
      };
    } catch (error) {
      console.error('Error generating Stable Diffusion image:', error);

      // Return a placeholder in case of error
      return {
        id: `placeholder-${Date.now()}`,
        url: `/api/placeholder/400/400?text=AI+Image+Error`,
        photographer: 'Error',
        photographerUrl: '#',
        attributionUrl: '#'
      };
    }
  };

// Optional: Add a cleanup function to release the blob URL when done
  const cleanupAIImage = (imageData) => {
    if (imageData?.url && imageData.url.startsWith('blob:')) {
      URL.revokeObjectURL(imageData.url);
    }
  };

// Function to poll for video status - CORRECTED
const pollVideoStatus = async (videoId) => {
  try {
    const response = await fetch(`${API_URL}/reelzgen/video-status/${videoId}`);
    
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.status === 'completed') {
      // Video is ready - CORRECTED
      const fullUrl = data.url ? `${API_URL}${data.url}` : null;
      
      setVideoGenerationState({
        status: 'completed',
        videoId: videoId,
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
    } else if (data.status === 'processing') {
      // Still processing, update progress if available
      setVideoGenerationState(prevState => ({
        ...prevState,
        status: 'processing', 
        progress: data.progress || prevState.progress
      }));
      
      // Update progress in Supabase
      const { error } = await supabase
        .from('videos')
        .update({
          status: 'processing',
          progress: data.progress || 0,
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
      setTimeout(() => pollVideoStatus(videoId), 3000);
    }
  } catch (error) {
    console.error('Error polling video status:', error);
    setVideoGenerationState(prevState => ({
      ...prevState,
      status: 'error',
      error: error.message
    }));
    
    // Update status in Supabase
    const { error: supabaseError } = await supabase
      .from('videos')
      .update({
        status: 'failed',
        updated_at: new Date().toISOString()
      })
      .eq('video_id', videoGenerationState.videoId);
    
    if (supabaseError) {
      console.error('Error updating video failure in Supabase:', supabaseError);
    }
  }
};


// Update your handleGenerateVideo function in your React component
  const handleGenerateVideo = async () => {
    try {
      setIsLoading(true);

      // Check if user ID is available
      if (!userId) {
        setError("User ID is required. Please log in again.");
        return;
      }

      // Update state to indicate job submission
      setVideoGenerationState(prev => ({
        ...prev,
        status: 'submitting',
        videoUrl: null,
        progress: 0,
        error: null
      }));

      // Prepare the slide data
      const videoData = {
        slides: slides.map(slide => ({
          imageUrl: slide.imageUrl,
          caption: slide.caption,
        })),
        title: prompt.substring(0, 50),
        settings: {
          duration: 5,
          resolution: { width: 1080, height: 1920 }
        },
        userId: userId
      };

      // Submit job to Lambda via API Gateway
      const response = await fetch(`${API_URL}/generate-video`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(videoData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Video generation failed');
      }

      const data = await response.json();
      localStorage.setItem('processingVideoId', data.videoId);

      setOpen(true);

      setTimeout(() => {
        window.location.href = `/library`;
      }, 1500);

      // Save video information to Supabase
      const { error: supabaseError } = await supabase
          .from('videos')
          .insert({
            user_id: userId,
            title: prompt.substring(0, 50),
            status: 'processing',
            progress: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            slide_data: JSON.stringify(videoData),
            video_id: data.videoId,
            thumbnail_url: slides[0]?.imageUrl || null
          });

      if (supabaseError) {
        console.error('Error saving to Supabase:', supabaseError);
      }

      // Update local state
      setVideoGenerationState({
        status: 'processing',
        userID: userId,
        videoId: data.videoId,
        videoUrl: null,
        progress: 0,
        error: null
      });

      pollVideoStatus(data.videoId);

    } catch (error) {
      console.error('Error submitting video job:', error);

      setVideoGenerationState({
        status: 'error',
        userID: userId,
        videoUrl: null,
        progress: 0,
        error: error.message
      });

      setIsLoading(false);
    }
  };

// Function to handle video download - CORRECTED
const handleDownloadVideo = () => {
if (videoGenerationState.videoUrl) {
  // Create a temporary anchor element
  const a = document.createElement('a');
  a.href = videoGenerationState.videoUrl;
  a.download = `${prompt.substring(0, 30).replace(/\s+/g, '-')}-video.mp4`;
  a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
};

// Function to reset video generation state
const handleResetVideoGeneration = () => {
  setVideoGenerationState({
    status: 'idle',
    videoUrl: null,
    progress: 0,
    error: null
  });
};
  
  // Function to search for images on Pexels
  const searchPexelsImages = async (query, perPage = 10) => {
    try {
      const response = await fetch(`${API_CONFIG.pexels.baseUrl}/search?query=${encodeURIComponent(query)}&per_page=${perPage}`, {
        method: 'GET',
        headers: API_CONFIG.pexels.defaultHeaders()
      });
      
      if (!response.ok) {
        throw new Error(`Pexels API error: ${response.status}`);
      }
      
      const data = await response.json();
      return data.photos.map(photo => ({
        id: photo.id,
        url: photo.src.large,
        photographer: photo.photographer,
        photographerUrl: photo.photographer_url,
        attributionUrl: photo.url
      }));
    } catch (error) {
      console.error('Error fetching images from Pexels:', error);
      setError(`Failed to fetch images: ${error.message}`);
      return [];
    }
  };
  
  // Function to generate content using ChatGPT
  const generateContentWithChatGPT = async (userPrompt, slideCount = 6) => {
    try {
      const prompt = `
        Generate a coherent slideshow presentation based on this topic: "${userPrompt}".
        
        Create exactly ${slideCount} slides with the following for each slide:
        1. A descriptive image query (for searching on Pexels)
        2. A compelling caption (max 1 sentence)

        
        Format your response as a JSON array with objects like this:
        [
          {
            "imageQuery": "string - specific image search term",
            "caption": "string - title/caption - interesting enough for the viewer to want to see the image",
          }
        ]
        
        Make sure the slides flow logically from one to the next, telling a cohesive story and let it have relevant content for a viral reel.
      `;
      
      const response = await fetch(`${API_CONFIG.openai.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: API_CONFIG.openai.defaultHeaders(),
        body: JSON.stringify({
          model: "gpt-4o-mini", // Updated model to 4o-mini
          messages: [
            {
              role: "user",
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 1500
        })
      });

      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`OpenAI API error: ${errorData.error?.message || response.status}`);
      }
      
      const data = await response.json();
      const content = data.choices[0].message.content;
      
      // Parse the JSON response
      try {
        return JSON.parse(content);
      } catch (parseError) {
        console.error('Error parsing ChatGPT response:', parseError);
        
        // Attempt to extract JSON from the text response if direct parsing fails
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
        
        throw new Error('Failed to parse slide content from ChatGPT');
      }
    } catch (error) {
      console.error('Error generating content with ChatGPT:', error);
      setError(`Failed to generate content: ${error.message}`);
      return [];
    }
  };
  
  // Function to generate the entire slideshow
  const generateSlideshow = async (userPrompt, slideCount = 6) => {


    try {
      setLoading(true);
      setError(null);
      
      // 1. Generate slide content using ChatGPT
      const slideContents = await generateContentWithChatGPT(userPrompt, slideCount);

      
      
      // 2. For each slide content, fetch an image based on model type
      const slidesWithImages = await Promise.all(
        slideContents.map(async (slideContent, index) => {
          let image;
          
          if (modelType === 'curated' || modelType === 'ai') {
            // Generate AI image with a detailed prompt
            const enhancedPrompt = `Create a high-quality, visually appealing image for a social media post about: ${slideContent.imageQuery}. The image should be engaging, professional, and suitable for an Instagram reel or TikTok video. Style: modern, vibrant, clean composition.`;
            image = await generateAIImage(enhancedPrompt);
          } else {
            // Use stock images from Pexels (default behavior)
            const images = await searchPexelsImages(slideContent.imageQuery, 3);
            // Take the first image if available, or use a placeholder
            image = images.length > 0 ? images[0] : {
              id: `placeholder-${index}`,
              url: `/api/placeholder/400/400?text=Slide ${index + 1}`,
              photographer: 'Placeholder',
              photographerUrl: '#',
              attributionUrl: '#'
            };
          }
          
          return {
            id: index + 1,
            imageUrl: image.url,
            imageAttribution: {
              photographer: image.photographer,
              photographerUrl: image.photographerUrl,
              sourceUrl: image.attributionUrl
            },
            imageQuery: slideContent.imageQuery,
            caption: slideContent.caption,
            // voiceOver: slideContent.voiceOver
          };
        })
      );
      
      setSlides(slidesWithImages);
      setLoading(false);
      return slidesWithImages;
    } catch (error) {
      console.error('Error generating slideshow:', error);
      setError(`Failed to generate slideshow: ${error.message}`);
      setLoading(false);
      return [];
    }
  };
  
  // Generate slideshow based on prompt
  useEffect(() => {
    if (prompt) {
      generateSlideshow(prompt);
    }
  }, [prompt]);
  
  const handleEditSlide = (index) => {
    setEditingSlideIndex(index);
    setEditedCaption(slides[index].caption);
    // setEditedVoiceOver(slides[index].voiceOver);
  };
  
  const handleSaveEdit = () => {
    if (editingSlideIndex !== null) {
      const updatedSlides = [...slides];
      updatedSlides[editingSlideIndex] = {
        ...updatedSlides[editingSlideIndex],
        caption: editedCaption,
        // voiceOver: editedVoiceOver
      };
      setSlides(updatedSlides);
      setEditingSlideIndex(null);
    }
  };
  
  const handleCancelEdit = () => {
    setEditingSlideIndex(null);
  };
  
  const handleAddSlide = async () => {
    try {
      setLoading(true);
      
      // Generate a single new slide with ChatGPT
      const newSlideContent = await generateContentWithChatGPT(prompt, 1);
      
      if (newSlideContent.length === 0) {
        throw new Error("Failed to generate new slide content");
      }
      
      // Get image for the new slide based on model type
      const slideContent = newSlideContent[0];
      let image;
      
      if (modelType === 'curated' || modelType === 'ai') {
        // Generate AI image
        const enhancedPrompt = `Create a high-quality, visually appealing image for a social media post about: ${slideContent.imageQuery}. The image should be engaging, professional, and suitable for an Instagram reel or TikTok video. Style: modern, vibrant, clean composition.`;
        image = await generateAIImage(enhancedPrompt);
      } else {
        // Use stock images from Pexels
        const images = await searchPexelsImages(slideContent.imageQuery, 3);
        // Take the first image if available, or use a placeholder
        image = images.length > 0 ? images[0] : {
          id: `placeholder-new`,
          url: `/api/placeholder/400/400?text=New Slide`,
          photographer: 'Placeholder',
          photographerUrl: '#',
          attributionUrl: '#'
        };
      }
      
      const newSlide = {
        id: slides.length + 1,
        imageUrl: image.url,
        imageAttribution: {
          photographer: image.photographer,
          photographerUrl: image.photographerUrl,
          sourceUrl: image.attributionUrl
        },
        imageQuery: slideContent.imageQuery,
        caption: slideContent.caption,
        // voiceOver: slideContent.voiceOver,
      };
      
      setSlides([...slides, newSlide]);
      setLoading(false);
      
      // Auto-edit the new slide
      setTimeout(() => {
        handleEditSlide(slides.length);
      }, 100);
    } catch (error) {
      console.error('Error adding new slide:', error);
      setError(`Failed to add new slide: ${error.message}`);
      setLoading(false);
    }
  };
  
  const handleDeleteSlide = (index) => {
    const updatedSlides = slides.filter((_, i) => i !== index);
    setSlides(updatedSlides);
    
    if (editingSlideIndex === index) {
      setEditingSlideIndex(null);
    }
  };
  
  const handleMoveSlide = (index, direction) => {
    if ((direction === -1 && index === 0) || (direction === 1 && index === slides.length - 1)) {
      return; // Can't move beyond boundaries
    }
    
    const updatedSlides = [...slides];
    const temp = updatedSlides[index];
    updatedSlides[index] = updatedSlides[index + direction];
    updatedSlides[index + direction] = temp;
    
    setSlides(updatedSlides);
    
    if (editingSlideIndex === index) {
      setEditingSlideIndex(index + direction);
    } else if (editingSlideIndex === index + direction) {
      setEditingSlideIndex(index);
    }
  };
  
  
  // Function to check video status
  const checkVideoStatus = async (videoId) => {
    try {
      const response = await fetch(`${API_URL}/reelzgen/video-status/${videoId}`);
      const data = await response.json();
      
      if (data.status === 'completed') {
        setVideoUrl(data.url);
        setIsLoading(false);
      } else {
        // If still processing, check again in 3 seconds
        setTimeout(() => checkVideoStatus(videoId), 3000);
      }
    } catch (error) {
      setError('Error checking video status');
      setIsLoading(false);
    }
  };
  
  const handleRegenerateSlides = () => {
    generateSlideshow(prompt);
  };
  
  // Function to regenerate a specific slide
  const handleRegenerateSlide = async (index) => {
    try {
      const slideToUpdate = slides[index];
      const updatedSlideContent = await generateContentWithChatGPT(prompt, 1);
      
      if (updatedSlideContent.length === 0) {
        throw new Error("Failed to regenerate slide content");
      }
      
      // Get a new image based on model type
      const newContent = updatedSlideContent[0];
      let image;
      
      if (modelType === 'curated' || modelType === 'ai') {
        // Generate AI image
        const enhancedPrompt = `Create a high-quality, visually appealing image for a social media post about: ${newContent.imageQuery}. The image should be engaging, professional, and suitable for an Instagram reel or TikTok video. Style: modern, vibrant, clean composition.`;
        image = await generateAIImage(enhancedPrompt);
      } else {
        // Use stock images from Pexels
        const images = await searchPexelsImages(newContent.imageQuery, 3);
        // Take the first image if available, or keep the existing one
        image = images.length > 0 ? images[0] : {
          id: `existing-${index}`,
          url: slideToUpdate.imageUrl,
          photographer: slideToUpdate.imageAttribution?.photographer || 'Unknown',
          photographerUrl: slideToUpdate.imageAttribution?.photographerUrl || '#',
          attributionUrl: slideToUpdate.imageAttribution?.sourceUrl || '#'
        };
      }
      
      const updatedSlides = [...slides];
      updatedSlides[index] = {
        ...slides[index],
        imageUrl: image.url,
        imageAttribution: {
          photographer: image.photographer,
          photographerUrl: image.photographerUrl,
          sourceUrl: image.attributionUrl
        },
        imageQuery: newContent.imageQuery,
        caption: newContent.caption,
        // voiceOver: newContent.voiceOver,
      };
      
      setSlides(updatedSlides);
    } catch (error) {
      console.error('Error regenerating slide:', error);
      setError(`Failed to regenerate slide: ${error.message}`);
    }
  };
  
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
                    <a href="/generate" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                      Generate New Reel
                    </a>
                  </li>
                  <li className="mx-1">
                    <ChevronRight size={14} className="text-gray-400" />
                  </li>
                  <li>
                    <span className="text-gray-800 text-xs font-medium">Results</span>
                  </li>
                </ol>
              </nav>
            </div>
            
            {/* Back button */}
            <div>
              <a href="/generate" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                <ArrowLeft size={16} className="mr-1" />
                Back to generator
              </a>
            </div>
            
            {/* Page Header */}
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Your AI-Generated Slideshow</h1>
              <p className="text-gray-500 mt-1">
                Based on your prompt: "{prompt}"
              </p>
            </div>
            
            {/* Error display */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
                <p className="font-medium">Error</p>
                <p className="text-sm">{error}</p>
              </div>
            )}
            
            {/* Content Type Selector */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">Content Type</h2>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {/* Slideshow option */}
                <div 
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    selectedContentType === 'slideshow' 
                      ? 'border-purple-600 bg-purple-50' 
                      : 'border-gray-200 hover:border-purple-300'
                  }`}
                  onClick={() => setSelectedContentType('slideshow')}
                >
                  <div className="flex items-center">
                    <div className={`p-2 rounded-full ${
                      selectedContentType === 'slideshow' ? 'bg-purple-100' : 'bg-gray-100'
                    }`}>
                      <Image size={20} className={`${
                        selectedContentType === 'slideshow' ? 'text-purple-600' : 'text-gray-500'
                      }`} />
                    </div>
                    <div className="ml-3">
                      <h3 className={`font-medium ${
                        selectedContentType === 'slideshow' ? 'text-purple-700' : 'text-gray-700'
                      }`}>Slideshow</h3>
                      <p className="text-xs text-gray-500">Image-based slides with voiceover</p>
                    </div>
                  </div>
                </div>
                
                {/* Other options (coming soon) */}
                {['UGC', 'video', 'animation'].map((type) => (
                  <div 
                    key={type}
                    className="p-4 rounded-lg border-2 border-gray-200 opacity-60 cursor-not-allowed"
                  >
                    <div className="flex items-center">
                      <div className="p-2 rounded-full bg-gray-100">
                        {type === 'ugc' && <MessageSquare size={20} className="text-gray-400" />}
                        {type === 'video' && <Video size={20} className="text-gray-400" />}
                        {type === 'animation' && <RefreshCw size={20} className="text-gray-400" />}
                      </div>
                      <div className="ml-3">
                        <h3 className="font-medium text-gray-500 capitalize">{type}</h3>
                        <div className="flex items-center">
                          <span className="text-xs text-gray-500">Coming soon</span>
                          <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-gray-200 text-gray-600 rounded-full">Beta</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Loading state */}
            {loading && (
              <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center">
                <div className="animate-spin w-12 h-12 border-4 border-purple-200 rounded-full border-t-purple-600 mb-4"></div>
                <h3 className="text-lg font-medium text-gray-800">Generating your slideshow...</h3>
                <p className="text-gray-500 mt-1">Creating beautiful slides based on your prompt</p>
              </div>
            )}
            
            {/* Slides grid */}
            {!loading && slides.length > 0 && (
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-800">Slideshow Preview</h2>
                  <div className="flex gap-2">
                    <button 
                      onClick={handleRegenerateSlides}
                      className="inline-flex items-center px-3 py-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 text-sm transition-colors"
                    >
                      <RefreshCw size={14} className="mr-1.5" />
                      Regenerate All
                    </button>
                    <button 
                      // onClick={handleAddSlide}
                      className="cursor-not-allowed opacity-60 inline-flex items-center px-3 py-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 text-sm transition-colors"
                    >
                      <Plus size={14} className="mr-1.5" />
                      Add Slide <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-gray-200 text-gray-600 rounded-full">Beta</span>
                    </button>
                    
                  </div>
                </div>
                
                {/* Slides grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {slides.map((slide, index) => (
                    <div 
                      key={slide.id}
                      className={`border rounded-lg overflow-hidden transition-all ${
                        editingSlideIndex === index 
                          ? 'border-purple-500 ring-2 ring-purple-200' 
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                    >
                      {/* Slide number and controls */}
                      <div className="flex justify-between items-center p-2 bg-gray-50 border-b border-gray-200">
                        <span className="text-xs font-medium text-gray-500">Slide {index + 1}</span>
                        <div className="flex space-x-1">
                          {index > 0 && (
                            <button 
                              onClick={() => handleMoveSlide(index, -1)}
                              className="p-1 rounded hover:bg-gray-200 text-gray-500"
                              title="Move left"
                            >
                              <MoveLeft size={14} />
                            </button>
                          )}
                          {index < slides.length - 1 && (
                            <button 
                              onClick={() => handleMoveSlide(index, 1)}
                              className="p-1 rounded hover:bg-gray-200 text-gray-500"
                              title="Move right"
                            >
                              <MoveRight size={14} />
                            </button>
                          )}
                          <button 
                            onClick={() => handleRegenerateSlide(index)}
                            className="p-1 rounded hover:bg-gray-200 text-gray-500"
                            title="Regenerate slide"
                          >
                            <RefreshCw size={14} />
                          </button>
                        </div>
                      </div>
                      
                      {/* Image */}
                      <div className="relative aspect-square bg-gray-100">
                        <img 
                          src={slide.imageUrl} 
                          alt={`Slide ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {/* Image attribution - small overlay at bottom */}
                        {slide.imageAttribution && slide.imageAttribution.photographer !== 'Placeholder' && (
                          <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-xs p-1">
                            <span>Photo by </span>
                            <a 
                              href={slide.imageAttribution.photographerUrl} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              {slide.imageAttribution.photographer}
                            </a>
                            <span> on </span>
                            <a 
                              href={slide.imageAttribution.sourceUrl} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              Pexels
                            </a>
                          </div>
                        )}
                      </div>
                      
                      {/* Caption and voice over - Editing mode */}
                      {editingSlideIndex === index ? (
                        <div className="p-3">
                          <div className="mb-2">
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Caption
                            </label>
                            <textarea
                              value={editedCaption}
                              onChange={(e) => setEditedCaption(e.target.value)}
                              rows={3}
                              className="w-full p-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            > </textarea>
                          </div>
                          
                          {/* <div className="mb-3">
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Voice Over
                            </label>
                            <textarea
                              value={editedVoiceOver}
                              onChange={(e) => setEditedVoiceOver(e.target.value)}
                              rows={3}
                              className="w-full p-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            ></textarea>
                          </div> */}
                          
                          <div className="flex justify-between">
                            <button
                              onClick={handleCancelEdit}
                              className="px-2 py-1 text-xs text-gray-600 hover:text-gray-800"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={handleSaveEdit}
                              className="px-2 py-1 text-xs bg-purple-600 text-white rounded hover:bg-purple-700"
                            >
                              Save Changes
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3">
                          {/* Caption */}
                          <h3 className="text-sm font-medium text-gray-800 mb-1 line-clamp-1">
                            {slide.caption}
                          </h3>
                          
                          {/* Voice over preview */}
                          {/* <p className="text-xs text-gray-600 line-clamp-2 mb-3">
                            {slide.voiceOver}
                          </p> */}
                          
                          {/* Actions */}
                          <div className="flex justify-between">
                            <button
                              onClick={() => handleEditSlide(index)}
                              className="inline-flex items-center px-2 py-1 text-xs text-gray-600 hover:text-purple-600"
                            >
                              <Edit size={12} className="mr-1" />
                              Edit
                            </button>
                            <button
                              // onClick={() => handleDeleteSlide(index)}
                              className="cursor-not-allowed opacity-60 inline-flex items-center px-2 py-1 text-xs text-red-600 hover:text-red-700"
                            >
                              <Trash2 size={12} className="mr-1" />
                              
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Export options */}
            {!loading && slides.length > 0 && (
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">Export Options</h2>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {/* Export as Video */}
                 {/* Export as Video Card - Updated with interactive states */}
<div className="p-4 border border-gray-200 rounded-lg">
  <div className="flex items-center mb-3">
    <div className="p-2 rounded-full bg-blue-50">
      <Video size={18} className="text-blue-500" />
    </div>
    <h3 className="ml-2 font-medium text-gray-800">Generate Video</h3>
  </div>
  
  {videoGenerationState.status === 'idle' && (
    <>
      <p className="text-xs text-gray-500 mb-3">
        Convert your slideshow into a professional video with transitions and engaging captions.
      </p>
      <button
        onClick={handleGenerateVideo}
        className="w-full px-3 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors"
      >
        Generate Video
      </button>
    </>
  )}
  
  {videoGenerationState.status === 'submitting' && (
    <>
      <p className="text-xs text-gray-500 mb-3">
        Submitting your video request...
      </p>
      <div className="w-full flex justify-center">
        <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full"></div>
      </div>
    </>
  )}
  
  {videoGenerationState.status === 'processing' && (
    <>
      <p className="text-xs text-gray-500 mb-3">
        Processing your video... This may take a few minutes.
      </p>
      <div className="w-full bg-blue-100 rounded-full h-2.5 mb-3">
        <div 
          className="bg-blue-600 h-2.5 rounded-full transition-all duration-300" 
          style={{ width: `${videoGenerationState.progress}%` }}
        ></div>
      </div>
      <div className="text-xs text-blue-600 text-center">
        {videoGenerationState.progress}% complete
      </div>
    </>
  )}
  
  {videoGenerationState.status === 'completed' && (
    <>
      <p className="text-xs text-gray-500 mb-3">
        Your video is ready! You can now download or view it.
      </p>
      <div className="flex flex-col gap-2">
        <button
          onClick={handleDownloadVideo}
          className="w-full px-3 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors flex items-center justify-center"
        >
          <Download size={14} className="mr-1.5" />
          Download Video
        </button>
        
        <a
          href={videoGenerationState.videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full px-3 py-2 border border-blue-600 text-blue-600 text-sm rounded hover:bg-blue-50 transition-colors flex items-center justify-center"
        >
          <Video size={14} className="mr-1.5" />
          View Video
        </a>
        
        <button
          onClick={handleResetVideoGeneration}
          className="w-full px-3 py-2 text-gray-600 text-sm hover:text-gray-800 transition-colors"
        >
          Generate Another
        </button>
      </div>
    </>
  )}
  
  {videoGenerationState.status === 'error' && (
    <>
      <p className="text-xs text-red-500 mb-3">
        Error: {videoGenerationState.error}
      </p>
      <button
        onClick={handleResetVideoGeneration}
        className="w-full px-3 py-2 bg-red-600 text-white text-sm rounded hover:bg-red-700 transition-colors"
      >
        Try Again
      </button>
    </>
  )}
</div>
                  
                  {/* Download as PowerPoint */}
                  <div className="p-4 rounded-lg border-2 border-gray-200 opacity-60 cursor-not-allowed ">
                    <div className="flex items-center mb-3">
                      <div className="p-2 rounded-full bg-emerald-50">
                        <Download size={18} className="text-emerald-500" />
                      </div>
                      <h3 className="ml-2 font-medium text-gray-800">Download as PowerPoint</h3>
                      <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-gray-200 text-gray-600 rounded-full">Beta</span>
                    </div>
                    <p className="text-xs text-gray-500 mb-3">
                      Export your slideshow as a PowerPoint presentation to edit on your device.
                    </p>
                    <button
                      onClick={() => alert("Almost There!")}
                      className="p-4 rounded-lg border-2 border-gray-200 opacity-60 cursor-not-allowed w-full px-3 py-2 border border-emerald-600 text-emerald-600 text-sm rounded hover:bg-emerald-50 transition-colors"
                    >
                      Download PPTX
                    </button>
                  </div>
                  
                  {/* Generate Script */}
                  <div className="p-4 rounded-lg border-2 border-gray-200 opacity-60 cursor-not-allowed p-4 border border-gray-200 rounded-lg">
                    <div className="flex items-center mb-3">
                      <div className="p-2 rounded-full bg-purple-50">
                        <Mic size={18} className="text-purple-500" />
                        
                      </div>
                      <h3 className="ml-2 font-medium text-gray-800">Generate Script</h3>
                      <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-gray-200 text-gray-600 rounded-full">Beta</span>
                    </div>
                    <p className="text-xs text-gray-500 mb-3">
                      Create a complete script with engaging slide captions text for recording.
                    </p>
                    <button
                      onClick={() => alert("Almost There!")}
                      className="p-4 rounded-lg border-2 border-gray-200 opacity-60 cursor-not-allowed w-full px-3 py-2 border border-purple-600 text-purple-600 text-sm rounded hover:bg-purple-50 transition-colors"
                    >
                      Generate Script
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {/* Empty state */}
            {!loading && slides.length === 0 && (
              <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center">
                <div className="bg-gray-100 p-4 rounded-full mb-4">
                  <Image size={32} className="text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-800">No slides generated yet</h3>
                <p className="text-gray-500 mt-1 mb-4">Try entering a new prompt or regenerating your slideshow</p>
                <button 
                  onClick={handleRegenerateSlides}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center"
                >
                  <RefreshCw size={16} className="mr-2" />
                  Generate Slideshow
                </button>
              </div>
            )}
            
            {/* Footer navigation */}
            {/* Footer navigation with updated proceed button */}
<div className="mt-4 flex justify-between">
  <a 
    href="/generate" 
    className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm rounded-lg text-gray-700 hover:bg-gray-50"
  >
    <ArrowLeft size={16} className="mr-2" />
    Back to Generator
  </a>
  
  {!loading && slides.length > 0 && (
    <>
      {videoGenerationState.status === 'idle' && (
        <button 
          onClick={handleGenerateVideo}
          className="inline-flex items-center px-4 py-2 bg-purple-600 text-sm rounded-lg text-white hover:bg-purple-700"
        >
          Proceed to Video Generation
          <ChevronRight size={16} className="ml-2" />
        </button>
      )}
      
      {videoGenerationState.status === 'submitting' && (
        <button 
          disabled
          className="inline-flex items-center px-4 py-2 bg-purple-400 text-sm rounded-lg text-white cursor-not-allowed"
        >
          Submitting...
          <div className="ml-2 animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>
        </button>
      )}
      
      {videoGenerationState.status === 'processing' && (
        <button 
          disabled
          className="inline-flex items-center px-4 py-2 bg-purple-400 text-sm rounded-lg text-white cursor-not-allowed"
        >
          Processing Video ({videoGenerationState.progress}%)
          <div className="ml-2 animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>
        </button>
      )}
      
      {videoGenerationState.status === 'completed' && (
        <a 
          href={videoGenerationState.videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center px-4 py-2 bg-green-600 text-sm rounded-lg text-white hover:bg-green-700"
        >
          View Your Video
          <ChevronRight size={16} className="ml-2" />
        </a>
      )}
      
      {videoGenerationState.status === 'error' && (
        <button 
          onClick={handleResetVideoGeneration}
          className="inline-flex items-center px-4 py-2 bg-red-600 text-sm rounded-lg text-white hover:bg-red-700"
        >
          Try Again
          <RefreshCw size={16} className="ml-2" />
        </button>
      )}
    </>
  )}
</div>
          </div>
        </main>
      </div>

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
        Video generation started! Redirecting to library
      </Snackbar>

    </CssVarsProvider>
  );
}

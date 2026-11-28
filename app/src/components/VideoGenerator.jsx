import * as React from 'react';
import { useState, useRef, useEffect } from 'react';
import { CssVarsProvider } from '@mui/joy';

// Import your local components
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import {Box} from "@mui/joy";
// Icons from lucide-react
import { 
  Home,
  ChevronRight, 
  Sparkles,
  Sliders,
  Clock,
  Video,
  Image,
  Pause,
  Play,
  ChevronDown,
  Settings,
  Info,
  Loader,
  Send,
  ArrowLeft,
  Download,
  Share2,
  FileVideo,
  Check,
  Zap,
  MessageSquare,
  FolderPlus,
  Share,
  LayoutTemplate,
  Music,
  Mic,
  Type
} from 'lucide-react';
import { AI_PROXY_URL } from '@/config';

// API configuration
// Unsplash, Pexels and OpenAI are called through the backend's /ai proxy (keys stay server-side)

export default function GenerateNewReel() {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const [videoGenerated, setVideoGenerated] = useState(false);
  const [style, setStyle] = useState('dynamic');
  const [duration, setDuration] = useState(30);
  const [resolution, setResolution] = useState('1080p');
  const [model, setModel] = useState('ultra-hd');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [isPlaying, setIsPlaying] = useState(false);

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [showErrorToast, setShowErrorToast] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const videoRef = useRef(null);
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const [videoSrc, setVideoSrc] = useState(null);
  const [videoThumbnail, setVideoThumbnail] = useState(null);
  
  // Store fetched images and generated script
  const [unsplashImages, setUnsplashImages] = useState([]);
  const [generatedScript, setGeneratedScript] = useState('');
  const [error, setError] = useState(null);
  
  // Generation progress states
  const [generationStep, setGenerationStep] = useState(0);
  const [progressPercentage, setProgressPercentage] = useState(0);
  
  const generationSteps = [
    "Analyzing prompt and generating script",
    "Fetching images for your content",
    "Creating scene compositions",
    "Composing video sequences",
    "Adding transitions and effects",
    "Rendering final video"
  ];

  const relatedTemplates = [
    {
      id: 1,
      name: "Bold Text Promo",
      duration: 15,
      style: "Fast & Dynamic",
      thumbnail: "https://images.unsplash.com/photo-1726661025473-d7fd07ebbab1?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDF8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwxfHx8ZW58MHx8fHx8",
    },
    {
      id: 2,
      name: "Minimal Product Showcase",
      duration: 30,
      style: "Clean & Modern",
      thumbnail: "https://images.unsplash.com/photo-1726661025473-d7fd07ebbab1?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDF8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwxfHx8ZW58MHx8fHx8",
    },
    {
      id: 3,
      name: "Colorful Event Reel",
      duration: 20,
      style: "Vibrant & Fun",
      thumbnail: "https://images.unsplash.com/photo-1726661025473-d7fd07ebbab1?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDF8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwxfHx8ZW58MHx8fHx8",
    },
    {
      id: 4,
      name: "Quick Tips Template",
      duration: 10,
      style: "Educational",
      thumbnail: "https://images.unsplash.com/photo-1726661025473-d7fd07ebbab1?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDF8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwxfHx8ZW58MHx8fHx8",
    },
  ];
  

  // Video timer update
  useEffect(() => {
    if (videoRef.current && isPlaying) {
      const interval = setInterval(() => {
        setCurrentVideoTime(videoRef.current.currentTime);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isPlaying]);
  
  const fetchImagesFromUnsplash = async (searchTerms) => {
    if (!searchTerms || typeof searchTerms !== "string") {
      setError("Invalid search term");
      return [];
    }
  
    let isMounted = true; // Prevent state update if component unmounts
  
    try {
      setGenerationStep(1);
      setProgressPercentage(30);
  
      const aspect = aspectRatio === "9:16" ? "portrait" : "landscape";
      const url = `${AI_PROXY_URL}/unsplash/search/photos?query=${encodeURIComponent(
        searchTerms
      )}&per_page=10&orientation=${aspect}`;
  
      const response = await fetch(url);
  
      if (!response.ok) {
        throw new Error(`Unsplash API error: ${response.status} ${response.statusText}`);
      }
  
      const data = await response.json();
  
      if (!data.results || !Array.isArray(data.results)) {
        throw new Error("Invalid response format from Unsplash");
      }
  
      if (isMounted) {
        setProgressPercentage(60);
        setUnsplashImages(
          data.results.map((img) => ({
            id: img.id,
            url: img.urls?.regular || "",
            alt: img.alt_description || "No description",
            credit: img.user?.name || "Unknown",
          }))
        );
      }
  
      return data.results;
    } catch (error) {
      if (isMounted) {
        setError(`Error fetching images: ${error.message}`);
      }
      console.error("Error fetching images:", error);
      return [];
    } finally {
      if (isMounted) {
        setProgressPercentage(100);
      }
    }
  
    return () => {
      isMounted = false; // Cleanup function to avoid setting state after unmount
    };
  };

  const fetchImagesFromPexels = async (searchTerms) => {
    if (!searchTerms || typeof searchTerms !== "string") {
      setError("Invalid search term");
      return [];
    }
  
    let isMounted = true; // Prevent state update if component unmounts
  
    try {
      setGenerationStep(1);
      setProgressPercentage(30);
  
      const aspect = aspectRatio === "9:16" ? "portrait" : "landscape";
      const url = `${AI_PROXY_URL}/pexels/v1/search?query=${encodeURIComponent(
        searchTerms
      )}&per_page=10&orientation=${aspect}`;
  
      const response = await fetch(url);
  
      if (!response.ok) {
        throw new Error(`Pexels API error: ${response.status} ${response.statusText}`);
      }
  
      const data = await response.json();
  
      if (!data.photos || !Array.isArray(data.photos)) {
        throw new Error("Invalid response format from Pexels");
      }
  
      if (isMounted) {
        setProgressPercentage(60);
        setUnsplashImages(
          data.photos.map((img) => ({
            id: img.id,
            url: img.src?.large || "",
            alt: img.alt || "No description",
            credit: img.photographer || "Unknown",
          }))
        );
      }
  
      return data.photos;
    } catch (error) {
      if (isMounted) {
        setError(`Error fetching images: ${error.message}`);
      }
      console.error("Error fetching images:", error);
      return [];
    } finally {
      if (isMounted) {
        setProgressPercentage(100);
      }
    }
  
    return () => {
      isMounted = false; // Cleanup function to avoid setting state after unmount
    };
  };

  
  
  // Generate script using ChatGPT API
  const generateScriptWithGPT = async (promptText, videoStyle) => {
    try {
      setGenerationStep(0);
      setProgressPercentage(20);
      
      const response = await fetch(`${AI_PROXY_URL}/openai/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: "gpt-4-turbo",
          messages: [
            {
              role: "system",
              content: `You are a professional video script writer. Generate a short, engaging script for a ${duration}-second video in ${videoStyle} style. The script should have clear scene descriptions that can be matched with images, and include any text overlays or captions.`
            },
            {
              role: "user",
              content: promptText
            }
          ],
          max_tokens: 500,
          temperature: 0.7
        })
      });
      
      if (!response.ok) {
        throw new Error('Failed to generate script');
      }
      
      const data = await response.json();
      const generatedText = data.choices[0].message.content;
      setGeneratedScript(generatedText);
      setProgressPercentage(45);
      
      return generatedText;
    } catch (error) {
      setError('Error generating script: ' + error.message);
      console.error('Error generating script:', error);
      return '';
    }
  };
  
  // Create and render the video
  const createVideo = async (images, script) => {
    try {
      setGenerationStep(3);
      setProgressPercentage(70);
      
      // In a real implementation, you would send the images and script to your backend
      // for video composition and rendering
      // This is a simplified simulation for the prototype
      
      // Mock API call to video generation service
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      setGenerationStep(4);
      setProgressPercentage(85);
      
      // Another delay to simulate video processing
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setGenerationStep(5);
      setProgressPercentage(95);
      
      // Final render simulation
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // In a real app, you'd get back a video URL
      // For this prototype, we'll use a placeholder
      const videoUrl = '/api/placeholder/640/360';
      setVideoSrc(videoUrl);
      setVideoThumbnail(images[0]?.url || '/api/placeholder/640/360');
      
      setProgressPercentage(100);
      return videoUrl;
    } catch (error) {
      setError('Error creating video: ' + error.message);
      console.error('Error creating video:', error);
      return null;
    }
  };
  
  const handlePromptSubmit = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    
    setIsGenerating(true);
    setError(null);
    setVideoGenerated(false);
    setGenerationStep(0);
    setProgressPercentage(0);
    
    try {
      // Step 1: Generate script
      const script = await generateScriptWithGPT(prompt, style);
      if (!script) throw new Error('Failed to generate script');
      
      // Extract key terms from the prompt and script for image search
      const searchTerms = prompt.split(' ')
        .filter(word => word.length > 3)
        .slice(0, 5)
        .join(' ');
      
      // Step 2: Fetch images
      const images = await fetchImagesFromPexels(searchTerms);
      
      if (images.length === 0) throw new Error('No images found');
      
      // Step 3-6: Create and render video
      const videoUrl = await createVideo(images, script);
      if (!videoUrl) throw new Error('Failed to create video');
      
      setVideoGenerated(true);
    } catch (err) {
      setError(err.message || 'An unexpected error occurred');
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };
  
  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };
  
  const handleAdvancedOptionsToggle = () => {
    setShowAdvancedOptions(!showAdvancedOptions);
  };
  
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' + secs : secs}`;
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
                    <span className="text-gray-800 text-xs font-medium">Generate New Reel</span>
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
              <h1 className="text-2xl font-bold text-gray-800">Generate New AI Reel</h1>
              <p className="text-gray-500 mt-1">Create stunning videos for any niche with just a text prompt</p>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left column: Input and controls */}
              <div className="flex flex-col gap-6">
                {/* Prompt input section */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <Sparkles size={18} className="text-purple-600 mr-2" />
                    Enter Your Video Prompt
                  </h2>
                  
                  <form onSubmit={handlePromptSubmit}>
                    <div className="relative">
                      <textarea
                        className="w-full p-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 h-32 text-gray-700"
                        placeholder="Describe the video you want to create... (e.g., 'A travel montage of the Greek islands' or 'A product showcase for a new coffee machine')"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        disabled={isGenerating}
                      ></textarea>
                      
                      <div className="absolute bottom-3 right-3 flex items-center gap-2">
                        <button
                          type="button"
                          className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-full transition-colors"
                          title="Get prompt ideas"
                        >
                          <Info size={18} />
                        </button>
                        <button
                          type="submit"
                          className={`inline-flex items-center px-4 py-2 rounded-lg text-white ${
                            isGenerating || !prompt.trim() 
                              ? 'bg-purple-400 cursor-not-allowed' 
                              : 'bg-purple-600 hover:bg-purple-700'
                          }`}
                          disabled={isGenerating || !prompt.trim()}
                        >
                          {isGenerating ? (
                            <>
                              <Loader size={16} className="mr-2 animate-spin" />
                              Generating...
                            </>
                          ) : (
                            <>
                              <Send size={16} className="mr-2" />
                              Generate Video
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                  
                  <div className="mt-4">
                    <button
                      onClick={handleAdvancedOptionsToggle}
                      className="flex items-center text-sm text-gray-600 hover:text-purple-600"
                    >
                      <Sliders size={14} className="mr-1" />
                      Advanced Options
                      <ChevronDown size={14} className={`ml-1 transition-transform ${showAdvancedOptions ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {showAdvancedOptions && (
                      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Video Style</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={style}
                            onChange={(e) => setStyle(e.target.value)}
                            disabled={isGenerating}
                          >
                            <option value="dynamic">Dynamic & Energetic</option>
                            <option value="cinematic">Cinematic</option>
                            <option value="corporate">Corporate & Professional</option>
                            <option value="minimal">Clean & Minimal</option>
                            <option value="vintage">Vintage & Retro</option>
                          </select>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Duration</label>
                          <div className="flex items-center">
                            <input
                              type="range"
                              min="15"
                              max="60"
                              step="5"
                              value={duration}
                              onChange={(e) => setDuration(parseInt(e.target.value))}
                              className="flex-1 accent-purple-600"
                              disabled={isGenerating}
                            />
                            <span className="ml-2 text-gray-700 font-medium">{duration}s</span>
                          </div>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Resolution</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={resolution}
                            onChange={(e) => setResolution(e.target.value)}
                            disabled={isGenerating}
                          >
                            <option value="720p">720p HD</option>
                            <option value="1080p">1080p Full HD</option>
                            <option value="4k">4K Ultra HD</option>
                          </select>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Aspect Ratio</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={aspectRatio}
                            onChange={(e) => setAspectRatio(e.target.value)}
                            disabled={isGenerating}
                          >
                            <option value="16:9">16:9 (Landscape)</option>
                            <option value="9:16">9:16 (Vertical/Stories)</option>
                            <option value="1:1">1:1 (Square)</option>
                            <option value="4:5">4:5 (Instagram)</option>
                          </select>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">AI Model</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={model}
                            onChange={(e) => setModel(e.target.value)}
                            disabled={isGenerating}
                          >
                            <option value="fast-gen">Fast Gen</option>
                            <option value="realistic">Realistic</option>
                            <option value="ultra-hd">Ultra HD</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Generation Status */}
                {isGenerating && (
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                      <Clock size={18} className="text-purple-600 mr-2" />
                      Generation Status
                    </h2>
                    
                    <div className="flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700">
                          {generationSteps[generationStep]}
                        </span>
                        <span className="text-sm font-medium text-purple-600">
                          {progressPercentage}%
                        </span>
                      </div>
                      
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${progressPercentage}%` }}
                        ></div>
                      </div>
                      
                      <div className="grid grid-cols-6 gap-1 mt-2">
                        {generationSteps.map((step, index) => (
                          <div 
                            key={index}
                            className={`flex items-center justify-center rounded-full p-1 ${
                              index < generationStep 
                                ? 'bg-purple-600 text-white' 
                                : index === generationStep 
                                  ? 'bg-purple-100 text-purple-600 border border-purple-300' 
                                  : 'bg-gray-100 text-gray-400'
                            }`}
                            title={step}
                          >
                            <span className="text-xs font-medium">{index + 1}</span>
                          </div>
                        ))}
                      </div>
                      
                      <div className="text-xs text-gray-500 mt-1">
                        {generationStep < generationSteps.length - 1 ? 
                          `Processing step ${generationStep + 1} of ${generationSteps.length}. Estimated time remaining: ${Math.round((generationSteps.length - generationStep - 1) * (model === 'fast-gen' ? 1.5 : 2))} seconds` :
                          "Finalizing your video..."
                        }
                      </div>
                    </div>
                  </div>
                )}
                
                {/* API Info & Error Display */}
                {error && (
                  <div className="bg-red-50 p-4 rounded-xl border border-red-100">
                    <h3 className="font-medium text-red-800 mb-1">Error occurred</h3>
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                )}
                
                {/* AI Model Info Card */}
                <div className="bg-purple-50 p-6 rounded-xl border border-purple-100">
                  <div className="flex items-start">
                    <div className="p-2 bg-purple-100 rounded-lg mr-4">
                      <Zap size={24} className="text-purple-600" />
                    </div>
                    <div>
                      <h3 className="font-medium text-purple-800 mb-1">AI Model: {model === 'ultra-hd' ? 'Ultra HD' : model === 'realistic' ? 'Realistic' : 'Fast Gen'}</h3>
                      <p className="text-sm text-purple-700">
                        {model === 'ultra-hd' ? 
                          'Our highest quality model that produces cinema-quality visuals with precise attention to details and realistic motion. Ideal for professional content.' : 
                          model === 'realistic' ? 
                          'Balanced quality and speed with realistic visuals and smooth transitions. Great for most commercial and social media needs.' : 
                          'Our fastest model optimized for quick generation with good visual quality. Perfect for rapid prototyping and testing.'}
                      </p>
                      
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="bg-white rounded p-2 flex items-center">
                          <Video size={16} className="text-purple-600 mr-2" />
                          <span className="text-xs text-gray-700">
                            {model === 'ultra-hd' ? 'High Details' : model === 'realistic' ? 'Balanced Details' : 'Standard Details'}
                          </span>
                        </div>
                        <div className="bg-white rounded p-2 flex items-center">
                          <Clock size={16} className="text-purple-600 mr-2" />
                          <span className="text-xs text-gray-700">
                            {model === 'ultra-hd' ? '~1 min generation' : model === 'realistic' ? '~40s generation' : '~20s generation'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Right column: Preview and output */}
              <div className="flex flex-col gap-6">
                {/* Video preview section */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 h-full flex flex-col">
                  <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <Video size={18} className="text-purple-600 mr-2" />
                    Video Preview
                  </h2>
                  
                  <div className="flex-1 flex flex-col justify-center items-center bg-gray-100 rounded-lg p-4 relative">
                    {!videoGenerated && !isGenerating ? (
                      <div className="flex flex-col items-center justify-center py-16">
                        <FileVideo size={48} className="text-gray-400 mb-4" />
                        <h3 className="text-lg font-medium text-gray-700 mb-1">No video generated yet</h3>
                        <p className="text-sm text-gray-500 text-center">
                          Enter a prompt and hit "Generate Video" to create your AI reel
                        </p>
                      </div>
                    ) : isGenerating ? (
                      <div className="flex flex-col items-center justify-center py-16">
                        <div className="w-16 h-16 rounded-full bg-purple-100 flex items-center justify-center mb-4">
                          <Loader size={32} className="text-purple-600 animate-spin" />
                        </div>
                        <h3 className="text-lg font-medium text-gray-700 mb-1">Generating your video</h3>
                        <p className="text-sm text-gray-500 text-center">
                          This will take approximately {model === 'fast-gen' ? '30 seconds' : model === 'realistic' ? '45 seconds' : '60 seconds'}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="w-full aspect-video bg-black rounded-md overflow-hidden">
                          <video
                            ref={videoRef}
                            className="w-full h-full object-cover"
                            src={videoSrc || "/api/placeholder/640/360"}
                            poster={videoThumbnail || "/api/placeholder/640/360"}
                            onEnded={() => setIsPlaying(false)}
                          ></video>
                        </div>
                        
                        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-60 text-white rounded-full px-4 py-2 flex items-center space-x-4">
                          <button 
                            onClick={togglePlay}
                            className="p-2 hover:bg-white hover:bg-opacity-20 rounded-full"
                          >
                            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
                          </button>
                          <div className="w-48 bg-white bg-opacity-30 rounded-full h-1 relative">
                            <div 
                              className="bg-white h-1 rounded-full" 
                              style={{ 
                                width: videoRef.current ? 
                                  `${(currentVideoTime / videoRef.current.duration) * 100}%` : '0%' 
                              }}
                            ></div>
                          </div>
                          <span className="text-xs">
                            {videoRef.current ? 
                              `${formatTime(currentVideoTime)} / ${formatTime(videoRef.current.duration || duration)}` : 
                              `0:00 / ${formatTime(duration)}`
                            }
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  
                  {videoGenerated && (
                    <div className="mt-4">
                      <h3 className="font-medium text-gray-800 mb-2">Generated from:</h3>
                      <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-md border border-gray-200">
                        "{prompt}"
                      </p>
                      
                      {generatedScript && (
                        <div className="mt-3">
                          <h3 className="font-medium text-gray-800 mb-2">Generated Script:</h3>
                          <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded-md border border-gray-200 max-h-32 overflow-y-auto">
                            {generatedScript}
                          </div>
                        </div>
                      )}
                      
                      <div className="mt-4 flex flex-wrap gap-2">
                        <span className="px-2 py-1 bg-purple-50 text-purple-700 text-xs font-medium rounded-md border border-purple-100 flex items-center">
                          <Check size={12} className="mr-1" />
                          {duration}s duration
                        </span>
                        <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded-md border border-blue-100 flex items-center">
                          <Check size={12} className="mr-1" />
                          {resolution}
                        </span>
                        <span className="px-2 py-1 bg-green-50 text-green-700 text-xs font-medium rounded-md border border-green-100 flex items-center">
                          <Check size={12} className="mr-1" />
                          {aspectRatio} ratio
                        </span>
                      </div>
                      
                      {unsplashImages.length > 0 && (
                        <div className="mt-3">
                          <h3 className="font-medium text-gray-800 mb-2">Images Used:</h3>
                          <div className="flex overflow-x-auto gap-2 pb-2">
                            {unsplashImages.slice(0, 5).map(img => (
                              <div key={img.id} className="flex-shrink-0">
                                <div 
                                  className="w-16 h-16 rounded-md bg-cover bg-center border border-gray-200" 
                                  style={{ backgroundImage: `url(${img.url})` }}
                                  title={img.alt}
                                ></div>
                                <p className="text-xs text-gray-500 truncate w-16 mt-1">
                                  by {img.credit}
                                </p>
                              </div>
                            ))}
                            {unsplashImages.length > 5 && (
                              <div className="flex-shrink-0 w-16 h-16 rounded-md bg-gray-100 flex items-center justify-center border border-gray-200">
                                <span className="text-xs text-gray-500">+{unsplashImages.length - 5}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button 
                          className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                          // onClick={handleVideoDownload}
                        >
                          <Download size={16} className="mr-2" />
                          Download
                        </button>
                        <button 
                          className="inline-flex items-center px-3 py-2 border border-purple-600 rounded-lg text-sm font-medium text-purple-600 bg-white hover:bg-purple-50"
                          // onClick={handleAddToLibrary}
                        >
                          <FolderPlus size={16} className="mr-2" />
                          Save to Library
                        </button>
                        <button 
                          className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                          // onClick={handleShareVideo}
                        >
                          <Share size={16} className="mr-2" />
                          Share
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Related templates */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <LayoutTemplate size={18} className="text-purple-600 mr-2" />
                    Related Templates
                  </h2>
                  
                  <div className="grid grid-cols-2 gap-3">
                    {relatedTemplates.map(template => (
                      <div 
                        key={template.id}
                        className="border border-gray-200 rounded-lg overflow-hidden hover:border-purple-300 transition-colors cursor-pointer group"
                      >
                        <div 
                          className="h-24 bg-cover bg-center" 
                          style={{ backgroundImage: `url(${template.thumbnail})` }}
                        >
                          <div className="w-full h-full bg-black bg-opacity-30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Play size={20} className="text-white" />
                          </div>
                        </div>
                        <div className="p-3">
                          <h3 className="font-medium text-gray-800 text-sm">{template.name}</h3>
                          <p className="text-xs text-gray-500 mt-1">{template.duration}s • {template.style}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <button 
                    className="mt-4 w-full py-2 text-center text-sm text-purple-600 font-medium hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors"
                  >
                    View All Templates
                  </button>
                </div>
              </div>
            </div>
            
            {/* Additional Features Section */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mt-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">Enhance Your Video</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors cursor-pointer group">
                  <div className="flex items-start">
                    <div className="p-2 bg-blue-100 rounded-lg mr-3">
                      <Music size={20} className="text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-800 mb-1 group-hover:text-purple-600 transition-colors">Add Background Music</h3>
                      <p className="text-xs text-gray-500">Choose from our library of royalty-free tracks</p>
                    </div>
                  </div>
                </div>
                
                <div className="border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors cursor-pointer group">
                  <div className="flex items-start">
                    <div className="p-2 bg-green-100 rounded-lg mr-3">
                      <Mic size={20} className="text-green-600" />
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-800 mb-1 group-hover:text-purple-600 transition-colors">Add Voiceover</h3>
                      <p className="text-xs text-gray-500">AI-generated or upload your own audio</p>
                    </div>
                  </div>
                </div>
                
                <div className="border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors cursor-pointer group">
                  <div className="flex items-start">
                    <div className="p-2 bg-yellow-100 rounded-lg mr-3">
                      <Type size={20} className="text-yellow-600" />
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-800 mb-1 group-hover:text-purple-600 transition-colors">Add Text Overlays</h3>
                      <p className="text-xs text-gray-500">Captions, titles, and animated text</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Save Generation Modal */}
            {showSaveModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-xl p-6 max-w-md w-full">
                  <h2 className="text-xl font-bold text-gray-800 mb-4">Save to Library</h2>
                  
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Video Title
                    </label>
                    <input
                      type="text"
                      className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      placeholder="Enter a title for your video"
                      value={saveVideoTitle}
                      onChange={(e) => setSaveVideoTitle(e.target.value)}
                    />
                  </div>
                  
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Collection
                    </label>
                    <select
                      className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      value={saveVideoCollection}
                      onChange={(e) => setSaveVideoCollection(e.target.value)}
                    >
                      <option value="default">Default Collection</option>
                      <option value="marketing">Marketing</option>
                      <option value="product">Product Demos</option>
                      <option value="social">Social Media</option>
                      <option value="new">+ Create New Collection</option>
                    </select>
                  </div>
                  
                  {saveVideoCollection === 'new' && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        New Collection Name
                      </label>
                      <input
                        type="text"
                        className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                        placeholder="Enter collection name"
                        value={newCollectionName}
                        onChange={(e) => setNewCollectionName(e.target.value)}
                      />
                    </div>
                  )}
                  
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Tags
                    </label>
                    <input
                      type="text"
                      className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      placeholder="Enter tags separated by commas"
                      value={saveVideoTags}
                      onChange={(e) => setSaveVideoTags(e.target.value)}
                    />
                  </div>
                  
                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                      onClick={() => setShowSaveModal(false)}
                    >
                      Cancel
                    </button>
                    <button
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                      onClick={handleSaveConfirm}
                    >
                      Save Video
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {/* Share Video Modal */}
            {showShareModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-xl p-6 max-w-md w-full">
                  <h2 className="text-xl font-bold text-gray-800 mb-4">Share Your Video</h2>
                  
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Share Link
                    </label>
                    <div className="flex">
                      <input
                        type="text"
                        className="flex-1 p-2 border border-gray-300 rounded-l-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                        value={shareLink}
                        readOnly
                      />
                      <button
                        className="px-3 py-2 bg-purple-600 text-white rounded-r-md hover:bg-purple-700"
                        onClick={() => {
                          navigator.clipboard.writeText(shareLink);
                          setLinkCopied(true);
                          setTimeout(() => setLinkCopied(false), 2000);
                        }}
                      >
                        {linkCopied ? <Check size={16} /> : <Copy size={16} />}
                      </button>
                    </div>
                    {linkCopied && (
                      <p className="text-xs text-green-600 mt-1">Link copied to clipboard!</p>
                    )}
                  </div>
                  
                  <div className="mb-6">
                    <p className="text-sm text-gray-600">
                      Share directly to:
                    </p>
                    <div className="flex gap-2 mt-2">
                      <button className="p-2 bg-blue-100 rounded-full text-blue-600 hover:bg-blue-200">
                        <Facebook size={20} />
                      </button>
                      <button className="p-2 bg-sky-100 rounded-full text-sky-600 hover:bg-sky-200">
                        <Twitter size={20} />
                      </button>
                      <button className="p-2 bg-blue-100 rounded-full text-blue-600 hover:bg-blue-200">
                        <Linkedin size={20} />
                      </button>
                      <button className="p-2 bg-red-100 rounded-full text-red-600 hover:bg-red-200">
                        <Youtube size={20} />
                      </button>
                      <button className="p-2 bg-pink-100 rounded-full text-pink-600 hover:bg-pink-200">
                        <Instagram size={20} />
                      </button>
                      <button className="p-2 bg-black rounded-full text-white hover:bg-gray-800">
                        <TikTok size={20} />
                      </button>
                    </div>
                  </div>
                  
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Embed Code
                    </label>
                    <textarea
                      className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 h-24 text-xs font-mono"
                      value={embedCode}
                      readOnly
                    ></textarea>
                  </div>
                  
                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                      onClick={() => setShowShareModal(false)}
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {/* Success toast notification */}
            {showSuccessToast && (
              <div className="fixed bottom-4 right-4 bg-green-50 border border-green-100 rounded-lg p-4 shadow-lg flex items-start max-w-sm z-50 animate-slide-up">
                <div className="p-2 bg-green-100 rounded-full mr-3 mt-1">
                  <Check size={16} className="text-green-600" />
                </div>
                <div>
                  <h3 className="font-medium text-green-800">{successToastMessage}</h3>
                  <p className="text-xs text-green-600 mt-1">You can find it in your library</p>
                </div>
                <button 
                  className="ml-4 text-green-500 hover:text-green-700"
                  onClick={() => setShowSuccessToast(false)}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            
            {/* Error toast notification */}
            {showErrorToast && (
              <div className="fixed bottom-4 right-4 bg-red-50 border border-red-100 rounded-lg p-4 shadow-lg flex items-start max-w-sm z-50 animate-slide-up">
                <div className="p-2 bg-red-100 rounded-full mr-3 mt-1">
                  <AlertTriangle size={16} className="text-red-600" />
                </div>
                <div>
                  <h3 className="font-medium text-red-800">{errorToastMessage}</h3>
                  <p className="text-xs text-red-600 mt-1">Please try again or contact support</p>
                </div>
                <button 
                  className="ml-4 text-red-500 hover:text-red-700"
                  onClick={() => setShowErrorToast(false)}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            
            {/* Upgrade Plan Modal */}
            {showUpgradeModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-xl p-6 max-w-md w-full">
                  <div className="flex justify-between items-start mb-4">
                    <h2 className="text-xl font-bold text-gray-800">Upgrade Your Plan</h2>
                    <button 
                      className="text-gray-500 hover:text-gray-700"
                      onClick={() => setShowUpgradeModal(false)}
                    >
                      <X size={20} />
                    </button>
                  </div>
                  
                  <div className="bg-purple-50 p-4 rounded-lg border border-purple-100 mb-4">
                    <div className="flex items-center mb-2">
                      <Zap size={18} className="text-purple-600 mr-2" />
                      <h3 className="font-medium text-purple-800">You've reached your limit</h3>
                    </div>
                    <p className="text-sm text-purple-700">
                      Your current plan allows for 5 AI-generated videos per month. 
                      Upgrade to continue creating amazing videos.
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors cursor-pointer relative">
                      <div className="absolute top-2 right-2 bg-gray-200 text-gray-700 text-xs font-medium px-2 py-1 rounded-full">
                        Current
                      </div>
                      <h3 className="font-medium text-gray-800 mb-2">Free Plan</h3>
                      <p className="text-2xl font-bold text-gray-900 mb-2">$0<span className="text-sm font-normal text-gray-500">/month</span></p>
                      <ul className="text-sm text-gray-600 space-y-2 mb-4">
                        <li className="flex items-center">
                          <Check size={14} className="text-green-600 mr-2" />
                          5 videos per month
                        </li>
                        <li className="flex items-center">
                          <Check size={14} className="text-green-600 mr-2" />
                          720p resolution
                        </li>
                        <li className="flex items-center">
                          <Check size={14} className="text-green-600 mr-2" />
                          30 seconds max length
                        </li>
                        <li className="flex items-center">
                          <X size={14} className="text-red-500 mr-2" />
                          No commercial use
                        </li>
                      </ul>
                    </div>
                    
                    <div className="border-2 border-purple-400 rounded-lg p-4 hover:border-purple-600 transition-colors cursor-pointer bg-white shadow-sm relative">
                      <div className="absolute top-2 right-2 bg-purple-600 text-white text-xs font-medium px-2 py-1 rounded-full">
                        Recommended
                      </div>
                      <h3 className="font-medium text-gray-800 mb-2">Pro Plan</h3>
                      <p className="text-2xl font-bold text-gray-900 mb-2">$29<span className="text-sm font-normal text-gray-500">/month</span></p>
                      <ul className="text-sm text-gray-600 space-y-2 mb-4">
                        <li className="flex items-center">
                          <Check size={14} className="text-green-600 mr-2" />
                          Unlimited videos
                        </li>
                        <li className="flex items-center">
                          <Check size={14} className="text-green-600 mr-2" />
                          4K resolution
                        </li>
                        <li className="flex items-center">
                          <Check size={14} className="text-green-600 mr-2" />
                          3 minutes max length
                        </li>
                        <li className="flex items-center">
                          <Check size={14} className="text-green-600 mr-2" />
                          Commercial license
                        </li>
                        <li className="flex items-center">
                          <Check size={14} className="text-green-600 mr-2" />
                          Premium templates
                        </li>
                      </ul>
                    </div>
                  </div>
                  
                  <button
                    className="w-full py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 font-medium"
                    onClick={() => {
                      setShowUpgradeModal(false);
                      // Add upgrade logic here
                    }}
                  >
                    Upgrade to Pro
                  </button>
                  
                  <p className="text-xs text-gray-500 text-center mt-3">
                    Secure payment processing. Cancel anytime.
                  </p>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </CssVarsProvider>
  );
}

            
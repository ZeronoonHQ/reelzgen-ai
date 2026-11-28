import * as React from 'react';
import { useState, useRef, useEffect } from 'react';
import { CssVarsProvider } from '@mui/joy';

import supabase from '../../utils/supabase.ts';
import {Box} from "@mui/joy";

// Import your local components
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { useNavigate } from 'react-router-dom';
// Icons from lucide-react
import { 
  Home,
  ChevronRight, 
  Film as FilmIcon, 
  Sparkles,
  Laugh,
  Sliders,
  Clock,
  Video,
  Image,
  Pause,
  Play,
  ChevronDown,
  Settings,
  RefreshCw,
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
  AlertCircle
} from 'lucide-react';
import { API_URL } from '@/config';

export default function GenerateNewReel() {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const [videoGenerated, setVideoGenerated] = useState(false);
  const [style, setStyle] = useState('dynamic');
  const [duration, setDuration] = useState(30);
  const [resolution, setResolution] = useState('1080p');
  const [model, setModel] = useState('curated');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef(null);
  
  // Credit system states
  const [userCredits, setUserCredits] = useState(null);
  const [creditsRequired, setCreditsRequired] = useState(0);
  const [creditCheckError, setCreditCheckError] = useState(null);
  const [isCheckingCredits, setIsCheckingCredits] = useState(false);
  
  // Generation progress states
  const [generationStep, setGenerationStep] = useState(0);
  const [progressPercentage, setProgressPercentage] = useState(0);
  const [userId, setUserId] = useState('');

  const [generationType, setGenerationType] = useState('viral-slideshow');

  // Meme marketing specific states
  const [memeStyle, setMemeStyle] = useState('trending');
  const [memeLanguage, setMemeLanguage] = useState('en');
  const [memeTemplate, setMemeTemplate] = useState('default');

  const generationSteps = {
    'viral-slideshow': [
      "Analyzing prompt and generating script",
      "Creating storyboard and scenes",
      "Generating visual assets",
      "Composing video sequences",
      "Adding transitions and effects",
      "Rendering final video"
    ],
    'meme-marketing': [
      "Analyzing meme trend and context",
      "Selecting appropriate template",
      "Generating witty text overlay",
      "Creating visual elements",
      "Adding meme-specific effects",
      "Rendering viral meme"
    ]
  };

  // Calculate required credits based on selected options
  useEffect(() => {
    const baseCredits = {
      'viral-slideshow': {
        'curated': 1,
        'stock': 1,
        'cinematic': 1,
        'ultra-hd': 1
      },
      'meme-marketing': {
        'basic': 1,
        'trending': 1,
        'viral': 1
      }
    };
    
    let additionalCredits = 0;
    let creditModel = generationType === 'viral-slideshow' ? model : memeStyle;
    
    if (generationType === 'viral-slideshow') {
      if (resolution === '4k') additionalCredits += 2;
      else if (resolution === '1080p') additionalCredits += 1;
      
      if (duration > 45) additionalCredits += 2;
      else if (duration > 30) additionalCredits += 1;
    }

    // setCreditsRequired(baseCredits[generationType][creditModel] + additionalCredits);
    setCreditsRequired(baseCredits[generationType][creditModel]);
  }, [generationType, model, resolution, duration, memeStyle]);
  
  // Fetch user's available credits on component mount
  useEffect(() => {
    const fetchUserCredits = async () => {
      try {
        
        const { data: { user }, error: userError } = await supabase.auth.getUser();

            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                setIsLoading(false);
                return;
            }

            setUserId(user.id || '');


        const { data: subscriptionData, error: subscriptionError } = await supabase
                .from('subscriptions')
                .select('entitlement_status, is_trial, trial_used, expiration_date, plan, credits')
                .eq('user_id', user.id)
                .single();

            if (subscriptionError) {
                console.error('Error fetching subscription data:', subscriptionError.message);
                setIsLoading(false);
                return;
            }

            
        setUserCredits(subscriptionData.credits || 0);
      } catch (error) {
        console.error('Error fetching credits:', error);
        setCreditCheckError('Unable to fetch your available credits');
      }
    };
    
    fetchUserCredits();
  }, []);
  
  const checkAndDeductCredits = async () => {
    setIsCheckingCredits(true);
    setCreditCheckError(null);


    
    try {

      console.log(userId);

      const response = await fetch(`${API_URL}/credits/check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          videoType: model,
          userId: userId,
          resolution,
          duration,
          creditsRequired
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Credit check failed');
      }
      
      setUserCredits(data.remainingCredits);
      return true;
    } catch (error) {
      console.error('Credit check error:', error);
      setCreditCheckError(error.message || 'Insufficient credits to generate this video');
      return false;
    } finally {
      setIsCheckingCredits(false);
    }
  };

  const handleGenerateVideo = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    
    // First check if user has enough credits
    const hasSufficientCredits = await checkAndDeductCredits();
    
    if (!hasSufficientCredits) {
      return;
    }
    
    // Start the generation simulation
    setIsGenerating(true);
    setGenerationStep(0);
    setProgressPercentage(0);
    setVideoGenerated(false);
    
    // Simulate generation process
    const totalDuration = 3000; // 3 seconds total
    const currentSteps = generationSteps[generationType];
    const stepDuration = totalDuration / currentSteps.length;
    
    // Simulate progress updates
    let currentStep = 0;
    const interval = setInterval(() => {
      if (currentStep >= currentSteps.length) {
        clearInterval(interval);
        setVideoGenerated(true);
        setIsGenerating(false);
        
        // Only navigate after the generation is complete
        if (prompt.trim()) {
          // Navigate to different routes based on generation type
          if (generationType === 'viral-slideshow') {
            navigate(`/gen?query=${encodeURIComponent(prompt)}&type=${generationType}&model=${model}`);
          } else if (generationType === 'meme-marketing') {
            navigate(`/meme?query=${encodeURIComponent(prompt)}&type=${generationType}&model=${model}`);
          }
        }
        
        return;
      }
      
      setGenerationStep(currentStep);
      
      // Update progress within current step (0-100% for each step)
      const innerInterval = setInterval(() => {
        setProgressPercentage(prev => {
          const newProgress = prev + 5;
          if (newProgress >= 100) {
            clearInterval(innerInterval);
            currentStep++;
            return 0;
          }
          return newProgress;
        });
      }, stepDuration / 20);
      
    }, stepDuration);
  };

  // Render method modifications to support meme marketing
  const renderAdvancedOptions = () => {
    if (generationType === 'viral-slideshow') {
      return (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Existing advanced options for slideshow */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Video Style</label>
            <select
              className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              disabled={isGenerating || isCheckingCredits}
            >
              <option value="dynamic">Dynamic & Energetic</option>
              <option value="cinematic">Cinematic</option>
              <option value="corporate">Corporate & Professional</option>
              <option value="minimal">Clean & Minimal</option>
              <option value="vintage">Vintage & Retro</option>
            </select>
          </div>
          
          {/* Rest of the existing advanced options... */}
        </div>
      );
    }

    

    if (generationType === 'meme-marketing') {
      return (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Meme Style</label>
            <select
              className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              value={memeStyle}
              onChange={(e) => setMemeStyle(e.target.value)}
              disabled={isGenerating || isCheckingCredits}
            >
              <option value="basic">Basic Meme</option>
              <option value="trending">Trending Meme</option>
              <option value="viral">Viral Potential</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Meme Language</label>
            <select
              className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              value={memeLanguage}
              onChange={(e) => setMemeLanguage(e.target.value)}
              disabled={isGenerating || isCheckingCredits}
            >
              <option value="en">English</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
              <option value="trending">Trending Language</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Meme Template</label>
            <select
              className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              value={memeTemplate}
              onChange={(e) => setMemeTemplate(e.target.value)}
              disabled={isGenerating || isCheckingCredits}
            >
              <option value="default">Default Template</option>
              <option value="classic-meme">Classic Meme Format</option>
              <option value="social-media">Social Media Style</option>
              <option value="reaction">Reaction Meme</option>
            </select>
          </div>
        </div>
      );
    }

    return null;
  };

  const renderModelInfoCard = () => {
    if (generationType === 'viral-slideshow') {
      return (
        <div className="bg-purple-50 p-6 rounded-xl border border-purple-100">
          <div className="flex items-start">
            <div className="p-2 bg-purple-100 rounded-lg mr-4">
              <Zap size={24} className="text-purple-600" />
            </div>
            <div>
              <h3 className="font-medium text-purple-800 mb-1">AI Model: Ultra HD</h3>
              <p className="text-sm text-purple-700">
                Our highest quality model that produces cinema-quality visuals with precise attention to details and realistic motion. 
                Ideal for professional marketing content and presentations.
              </p>
              
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="bg-white rounded p-2 flex items-center">
                  <Video size={16} className="text-purple-600 mr-2" />
                  <span className="text-xs text-gray-700">High Details</span>
                </div>
                <div className="bg-white rounded p-2 flex items-center">
                  <Clock size={16} className="text-purple-600 mr-2" />
                  <span className="text-xs text-gray-700">~1 min generation</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (generationType === 'meme-marketing') {
      return (
        <div className="bg-purple-50 p-6 rounded-xl border border-purple-100">
          <div className="flex items-start">
            <div className="p-2 bg-purple-100 rounded-lg mr-4">
              <Laugh size={24} className="text-purple-600" />
            </div>
            <div>
              <h3 className="font-medium text-purple-800 mb-1">Meme Marketing Engine</h3>
              <p className="text-sm text-purple-700">
                Our AI-powered meme generator analyzes trending content and creates contextually relevant, engaging memes 
                that capture audience attention and drive viral potential.
              </p>
              
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="bg-white rounded p-2 flex items-center">
                  <MessageSquare size={16} className="text-purple-600 mr-2" />
                  <span className="text-xs text-gray-700">Witty Text</span>
                </div>
                <div className="bg-white rounded p-2 flex items-center">
                  <Share2 size={16} className="text-purple-600 mr-2" />
                  <span className="text-xs text-gray-700">Viral Potential</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  const handleAdvancedOptionsToggle = () => {
    setShowAdvancedOptions(!showAdvancedOptions);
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
              <p className="text-gray-500 mt-1">Create stunning videos with just a text prompt</p>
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
                    <span className="text-purple-700 font-medium">{creditsRequired} credits</span> required
                  </div>
                  <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">Create AI-Generated Reel</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div 
                  className={`p-4 border rounded-lg cursor-pointer transition-all ${generationType === 'viral-slideshow' ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}
                  onClick={() => setGenerationType('viral-slideshow')}
                >
                  <div className="flex items-center">
                    <div className={`p-2 rounded-md ${generationType === 'viral-slideshow' ? 'bg-purple-100 text-purple-600' : 'bg-gray-100 text-gray-500'}`}>
                      <FilmIcon size={20} />
                    </div>
                    <div className="ml-3">
                      <p className="font-medium">Viral Slideshow</p>
                      <p className="text-xs text-gray-500 mt-1">Turn slides into engaging videos</p>
                    </div>
                  </div>
                </div>
                
                <div 
                  className={`p-4 border rounded-lg cursor-pointer transition-all ${generationType === 'meme-marketing' ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}
                  onClick={() => setGenerationType('meme-marketing')}
                >
                  <div className="flex items-center">
                    <div className={`p-2 rounded-md ${generationType === 'meme-marketing' ? 'bg-purple-100 text-purple-600' : 'bg-gray-100 text-gray-500'}`}>
                      <Laugh size={20} />
                    </div>
                    <div className="ml-3">
                      <p className="font-medium">Meme Marketing</p>
                      <p className="text-xs text-gray-500 mt-1">Create viral memes in seconds</p>
                    </div>
                  </div>
                </div>
                
                <div 
                  className={`p-4 border rounded-lg cursor-pointer transition-all opacity-70`}
                >
                  <div className="flex items-center">
                    <div className={`p-2 rounded-md bg-gray-100 text-gray-500`}>
                      <RefreshCw size={20} />
                    </div>
                    <div className="ml-3">
                      <p className="font-medium">UGC</p>
                      <p className="text-xs text-gray-500 mt-1">Coming soon...</p>
                    </div>
                  </div>
                  {/* <div className="absolute top-2 right-2 px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-xs font-medium">
                    Soon
                  </div> */}
                </div>
              </div>
            </div>
            
            <div className="">
              {/* Left column: Input and controls */}
              <div className="flex flex-col gap-6">
                {/* Prompt input section */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <Sparkles size={18} className="text-purple-600 mr-2" />
                    Enter Your Video Prompt
                  </h2>
                  
                  {creditCheckError && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start">
                      <AlertCircle size={18} className="text-red-500 mr-2 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-red-700">{creditCheckError}</p>
                    </div>
                  )}
                  
                  <form onSubmit={handleGenerateVideo}>
                    <div className="relative">
                      <textarea
                        className="w-full p-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 h-32 text-gray-700"
                        placeholder="Describe the video you want to create... (e.g., 'A motivational reel about overcoming challenges and finding success')"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        disabled={isGenerating || isCheckingCredits}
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
                            isGenerating || isCheckingCredits || !prompt.trim() || userCredits < creditsRequired
                              ? 'bg-purple-400 cursor-not-allowed' 
                              : 'bg-purple-600 hover:bg-purple-700'
                          }`}
                          // disabled={isGenerating || isCheckingCredits || !prompt.trim() || userCredits < creditsRequired}
                        >
                          {isGenerating ? (
                            <>
                              <Loader size={16} className="mr-2 animate-spin" />
                              Generating...
                            </>
                          ) : isCheckingCredits ? (
                            <>
                              <Loader size={16} className="mr-2 animate-spin" />
                              Checking credits...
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
                          <label className="block text-sm font-medium text-gray-700 mb-1">Image Model</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={model}
                            onChange={(e) => setModel(e.target.value)}
                            disabled={isGenerating || isCheckingCredits}
                          >
                            <option value="curated">Ultra Curated (Default)</option>
                            <option value="stock">Stock Image (Faster)</option>
                          </select>
                        </div>


                        {/* <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Video Style</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={style}
                            onChange={(e) => setStyle(e.target.value)}
                            disabled={isGenerating || isCheckingCredits}
                          >
                            <option value="dynamic">Dynamic & Energetic</option>
                            <option value="cinematic">Cinematic</option>
                            <option value="corporate">Corporate & Professional</option>
                            <option value="minimal">Clean & Minimal</option>
                            <option value="vintage">Vintage & Retro</option>
                          </select>
                        </div> */}
                        
                        {/* <div>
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
                              disabled={isGenerating || isCheckingCredits}
                            />
                            <span className="ml-2 text-gray-700 font-medium">{duration}s</span>
                          </div>
                        </div> */}
                        
                        {/* <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Resolution</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={resolution}
                            onChange={(e) => setResolution(e.target.value)}
                            disabled={isGenerating || isCheckingCredits}
                          >
                            <option value="720p">720p HD</option>
                            <option value="1080p">1080p Full HD</option>
                            <option value="4k">4K Ultra HD</option>
                          </select>
                        </div> */}
                        
                        {/* <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Aspect Ratio</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={aspectRatio}
                            onChange={(e) => setAspectRatio(e.target.value)}
                            disabled={isGenerating || isCheckingCredits}
                          >
                            <option value="16:9">16:9 (Landscape)</option>
                            <option value="9:16">9:16 (Vertical/Stories)</option>
                            <option value="1:1">1:1 (Square)</option>
                            <option value="4:5">4:5 (Instagram)</option>
                          </select>
                        </div> */}
                        
                        {/* <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">AI Model</label>
                          <select
                            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                            value={model}
                            onChange={(e) => setModel(e.target.value)}
                            disabled={isGenerating || isCheckingCredits}
                          >
                            <option value="slideshow">Fast Gen (1 credit)</option>
                            <option value="dynamic">Standard (2 credits)</option>
                            <option value="cinematic">Cinematic (3 credits)</option>
                            <option value="ultra-hd">Ultra HD (4 credits)</option>
                          </select>
                        </div> */}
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
                        {generationSteps[generationType].map((step, index) => (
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
                        {generationStep < generationSteps[generationType].length - 1 ? 
                          `Processing step ${generationStep + 1} of ${generationSteps[generationType].length}. Estimated time remaining: ${Math.round((generationSteps[generationType].length - generationStep - 1) * 2)} seconds` :
                          "Finalizing your video..."
                        }
                      </div>
                    </div>
                  </div>
                )}
                
                {/* AI Model Info Card */}
                <div className="bg-purple-50 p-6 rounded-xl border border-purple-100">
                  <div className="flex items-start">
                    <div className="p-2 bg-purple-100 rounded-lg mr-4">
                      <Zap size={24} className="text-purple-600" />
                    </div>
                    <div>
                      <h3 className="font-medium text-purple-800 mb-1">AI Model: Ultra HD</h3>
                      <p className="text-sm text-purple-700">
                        Our highest quality model that produces cinema-quality visuals with precise attention to details and realistic motion. 
                        Ideal for professional marketing content and presentations.
                      </p>
                      
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="bg-white rounded p-2 flex items-center">
                          <Video size={16} className="text-purple-600 mr-2" />
                          <span className="text-xs text-gray-700">High Details</span>
                        </div>
                        <div className="bg-white rounded p-2 flex items-center">
                          <Clock size={16} className="text-purple-600 mr-2" />
                          <span className="text-xs text-gray-700">~1 min generation</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              
              </div>
            </div>
          </div>
        </main>
      </div>
    </CssVarsProvider>
  );
}




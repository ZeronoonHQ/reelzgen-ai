import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { Box, CssVarsProvider } from "@mui/joy";
import { Home, ChevronRight, ArrowLeft, Wand2, Sparkles, Image, Info, Zap } from 'lucide-react';
import { toast } from "sonner";
import supabase from '../../utils/supabase';
import { PromptTips } from './PromptTips';
import { API_URL } from '@/config';

const ModelGenerator = () => {
  const router = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [stylePreset, setStylePreset] = useState('none');
  const [isGenerating, setIsGenerating] = useState(false);
  const [recentModels, setRecentModels] = useState([]);
  const [activeTab, setActiveTab] = useState('generator');
  const [userId, setUserId] = useState('');
  const [userCredits, setUserCredits] = useState(null);
  const [creditCheckError, setCreditCheckError] = useState(null);
  const creditsRequired = 1; // 1 credit per image

  useEffect(() => {
    fetchRecentModels();
  }, []);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();

        if (user) {
          const id = user.id || '';
          setUserId(id);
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
          setCreditCheckError('Unable to fetch your subscription data');
          return;
        }

        setUserCredits(subscriptionData.credits || 0);
      } catch (error) {
        console.error('Error fetching credits:', error);
        setCreditCheckError('Unable to fetch your available credits');
      }
    };

    if (userId) {
      fetchUserCredits();
    }
  }, [userId]);

  const fetchRecentModels = async () => {
    try {
      const { data, error } = await supabase
          .from('ai_models')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5);

      if (error) throw error;
      setRecentModels(data || []);
    } catch (error) {
      console.error('Error fetching recent models:', error);
      toast.error('Failed to load recent models');
    }
  };

  // Function to check and deduct credits
  const checkAndDeductCredits = async () => {
    try {
      const response = await fetch(`${API_URL}/credits/check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          featureType: 'model_generation',
          resolution: aspectRatio,
          creditsRequired,
          userId
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to process credits');
      }

      // Update local credit count
      setUserCredits(data.remainingCredits);
      return true;
    } catch (error) {
      console.error('Credit check error:', error);
      toast.error(error.message || 'Insufficient credits. Please upgrade your plan.');
      return false;
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error('Please enter a prompt');
      return;
    }

    // Check if user has enough credits
    if (userCredits < creditsRequired) {
      toast.error(`Insufficient credits. You need ${creditsRequired} credit for generating a model.`);
      return;
    }

    // First check and deduct credits
    const creditCheckSuccess = await checkAndDeductCredits();
    if (!creditCheckSuccess) {
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch(`${API_URL}/generate-ai-model`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt,
          userId: userId,
          negative_prompt: negativePrompt,
          aspect_ratio: aspectRatio,
          style_preset: stylePreset === 'none' ? undefined : stylePreset
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to generate model');
      }

      toast.success('Model generation started!');
      fetchRecentModels(); // Refresh the list to show the processing model

      // Optional: redirect to the library to see processing status
      router('/ai-models');
    } catch (error) {
      console.error('Error generating model:', error);
      toast.error(error.message || 'Failed to generate model');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleModelClick = (modelId) => {
    router(`/ai-models/${modelId}`);
  };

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
                    <li><span className="text-gray-800 text-xs font-medium">AI Model Generator</span></li>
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
                      <span className="text-purple-700 font-medium">{creditsRequired} credit</span> required per model
                    </div>
                    <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                  </div>
                </div>
              </div>

              {/* Tabs Navigation */}
              <Tabs
                  defaultValue="generator"
                  onValueChange={setActiveTab}
                  className="w-full"
              >
                <TabsList className="grid w-full max-w-md grid-cols-2">
                  <TabsTrigger value="generator">Generate Model</TabsTrigger>
                  <TabsTrigger value="library">My Models</TabsTrigger>
                </TabsList>

                <TabsContent value="generator" className="mt-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column - Generator Form */}
                    <div className="lg:col-span-2 space-y-8">
                      <Card>
                        <CardContent className="p-6">
                          <h2 className="text-2xl font-semibold mb-4 flex items-center">
                            <Sparkles className="mr-2 text-blue-500" size={20} />
                            Generate AI Model
                          </h2>

                          <div className="space-y-6">
                            <div>
                              <label className="block text-sm font-medium mb-2">
                                Prompt
                              </label>
                              <Textarea
                                  value={prompt}
                                  onChange={(e) => setPrompt(e.target.value)}
                                  placeholder="Describe the model you want to generate (e.g., 'A professional young woman in a business suit standing confidently, high-quality, photorealistic, high-resolution, 8k')"
                                  className="min-h-32"
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium mb-2">
                                Negative Prompt (Optional)
                              </label>
                              <Textarea
                                  value={negativePrompt}
                                  onChange={(e) => setNegativePrompt(e.target.value)}
                                  placeholder="Describe what you don't want in the image (e.g., 'blurry, low quality, distorted features, unrealistic, cartoon')"
                                  className="min-h-20"
                              />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-sm font-medium mb-2">
                                  Aspect Ratio
                                </label>
                                <Select
                                    value={aspectRatio}
                                    onValueChange={setAspectRatio}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select aspect ratio" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="1:1">Square (1:1)</SelectItem>
                                    <SelectItem value="16:9">Landscape (16:9)</SelectItem>
                                    <SelectItem value="9:16">Portrait (9:16)</SelectItem>
                                    <SelectItem value="3:2">Standard (3:2)</SelectItem>
                                    <SelectItem value="4:5">Tall (4:5)</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div>
                                <label className="block text-sm font-medium mb-2">
                                  Style Preset (Optional)
                                </label>
                                <Select
                                    value={stylePreset}
                                    onValueChange={setStylePreset}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select style" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    <SelectItem value="photographic">Photographic</SelectItem>
                                    <SelectItem value="digital-art">Digital Art</SelectItem>
                                    <SelectItem value="cinematic">Cinematic</SelectItem>
                                    <SelectItem value="anime">Anime</SelectItem>
                                    <SelectItem value="enhance">Enhance</SelectItem>
                                    <SelectItem value="fantasy-art">Fantasy Art</SelectItem>
                                    <SelectItem value="3d-model">3D Model</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <Button
                                className="w-full"
                                size="lg"
                                onClick={handleGenerate}
                                disabled={isGenerating || !prompt.trim() || userCredits < creditsRequired}
                            >
                              <Wand2 className="mr-2" size={16} />
                              {isGenerating ? 'Generating...' : userCredits < creditsRequired ? 'Not Enough Credits' : 'Generate AI Model'}
                            </Button>

                            {userCredits < creditsRequired && (
                                <Alert className="mt-3 bg-amber-50 border-amber-200">
                                  <Info className="h-4 w-4 text-amber-600" />
                                  <AlertTitle className="text-amber-800">Insufficient Credits</AlertTitle>
                                  <AlertDescription className="text-amber-700">
                                    You need at least {creditsRequired} credit to generate a model. Please purchase more credits.
                                  </AlertDescription>
                                </Alert>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Right Column - Tips and Recent Models */}
                    <div className="space-y-8">
                      <PromptTips />

                      {/* Recent Models */}
                      {recentModels.length > 0 && (
                          <Card>
                            <CardContent className="p-6">
                              <h3 className="text-lg font-medium mb-4">Recent Models</h3>
                              <div className="grid grid-cols-2 gap-3">
                                {recentModels.map((model) => (
                                    <div
                                        key={model.id}
                                        className="cursor-pointer relative group"
                                        onClick={() => handleModelClick(model.id)}
                                    >
                                      {model.status === 'processing' ? (
                                          <div className="aspect-square bg-gray-100 rounded flex items-center justify-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                                          </div>
                                      ) : model.status === 'failed' ? (
                                          <div className="aspect-square bg-gray-100 rounded flex items-center justify-center text-red-500">
                                            <span className="text-xs">Failed</span>
                                          </div>
                                      ) : (
                                          <img
                                              src={model.thumbnail_url || model.image_url}
                                              alt={model.prompt}
                                              className="aspect-square object-cover rounded w-full"
                                          />
                                      )}
                                      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all rounded flex items-center justify-center">
                                        <div className="text-white opacity-0 group-hover:opacity-100 transition-all text-center p-2">
                                          <p className="text-xs truncate">{model.prompt}</p>
                                        </div>
                                      </div>
                                    </div>
                                ))}
                              </div>
                              <Button
                                  variant="ghost"
                                  className="w-full mt-4"
                                  onClick={() => router('/ai-models')}
                              >
                                View All Models
                              </Button>
                            </CardContent>
                          </Card>
                      )}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="library">
                  {activeTab === 'library' && (
                      <div className="mt-4">
                        {/* Redirect to the library page when this tab is active */}
                        {typeof window !== 'undefined' && router('/ai-models')}
                        <div className="flex justify-center items-center h-40">
                          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                        </div>
                      </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </main>
        </div>
      </CssVarsProvider>
  );
};

export default ModelGenerator;
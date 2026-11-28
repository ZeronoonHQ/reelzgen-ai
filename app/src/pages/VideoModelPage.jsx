import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { Button } from '@/components/ui/button';
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import {Box as MBox, Box, CssVarsProvider} from "@mui/joy";
import {
    Home,
    ChevronRight,
    ArrowLeft,
    Search,
    Clock,
    CheckCircle,
    AlertCircle,
    Sparkles,
    Zap,
    UserCircle,
    Grid
} from 'lucide-react';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import { API_URL } from '@/config';

const VideoModelPage = () => {
    const router = useNavigate();
    const [loading, setLoading] = useState(true);
    const [loadingTemplates, setLoadingTemplates] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [aiModels, setAIModels] = useState([]);
    const [modelTemplates, setModelTemplates] = useState([]);
    const [selectedModel, setSelectedModel] = useState(null);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [prompt, setPrompt] = useState('');
    const [negativePrompt, setNegativePrompt] = useState('');
    const [videoTaskId, setVideoTaskId] = useState(null);
    const [videoPreview, setVideoPreview] = useState(null);
    const [userId, setUserId] = useState('');
    const [error, setError] = useState(null);
    const [userCredits, setUserCredits] = useState(null);
    const [creditCheckError, setCreditCheckError] = useState(null);
    const [duration, setDuration] = useState("5");
    const [creditsRequired, setCreditsRequired] = useState(5);
    const [uploadingToS3, setUploadingToS3] = useState(false);
    const [activeCategory, setActiveCategory] = useState('all');
    const [useTemplate, setUseTemplate] = useState(false);

    // Categories for model templates
    const templateCategories = [
        { id: 'all', name: 'All Templates' },
        { id: 'business', name: 'Business' },
        { id: 'casual', name: 'Casual' },
        { id: 'technical', name: 'Technical' },
        { id: 'healthcare', name: 'Healthcare' }
    ];

    // Update credits required when duration changes
    useEffect(() => {
        setCreditsRequired(duration === "5" ? 5 : 10);
    }, [duration]);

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

    // Fetch user's AI models from Supabase
    useEffect(() => {
        if (userId) {
            fetchUserModels();
            fetchModelTemplates();
        }
    }, [userId]);

    // Fetch model templates when category changes
    useEffect(() => {
        if (userId) {
            fetchModelTemplates();
        }
    }, [activeCategory]);

    const fetchUserModels = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('ai_models')
                .select('*')
                .eq('user_id', userId)
                .eq('status', 'completed') // Only show completed models
                .order('created_at', { ascending: false });

            if (error) throw error;
            setAIModels(data || []);

            // Auto-select the first model if available and no model is selected yet
            if (data && data.length > 0 && !selectedModel && !selectedTemplate) {
                setSelectedModel(data[0]);
            }
        } catch (error) {
            console.error('Error fetching AI models:', error);
            toast.error('Failed to load your AI models');
        } finally {
            setLoading(false);
        }
    };

    const fetchModelTemplates = async () => {
        setLoadingTemplates(true);
        try {
            let query = supabase.from('model_templates').select('*');

            // Apply category filter if not 'all'
            if (activeCategory !== 'all') {
                query = query.eq('category', activeCategory);
            }

            const { data, error } = await query
                .order('recommended', { ascending: false })
                .order('created_at', { ascending: false });

            if (error) throw error;
            setModelTemplates(data || []);

            // If no models available but templates are available and nothing is selected
            if ((!aiModels || aiModels.length === 0) && data && data.length > 0 &&
                !selectedModel && !selectedTemplate) {
                setSelectedTemplate(data[0]);
                setUseTemplate(true);
            }
        } catch (error) {
            console.error('Error fetching model templates:', error);
            toast.error('Failed to load template models');
        } finally {
            setLoadingTemplates(false);
        }
    };

    const handleModelSelect = (model) => {
        setSelectedModel(model);
        setSelectedTemplate(null); // Clear template selection
        setUseTemplate(false);
        setVideoPreview(null); // Clear any existing preview
    };

    const handleTemplateSelect = (template) => {
        setSelectedTemplate(template);
        setSelectedModel(null); // Clear model selection
        setUseTemplate(true);
        setVideoPreview(null); // Clear any existing preview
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
                    videoType: 'avatar_video',
                    resolution: '768:1280',
                    duration: Number(duration),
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

    // Modified handleGenerateVideo function to support templates
    const handleGenerateVideo = async () => {
        // Get the active model based on which is selected (model or template)
        const activeModel = useTemplate ? selectedTemplate : selectedModel;

        if (!activeModel) {
            toast.error('Please select a model or template');
            return;
        }

        if (!prompt.trim()) {
            toast.error('Please provide a guidance prompt');
            return;
        }

        // Check if user has enough credits
        if (userCredits < creditsRequired) {
            toast.error(`Insufficient credits. You need ${creditsRequired} credits for this video.`);
            return;
        }

        // First check and deduct credits
        const creditCheckSuccess = await checkAndDeductCredits();
        if (!creditCheckSuccess) {
            return;
        }

        setGenerating(true);
        setVideoPreview(null);

        try {
            const bodyData = useTemplate
                ? {
                    templateId: activeModel.id,
                    prompt,
                    userId,
                    negativePrompt: negativePrompt.trim() ? negativePrompt : undefined,
                    duration: Number(duration)
                }
                : {
                    modelId: activeModel.id,
                    imageUrl: activeModel.image_url,
                    prompt,
                    userId,
                    negativePrompt: negativePrompt.trim() ? negativePrompt : undefined,
                    duration: Number(duration)
                };

            console.log('Starting video generation with parameters:', bodyData);

            // Start video generation
            const response = await fetch(`${API_URL}/generate-avatar-video`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(bodyData),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Failed to generate video');
            }

            const taskId = data.taskId;
            setVideoTaskId(taskId);
            console.log('Video generation started with taskId:', taskId);
            toast.success('Video generation started. This may take a few minutes.');

            // Poll for task completion
            let maxAttempts = 30; // Max 5 minutes (30 attempts * 10 seconds)
            let attempts = 0;

            const checkTaskInterval = setInterval(async () => {
                attempts++;
                console.log(`Checking task status (attempt ${attempts}/${maxAttempts})...`);

                if (attempts > maxAttempts) {
                    clearInterval(checkTaskInterval);
                    setGenerating(false);
                    toast.error('Video generation timed out. Please try again later.');
                    return;
                }

                try {
                    const taskResponse = await fetch(`${API_URL}/check-video-task/${taskId}/${userId}`);

                    if (!taskResponse.ok) {
                        console.error('Error checking task status:', taskResponse.status);
                        // Don't clear the interval yet, try again on next attempt
                        return;
                    }

                    const taskData = await taskResponse.json();
                    console.log('Task status:', taskData.status);

                    // Check for successful completion
                    if (taskData.status === 'COMPLETED' || taskData.status === 'SUCCEEDED') {
                        clearInterval(checkTaskInterval);
                        console.log('Video generation succeeded, processing result:', taskData);

                        // Get video URL from the response based on structure
                        let videoUrl;

                        if (taskData.output && taskData.output.videoUrl) {
                            videoUrl = taskData.output.videoUrl;
                        } else if (Array.isArray(taskData.output) && taskData.output.length > 0) {
                            videoUrl = taskData.output[0];
                        } else if (typeof taskData.output === 'string') {
                            videoUrl = taskData.output;
                        } else if (taskData.s3_video_url) {
                            videoUrl = taskData.s3_video_url;
                        }

                        if (!videoUrl) {
                            console.error('No video URL found in task result:', taskData);
                            throw new Error('Could not find video URL in response');
                        }

                        // Check if this is already an S3 URL
                        const isS3Url = videoUrl.includes('amazonaws.com') || videoUrl.includes('s3.') ||
                            (taskData.s3_video_url && taskData.s3_video_url === videoUrl);

                        if (isS3Url) {
                            console.log('Using existing S3 URL:', videoUrl);
                            setVideoPreview(videoUrl);
                            await saveVideoToDatabase(videoUrl, taskId);
                            setGenerating(false);
                            toast.success('Video generated successfully!');
                        } else {
                            // Need to upload to S3
                            toast.info('Video generated! Uploading to secure storage...');
                            setUploadingToS3(true);

                            try {
                                console.log('Uploading video to S3:', videoUrl);

                                // Call the backend upload endpoint
                                const uploadResponse = await fetch(`${API_URL}/upload-to-s3`, {
                                    method: 'POST',
                                    headers: {
                                        'Content-Type': 'application/json',
                                    },
                                    body: JSON.stringify({
                                        originalVideoUrl: videoUrl,
                                        userId: userId,
                                        taskId: taskId,
                                        modelId: useTemplate ? null : activeModel.id,
                                        templateId: useTemplate ? activeModel.id : null,
                                        metadata: {
                                            prompt: prompt,
                                            negativePrompt: negativePrompt,
                                            duration: duration,
                                            modelName: activeModel.name || 'unknown',
                                            isTemplate: useTemplate
                                        }
                                    }),
                                });

                                if (!uploadResponse.ok) {
                                    const errorData = await uploadResponse.json();
                                    throw new Error(errorData.message || 'S3 upload failed');
                                }

                                const uploadData = await uploadResponse.json();
                                console.log('S3 upload succeeded:', uploadData);

                                const s3VideoUrl = uploadData.s3Url;

                                // Save to database and update UI
                                await saveVideoToDatabase(s3VideoUrl, taskId);
                                setVideoPreview(s3VideoUrl);
                                toast.success('Video generated and stored successfully!');
                            } catch (uploadError) {
                                console.error('S3 upload failed:', uploadError);

                                // Fall back to the original URL if S3 upload fails
                                setVideoPreview(videoUrl);
                                await saveVideoToDatabase(videoUrl, taskId);
                                toast.warning('Video generated but could not be stored securely. Using temporary URL.');
                            } finally {
                                setUploadingToS3(false);
                                setGenerating(false);
                            }
                        }
                    } else if (taskData.status === 'FAILED' || taskData.status === 'CANCELED') {
                        clearInterval(checkTaskInterval);
                        setGenerating(false);
                        console.error('Video generation failed:', taskData);
                        toast.error('Video generation failed. Please try again.');
                    }
                    // For PENDING or IN_PROGRESS status, continue polling

                } catch (error) {
                    console.error('Error checking task status:', error);
                    // Don't clear interval, try again on next attempt
                }
            }, 10000); // Check every 10 seconds

        } catch (error) {
            console.error('Error generating video:', error);
            toast.error(error.message || 'Failed to generate video');
            setGenerating(false);
        }
    };

    // Enhanced saveVideoToDatabase function to support templates
    const saveVideoToDatabase = async (videoUrl, taskId) => {
        try {
            const activeModel = useTemplate ? selectedTemplate : selectedModel;

            console.log('Saving video to database:', {
                userId,
                videoUrl,
                taskId,
                modelId: useTemplate ? null : activeModel.id,
                templateId: useTemplate ? activeModel.id : null
            });

            // First, check if record already exists for this task ID
            const { data: existingRecords, error: queryError } = await supabase
                .from('creators')
                .select('id')
                .eq('user_id', userId)
                .eq('task_id', taskId)
                .maybeSingle();

            if (queryError) {
                console.error('Error checking for existing records:', queryError);
            }

            if (existingRecords) {
                console.log('Updating existing record:', existingRecords.id);

                // Update existing record
                const { data, error } = await supabase
                    .from('creators')
                    .update({
                        video_url: videoUrl,
                        thumbnail_url: activeModel.thumbnail_url || activeModel.image_url,
                        prompt: prompt,
                        negative_prompt: negativePrompt,
                        duration: Number(duration),
                        updated_at: new Date()
                    })
                    .eq('id', existingRecords.id);

                if (error) {
                    console.error('Error updating existing record:', error);
                    throw error;
                }

                console.log('Record updated successfully');
                return;
            }

            // Insert new record
            const { data, error } = await supabase
                .from('creators')
                .insert([
                    {
                        user_id: userId,
                        video_url: videoUrl,
                        thumbnail_url: activeModel.thumbnail_url || activeModel.image_url,
                        model_id: useTemplate ? null : activeModel.id,
                        template_id: useTemplate ? activeModel.id : null,
                        task_id: taskId,
                        prompt: prompt,
                        negative_prompt: negativePrompt,
                        duration: Number(duration),
                        created_at: new Date(),
                        settings: {
                            taskId: taskId,
                            model: 'gen3a_turbo',
                            isTemplate: useTemplate
                        }
                    }
                ])
                .select();

            if (error) {
                console.error('Error saving video to database:', error);
                throw error;
            }

            console.log('Video saved to database successfully:', data);
        } catch (error) {
            console.error('Error saving video reference:', error);
            toast.error('Failed to save video information. Please try again later.');
        }
    };

    const renderModelThumbnail = (model) => {
        const isSelected = selectedModel?.id === model.id;

        return (
            <div
                key={model.id}
                className={`relative rounded-lg overflow-hidden cursor-pointer transition-all h-32 w-24 ${
                    isSelected ? 'ring-4 ring-blue-500' : 'hover:ring-2 hover:ring-blue-300'
                }`}
                onClick={() => handleModelSelect(model)}
            >
                <img
                    src={model.thumbnail_url || model.image_url}
                    alt="AI Model"
                    className="w-full h-full object-cover"
                />
                {model.status === 'completed' && (
                    <div className="absolute top-1 right-1 bg-green-500 rounded-full p-1">
                        <CheckCircle size={12} className="text-white" />
                    </div>
                )}
                <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-60 p-1">
                    <p className="text-white text-xs truncate text-center">{model.name || 'Model'}</p>
                </div>
            </div>
        );
    };

    const renderTemplateThumbnail = (template) => {
        const isSelected = selectedTemplate?.id === template.id;

        return (
            <div
                key={template.id}
                className={`relative rounded-lg overflow-hidden cursor-pointer transition-all h-24 w-16 ${
                    isSelected ? 'ring-4 ring-blue-500' : 'hover:ring-2 hover:ring-blue-300'
                }`}
                onClick={() => handleTemplateSelect(template)}
            >
                <img
                    src={template.thumbnail_url || template.image_url}
                    alt={template.name}
                    className="w-full h-full object-cover"
                />
                {template.recommended && (
                    <div className="absolute top-1 right-1 bg-yellow-500 rounded-full p-1">
                        <Sparkles size={10} className="text-white" />
                    </div>
                )}
                <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-60 p-1">
                    <p className="text-white text-xs truncate text-center">{template.name?.split(' ')[0] || 'Template'}</p>
                </div>
            </div>
        );
    };

    const renderSkeletonLoader = () => {
        return (
            <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                {Array(10).fill().map((_, i) => (
                    <Skeleton key={i} className="h-24 w-16 rounded-lg" />
                ))}
            </div>
        );
    };

    const renderVideoPreview = () => {
        if (!videoPreview) return null;

        return (
            <div className="mt-6 bg-gray-50 rounded-lg p-4 border">
                <h3 className="text-lg font-medium mb-3">Your Video Is Ready! 🎉</h3>
                <div className="aspect-video rounded-lg overflow-hidden bg-black">
                    <video
                        src={videoPreview}
                        controls
                        className="w-full h-full"
                        poster={
                            useTemplate
                                ? (selectedTemplate?.thumbnail_url || selectedTemplate?.image_url)
                                : (selectedModel?.thumbnail_url || selectedModel?.image_url)
                        }
                    />
                </div>
                <div className="mt-4 flex justify-end">
                    <Button onClick={() => router('/creators-library')} variant="outline" className="mr-2">
                        Go to Creators Library
                    </Button>
                    <Button onClick={() => window.open(videoPreview, '_blank')}>
                        Download Video
                    </Button>
                </div>
            </div>
        );
    };

    return (
        <CssVarsProvider disableTransitionOnChange>
            <MBox sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>
                {/* Sidebar: Visible only on small and larger screens */}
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
                                        <li><span className="text-gray-800 text-xs font-medium">Create Video</span></li>
                                    </ol>
                                </nav>
                            </div>
                            <div>
                                <a href="/creators-library" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                    <ArrowLeft size={16} className="mr-1" />
                                    Back to creators library
                                </a>
                            </div>

                            {/* Page Header */}
                            <div>
                                <h1 className="text-2xl font-bold">Create Video</h1>
                                <p className="text-gray-500 mt-1">Turn your AI models into videos with simple prompts</p>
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

                            {loading && loadingTemplates ? (
                                <div className="mt-6">
                                    {renderSkeletonLoader()}
                                </div>
                            ) : (
                                <>
                                    {aiModels.length === 0 && modelTemplates.length === 0 ? (
                                        <Card className="p-8 text-center mt-6">
                                            <div className="mx-auto w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-4">
                                                <Search size={28} />
                                            </div>
                                            <h3 className="text-lg font-medium mb-2">No models available</h3>
                                            <p className="text-gray-500 mb-6">
                                                Something went wrong loading models and templates. Please try again later.
                                            </p>
                                            <Button onClick={() => router('/dashboard')}>
                                                Return to Dashboard
                                            </Button>
                                        </Card>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mt-6">
                                            {/* Left column: Character Preview */}
                                            <div className="md:col-span-5 lg:col-span-4">
                                                <div className="bg-white border rounded-xl p-4 shadow-sm">
                                                    <h2 className="text-xl font-medium mb-4">Your Character</h2>

                                                    {/* Character preview image */}
                                                    <div className="aspect-[3/4] rounded-lg overflow-hidden bg-gray-100 mb-4">
                                                        {selectedModel && (
                                                            <img
                                                                src={selectedModel.image_url}
                                                                alt="Selected AI Model"
                                                                className="w-full h-full object-cover"
                                                            />
                                                        )}
                                                        {selectedTemplate && (
                                                            <img
                                                                src={selectedTemplate.image_url}
                                                                alt="Selected Template Model"
                                                                className="w-full h-full object-cover"
                                                            />
                                                        )}
                                                    </div>

                                                    {/* Model/Template name display */}
                                                    <div className="text-center mb-6">
                                                        <h3 className="font-medium text-gray-800">
                                                            {selectedModel?.name || selectedTemplate?.name || "Select a model"}
                                                        </h3>
                                                        {selectedTemplate?.description && (
                                                            <p className="text-sm text-gray-500 mt-1">{selectedTemplate.description}</p>
                                                        )}
                                                    </div>

                                                    {/* User models section */}
                                                    {aiModels.length > 0 && (
                                                        <div className="mb-8">
                                                            <h3 className="font-medium mb-3">Your Models</h3>
                                                            {loading ? (
                                                                <div className="grid grid-cols-3 gap-3">
                                                                    {Array(3).fill().map((_, i) => (
                                                                        <Skeleton key={i}
                                                                                  className="h-32 w-24 rounded-lg"/>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                                                                    {aiModels.map((model) => renderModelThumbnail(model))}
                                                                </div>
                                                            )}
                                                            {aiModels.length === 0 && !loading && (
                                                                <div className="text-center p-3 bg-gray-50 rounded-lg">
                                                                    <p className="text-gray-500 text-sm">No models
                                                                        found</p>
                                                                    <Button
                                                                        onClick={() => router('/ai-models/generate')}
                                                                        variant="outline"
                                                                        className="mt-2 text-xs"
                                                                        size="sm"
                                                                    >
                                                                        Create your first model
                                                                    </Button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Right column: Video generation */}
                                            <div className="md:col-span-7 lg:col-span-8">
                                                <div className="bg-white border rounded-xl p-6 shadow-sm">
                                                    <div className="flex items-center mb-6">
                                                        <Sparkles size={20} className="text-blue-500 mr-2"/>
                                                        <h2 className="text-xl font-semibold">Create Your Video</h2>
                                                    </div>

                                                    <div className="space-y-5">
                                                    {/* Template models section */}
                                                        {modelTemplates.length > 0 && (
                                                            <div className="mb-6 border-b pb-6">
                                                                <div className="flex items-center justify-between mb-3">
                                                                    <h3 className="font-medium text-gray-800">Template Models</h3>

                                                                    {/* Category filters */}
                                                                    <div className="flex flex-wrap gap-2">
                                                                        {templateCategories.map(category => (
                                                                            <button
                                                                                key={category.id}
                                                                                onClick={() => setActiveCategory(category.id)}
                                                                                className={`px-2 py-1 rounded-full text-xs ${
                                                                                    activeCategory === category.id
                                                                                        ? 'bg-blue-100 text-blue-700 font-medium'
                                                                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                                                                }`}
                                                                            >
                                                                                {category.name}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>

                                                                <div
                                                                    className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-8 lg:grid-cols-10 gap-2 mb-4">
                                                                    {loadingTemplates ? renderSkeletonLoader() : (
                                                                        modelTemplates.map(template => renderTemplateThumbnail(template))
                                                                    )}
                                                                </div>
                                                                {modelTemplates.length === 0 && !loadingTemplates && (
                                                                    <div
                                                                        className="text-center p-4 bg-gray-50 rounded-lg">
                                                                        <p className="text-gray-500">No templates available in this category</p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        <div>
                                                            <label className="block text-base font-medium mb-2">
                                                                What should your character do?
                                                            </label>
                                                            <Textarea
                                                                className="w-full min-h-24 text-base"
                                                                placeholder="Example: Smile and look at the camera with a friendly expression"
                                                                value={prompt}
                                                                onChange={(e) => setPrompt(e.target.value)}
                                                                disabled={generating}
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="flex items-center text-base font-medium mb-2">
                                                                <span>What to avoid</span>
                                                                <span className="text-gray-500 text-sm ml-2">(Optional)</span>
                                                            </label>
                                                            <Textarea
                                                                className="w-full min-h-16 text-base"
                                                                placeholder="Example: Frowning, looking away from camera"
                                                                value={negativePrompt}
                                                                onChange={(e) => setNegativePrompt(e.target.value)}
                                                                disabled={generating}
                                                            />
                                                        </div>

                                                        {/* Video Duration Selection */}
                                                        <div>
                                                            <label className="block text-base font-medium mb-3">
                                                                Video Length
                                                            </label>
                                                            <RadioGroup
                                                                value={duration}
                                                                onValueChange={setDuration}
                                                                className="flex gap-4"
                                                                disabled={generating}
                                                            >
                                                                <div className="flex items-center space-x-2">
                                                                    <RadioGroupItem value="5" id="duration-5" />
                                                                    <Label htmlFor="duration-5" className="cursor-pointer flex flex-col">
                                                                        <span className="font-medium">5 seconds</span>
                                                                        <span className="text-xs text-gray-500">5 credits</span>
                                                                    </Label>
                                                                </div>
                                                                <div className="flex items-center space-x-2">
                                                                    <RadioGroupItem value="10" id="duration-10" />
                                                                    <Label htmlFor="duration-10" className="cursor-pointer flex flex-col">
                                                                        <span className="font-medium">10 seconds</span>
                                                                        <span className="text-xs text-gray-500">10 credits</span>
                                                                    </Label>
                                                                </div>
                                                            </RadioGroup>
                                                        </div>

                                                        <div className="pt-4">
                                                            <Button
                                                                onClick={handleGenerateVideo}
                                                                disabled={
                                                                    generating ||
                                                                    !(selectedModel || selectedTemplate) ||
                                                                    !prompt.trim() ||
                                                                    userCredits < creditsRequired
                                                                }
                                                                className="w-full text-lg py-6"
                                                                size="lg"
                                                            >
                                                                {generating ? (
                                                                    <>
                                                                        <div className="mr-2 h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                                                                        {uploadingToS3 ? 'Uploading Video...' : 'Creating Video...'}
                                                                    </>
                                                                ) : userCredits < creditsRequired ? (
                                                                    'Not Enough Credits'
                                                                ) : (
                                                                    `Create ${duration}-Second Video`
                                                                )}
                                                            </Button>

                                                            {generating && (
                                                                <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-100">
                                                                    <p className="text-blue-700 text-center">
                                                                        {uploadingToS3
                                                                            ? 'Video created! Uploading to secure storage...'
                                                                            : 'Making your video! This takes about 2-3 minutes...'}
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {renderVideoPreview()}
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </main>
                </div>
            </MBox>
        </CssVarsProvider>
    );
};

export default VideoModelPage;
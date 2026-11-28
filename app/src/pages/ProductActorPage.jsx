import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from '@/components/ui/skeleton';
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import axios from 'axios';
import Sidebar from "../components/Sidebar.js";
import { Box as MBox, CssVarsProvider } from "@mui/joy";
import {
    Home,
    ChevronRight,
    ArrowLeft,
    Download,
    CheckCircle,
    Sparkles,
    Zap,
    MessageSquare,
    ExternalLink,
    Image as ImageIcon,
    UserCircle,
    Grid,
    Clock
} from 'lucide-react';
import supabase from "../../utils/supabase.js";
import { API_URL, SUPABASE_PUBLIC_STORAGE_URL } from '@/config';

const ProductActorPage = () => {
    const [loading, setLoading] = useState(true);
    const [loadingTemplates, setLoadingTemplates] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [selectedModel, setSelectedModel] = useState(null);
    const [productImage, setProductImage] = useState(null);
    const [productDescription, setProductDescription] = useState('');
    const [finalVideo, setFinalVideo] = useState(null);
    const [activeTab, setActiveTab] = useState('info');
    const [aiModels, setAIModels] = useState([]);
    const [modelTemplates, setModelTemplates] = useState([]);
    const [userId, setUserId] = useState('');
    const [useTemplate, setUseTemplate] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [actorTalkContent, setActorTalkContent] = useState('');
    const [actorActionSuggestion, setActorActionSuggestion] = useState('');
    const [taskId, setTaskId] = useState(null);
    const [processingStep, setProcessingStep] = useState(0);
    const [apiError, setApiError] = useState(null);
    const [aiOptimizeScript, setAiOptimizeScript] = useState(true);
    const [videoDuration, setVideoDuration] = useState(10); // Default video duration in seconds
    const [userCredits, setUserCredits] = useState(null);
    const [user, setUser] = useState(null);

    // Categories for model templates
    const templateCategories = [
        { id: 'all', name: 'All Templates' },
        { id: 'business', name: 'Business' },
        { id: 'casual', name: 'Casual' },
        { id: 'technical', name: 'Technical' },
        { id: 'healthcare', name: 'Healthcare' }
    ];

    const [activeCategory, setActiveCategory] = useState('all');

    // Fetch current user on component mount
    useEffect(() => {
        const fetchUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    setUserId(user.id);
                    setUser(user);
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
                if (!userId) {
                    console.debug('Skipping credit fetch - no userId available');
                    return;
                }

                console.log('Fetching user credits', { userId });
                const { data: subscriptionData, error: subscriptionError } = await supabase
                    .from('subscriptions')
                    .select('credits')
                    .eq('user_id', userId)
                    .single();

                if (subscriptionError) {
                    console.error('Error fetching subscription data', subscriptionError);
                    return;
                }

                const credits = subscriptionData.credits || 0;
                console.log('User credits fetched successfully', { credits });
                setUserCredits(credits);
            } catch (error) {
                console.error('Error fetching credits', error);
            }
        };

        if (userId) {
            fetchUserCredits();
        }
    }, [userId]);

    // Fetch user's AI models and templates when userId is available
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

    // Poll for task status if there's an active task
    useEffect(() => {
        let intervalId;

        if (taskId && processing) {
            intervalId = setInterval(() => {
                checkTaskStatus(taskId);
            }, 5000); // Check every 5 seconds
        }

        return () => {
            if (intervalId) clearInterval(intervalId);
        };
    }, [taskId, processing]);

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

            // Auto-select the first model if available
            if (data && data.length > 0 && !selectedModel) {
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
        } catch (error) {
            console.error('Error fetching model templates:', error);
            toast.error('Failed to load template models');
        } finally {
            setLoadingTemplates(false);
        }
    };

    const checkTaskStatus = async (taskId) => {
        try {
            const { data, error } = await supabase
                .from('video_tasks')
                .select('*')
                .eq('user_id', userId)
                .eq('task_id', taskId)
                .order('created_at', { ascending: false });

            const response = await axios.get(`/api/tasks/${taskId}`);
            const taskData = response.data;

            if (taskData.status === 'COMPLETED') {
                setProcessing(false);
                setFinalVideo(taskData.video_url);
                toast({
                    title: "Success!",
                    description: "Your product actor video is ready!",
                    variant: "success"
                });
            } else if (taskData.status === 'FAILED') {
                setProcessing(false);
                setApiError("Video generation failed. Please try again.");
                toast({
                    title: "Generation Failed",
                    description: "Could not generate your video. Please try again.",
                    variant: "destructive"
                });
            } else if (taskData.status === 'PROCESSING') {
                // Update processing step for progress indication
                setProcessingStep(2); // Generating the final video
            }
        } catch (error) {
            console.error('Error checking task status:', error);
        }
    };

    const handleModelSelect = (model) => {
        setSelectedModel(model);
        setSelectedTemplate(null);
        setUseTemplate(false);
        toast({
            title: "Model Selected",
            description: `Selected ${model.name} as your product actor`,
            variant: "success"
        });
    };

    const handleTemplateSelect = (template) => {
        setSelectedTemplate(template);
        setSelectedModel(null);
        setUseTemplate(true);
        toast({
            title: "Template Selected",
            description: `Selected ${template.name} as your product actor`,
            variant: "success"
        });
    };

    const handleDownloadModel = () => {
        if (!selectedModel && !selectedTemplate) {
            toast({
                title: "No Model Selected",
                description: "Please select a model or template first",
                variant: "destructive"
            });
            return;
        }

        toast({
            title: "Model Downloaded",
            description: "Model prepared for editing! Now describe your product.",
            variant: "success"
        });
        setActiveTab('create');
    };

    const handleProductImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 10 * 1024 * 1024) { // 10MB limit
                toast({
                    title: "File Too Large",
                    description: "Please upload an image smaller than 10MB",
                    variant: "destructive"
                });
                return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                setProductImage(e.target.result);
            };
            reader.readAsDataURL(file);
            toast({
                title: "Image Uploaded",
                description: "Product image uploaded successfully!",
                variant: "success"
            });
        }
    };

    const generateChatGPTLink = async () => {
        if (!productDescription.trim()) {
            toast({
                title: "Missing Description",
                description: "Please describe your product first",
                variant: "destructive"
            });
            return '#';
        }

        const activeModel = useTemplate ? selectedTemplate : selectedModel;
        if (!activeModel) {
            toast({
                title: "No Model Selected",
                description: "Please select a model or template",
                variant: "destructive"
            });
            return '#';
        }

        toast({
            title: "Creating Prompt",
            description: "Crafting personalized prompt...",
            variant: "info"
        });

        try {
            // Make API call to backend to generate optimized prompt
            const response = await axios.post(`${API_URL}/product/generate-prompt`, {
                userId,
                modelId: useTemplate ? null : selectedModel?.id,
                templateId: useTemplate ? selectedTemplate?.id : null,
                productDescription,
                actorActionSuggestion: actorActionSuggestion || null,
                videoDuration
            });

            const generatedPrompt = response.data.prompt;
            const finalPrompt = encodeURIComponent(generatedPrompt);

            toast({
                title: "Prompt Created",
                description: "Personalized prompt created! Opening ChatGPT...",
                variant: "success"
            });

            return `https://chat.openai.com/?model=gpt-4&q=${finalPrompt}`;
        } catch (error) {
            console.error('Error generating optimized prompt:', error);
            toast({
                title: "Prompt Error",
                description: "Could not generate custom prompt, using fallback",
                variant: "destructive"
            });

            // Fallback to a simpler prompt if API fails
            let fallbackPrompt;

            if (actorActionSuggestion) {
                fallbackPrompt = encodeURIComponent(
                    `Modify this image to show the model holding and showcasing this product: ${productDescription}. 
                    Make the product the focal point while ensuring it fits proportionately in the model's hand. 
                    The model should ${actorActionSuggestion} while maintaining a natural pose and expression.
                    Ensure the lighting highlights the product naturally. The final video will be ${videoDuration} seconds long.`
                );
            } else {
                fallbackPrompt = encodeURIComponent(
                    `Modify this image to show the model holding and showcasing this product: ${productDescription}. 
                    Make the product the focal point while ensuring it fits proportionately in the model's hand.
                    Ensure natural positioning, appealing lighting, and maintain the model's original expression.
                    The final video will be ${videoDuration} seconds long.`
                );
            }

            return `https://chat.openai.com/?model=gpt-4&q=${fallbackPrompt}`;
        }
    };

    const startFinalProcessing = async () => {
        if (!productImage) {
            toast({
                title: "Missing Image",
                description: "Please upload the edited image from ChatGPT first",
                variant: "destructive"
            });
            return;
        }

        if (!actorTalkContent.trim()) {
            toast({
                title: "Missing Script",
                description: "Please add what the actor should say about the product",
                variant: "destructive"
            });
            return;
        }

        const activeModel = useTemplate ? selectedTemplate : selectedModel;

        if (!activeModel) {
            toast({
                title: "No Model Selected",
                description: "Please select a model or template",
                variant: "destructive"
            });
            return;
        }

        // Check if user has enough credits
        if (userCredits < 15) {
            toast({
                title: "Insufficient Credits",
                description: "You need at least 15 credits to create a product actor video",
                variant: "destructive"
            });
            return;
        }

        setProcessing(true);
        setProcessingStep(1);
        setApiError(null);

        toast({
            title: "Processing Started",
            description: "Starting image processing...",
            variant: "info"
        });

        try {
            // Upload the image first
            const imageUploadResponse = await uploadImage(productImage);
            const imageUrl = imageUploadResponse.url;

            // Call the backend to start processing
            const response = await axios.post(`${API_URL}/product/generate-product-actor`, {
                userId,
                modelId: useTemplate ? null : selectedModel?.id,
                templateId: useTemplate ? selectedTemplate?.id : null,
                imageUrl,
                productDescription,
                actorTalkContent,
                actorActionSuggestion: actorActionSuggestion || null,
                aiOptimizeScript,
                videoDuration
            });

            // Update user credits - deduct 15 credits
            const { error: creditsError } = await supabase
                .from('subscriptions')
                .update({ credits: userCredits - 15 })
                .eq('user_id', userId);

            if (creditsError) {
                console.error('Error updating credits', creditsError);
                toast.error('Failed to update credits, but video creation was started');
            } else {
                // Update local state
                setUserCredits(userCredits - 15);
            }

            setTaskId(response.data.taskId);
            toast({
                title: "Generation Started",
                description: "Your video is now being processed. This may take a few minutes.",
                variant: "info"
            });
        } catch (error) {
            console.error('Error processing product actor:', error);
            setProcessing(false);
            setApiError(error.response?.data?.error || "Failed to process. Please try again.");
            toast({
                title: "Processing Failed",
                description: error.response?.data?.error || "Failed to start processing. Please try again.",
                variant: "destructive"
            });
        }
    };

    // Helper function to upload image
    const uploadImage = async (imageDataUrl) => {
        // Convert base64 to file object
        const response = await fetch(imageDataUrl);
        const blob = await response.blob();
        const file = new File([blob], "product-image.jpg", { type: "image/jpeg" });

        const formData = new FormData();
        formData.append("file", file);

        const uploadResponse = await axios.post(`${API_URL}/upload`, formData, {
            headers: {
                "Content-Type": "multipart/form-data"
            }
        });

        return uploadResponse.data;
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
                    src={model.image_url}
                    alt={model.name || "AI Model"}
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
                className={`relative rounded-lg overflow-hidden cursor-pointer transition-all h-32 w-24 ${
                    isSelected ? 'ring-4 ring-blue-500' : 'hover:ring-2 hover:ring-blue-300'
                }`}
                onClick={() => handleTemplateSelect(template)}
            >
                <img
                    src={template.thumbnail_url || template.image_url}
                    alt={template.name || "Template"}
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

    const renderProcessingStatus = () => {
        const steps = [
            "Preparing model...",
            "Generating talking video...",
            "Adding voice to video...",
            "Finalizing your product showcase..."
        ];

        return (
            <div className="mt-4">
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div
                        className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
                        style={{ width: `${(processingStep / 3) * 100}%` }}
                    ></div>
                </div>
                <p className="text-sm text-gray-600 mt-2">{steps[processingStep]}</p>
            </div>
        );
    };

    const renderSkeletonLoader = () => {
        return (
            <div className="grid grid-cols-3 gap-2">
                {Array(6).fill().map((_, i) => (
                    <Skeleton key={i} className="h-32 w-24 rounded-lg" />
                ))}
            </div>
        );
    };

    // Helper function to optimize script - shows remaining characters based on duration
    const getScriptMaxLength = () => {
        // Rule of thumb: ~130-150 characters for 10 seconds of speech
        const charsPerSecond = 15; // Average speech rate
        return Math.round(videoDuration * charsPerSecond);
    };

    const getRemainingChars = () => {
        const maxChars = getScriptMaxLength();
        return maxChars - actorTalkContent.length;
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
                    <div className="flex-1 flex flex-col w-full h-full overflow-y-auto">
                        <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
                            {/* Breadcrumb navigation */}
                            <div className="flex items-center">
                                <nav className="pl-0" aria-label="breadcrumbs">
                                    <ol className="flex items-center text-sm">
                                        <li>
                                            <a href="/" aria-label="Home" className="text-gray-500 hover:text-gray-700">
                                                <Home size={16} />
                                            </a>
                                        </li>
                                        <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                        <li>
                                            <a href="/studio" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                                                AI Studio
                                            </a>
                                        </li>
                                        <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                        <li><span className="text-gray-800 text-xs font-medium">Product Actor</span></li>
                                    </ol>
                                </nav>
                            </div>
                            <div>
                                <a href="/library" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                    <ArrowLeft size={16} className="mr-1" />
                                    Back to creators library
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
                                            <span className="text-purple-700 font-medium">15 credits</span> needed for product actor video
                                        </div>
                                        <a href="/billing" className="text-sm text-purple-600 hover:text-purple-800 underline">Get more credits</a>
                                    </div>
                                </div>
                            </div>

                            {/* Page Header */}
                            <div>
                                <h1 className="text-2xl font-bold">Product Actor</h1>
                                <p className="text-gray-500 mt-1">Create videos of your AI model holding and showcasing your product</p>
                            </div>

                            {/* Features section */}
                            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                <div className="flex items-center">
                                    <Sparkles size={18} className="text-blue-500 mr-2" />
                                    <h3 className="font-medium text-gray-800">Create stunning product showcase videos in 3 simple steps</h3>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                                        <div className="flex items-center mb-2">
                                            <div className="bg-blue-500 text-white w-6 h-6 rounded-full flex items-center justify-center mr-2 text-sm font-bold">1</div>
                                            <h4 className="font-medium">Select & Download Model</h4>
                                        </div>
                                        <p className="text-sm text-gray-600">Choose an AI model from your library to showcase your product</p>
                                    </div>

                                    <div className="bg-purple-50 p-4 rounded-lg border border-purple-100">
                                        <div className="flex items-center mb-2">
                                            <div className="bg-purple-500 text-white w-6 h-6 rounded-full flex items-center justify-center mr-2 text-sm font-bold">2</div>
                                            <h4 className="font-medium">Edit with ChatGPT</h4>
                                        </div>
                                        <p className="text-sm text-gray-600">Use our one-click ChatGPT link to add your product to the model's hands</p>
                                    </div>

                                    <div className="bg-green-50 p-4 rounded-lg border border-green-100">
                                        <div className="flex items-center mb-2">
                                            <div className="bg-green-500 text-white w-6 h-6 rounded-full flex items-center justify-center mr-2 text-sm font-bold">3</div>
                                            <h4 className="font-medium">Generate Talking Video</h4>
                                        </div>
                                        <p className="text-sm text-gray-600">Upload the edited image and we'll turn it into a talking product showcase</p>
                                    </div>
                                </div>
                            </div>

                            {/* Main content */}
                            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                                <TabsList className="grid w-full grid-cols-2 mb-6">
                                    <TabsTrigger value="info" className="text-base py-3">
                                        Overview & Examples
                                    </TabsTrigger>
                                    <TabsTrigger value="create" className="text-base py-3">
                                        Create Product Actor
                                    </TabsTrigger>
                                </TabsList>

                                <TabsContent value="info" className="mt-0">
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                        <div className="bg-white border rounded-xl p-6 shadow-sm">
                                            <div className="flex items-center mb-4">
                                                <Sparkles size={20} className="text-blue-500 mr-2"/>
                                                <h2 className="text-xl font-semibold">How It Works</h2>
                                            </div>

                                            <div className="space-y-6">
                                                <div>
                                                    <h3 className="font-medium mb-2 text-lg">Why use Product Actor?</h3>
                                                    <p className="text-gray-600">Product Actor creates professional product demonstration videos featuring your selected AI character. Perfect for:</p>
                                                    <ul className="list-disc pl-5 mt-2 space-y-1 text-gray-600">
                                                        <li>Product launches and promotions</li>
                                                        <li>E-commerce product pages</li>
                                                        <li>Social media advertising</li>
                                                        <li>Sales presentations</li>
                                                    </ul>
                                                </div>

                                                <div className="pt-4 border-t border-gray-100">
                                                    <h3 className="font-medium mb-2 text-lg">The Process</h3>
                                                    <ol className="space-y-4">
                                                        <li className="flex">
                                                            <span className="bg-blue-100 text-blue-800 w-6 h-6 rounded-full flex items-center justify-center mr-3 flex-shrink-0">1</span>
                                                            <div>
                                                                <p className="font-medium">Select your favorite AI model</p>
                                                                <p className="text-sm text-gray-600">Choose from your library or use one of our templates</p>
                                                            </div>
                                                        </li>
                                                        <li className="flex">
                                                            <span className="bg-blue-100 text-blue-800 w-6 h-6 rounded-full flex items-center justify-center mr-3 flex-shrink-0">2</span>
                                                            <div>
                                                                <p className="font-medium">Describe your product</p>
                                                                <p className="text-sm text-gray-600">Provide details about your product and what the actor should say</p>
                                                            </div>
                                                        </li>
                                                        <li className="flex">
                                                            <span className="bg-blue-100 text-blue-800 w-6 h-6 rounded-full flex items-center justify-center mr-3 flex-shrink-0">3</span>
                                                            <div>
                                                                <p className="font-medium">Generate with ChatGPT</p>
                                                                <p className="text-sm text-gray-600">Use our pre-built ChatGPT prompt to place the product in your model's hands</p>
                                                            </div>
                                                        </li>
                                                        <li className="flex">
                                                            <span className="bg-blue-100 text-blue-800 w-6 h-6 rounded-full flex items-center justify-center mr-3 flex-shrink-0">4</span>
                                                            <div>
                                                                <p className="font-medium">Upload the result</p>
                                                                <p className="text-sm text-gray-600">We'll process it and create a talking video showcasing your product</p>
                                                            </div>
                                                        </li>
                                                    </ol>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-white border rounded-xl p-6 shadow-sm">
                                            <div className="flex items-center mb-4">
                                                <CheckCircle size={20} className="text-green-500 mr-2"/>
                                                <h2 className="text-xl font-semibold">Example Results</h2>
                                            </div>

                                            <div className="space-y-6">
                                                <div className="w-64 sm:w-80 bg-gray-100 rounded-lg overflow-hidden">
                                                    <video
                                                        src={`${SUPABASE_PUBLIC_STORAGE_URL}/mybucket//cd19-21de-4f6a-9503-179503e465d5%20(online-video-cutter.com).mp4`}
                                                        poster={`${SUPABASE_PUBLIC_STORAGE_URL}/mybucket//Screenshot%202025-04-13%20at%2008.02.13.png`}
                                                        controls
                                                        className="w-full h-full object-cover"
                                                    />
                                                    <div className="flex items-center justify-start p-2 text-xs text-gray-600">
                                                        <Clock size={12} className="mr-1" />
                                                        <span>10 seconds</span>
                                                    </div>
                                                </div>

                                                <div>
                                                    <h3 className="font-medium mb-2">Professional Product Showcase</h3>
                                                    <p className="text-gray-600">This example shows a business professional presenting a new smartphone product with natural movements and professional speech.</p>
                                                </div>

                                                <div className="pt-4 border-t border-gray-100">
                                                    <h3 className="font-medium mb-3">Before & After</h3>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div>
                                                            <p className="text-sm text-gray-500 mb-1">Original Model</p>
                                                            <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                                                                <img src="https://images.unsplash.com/photo-1710693547884-41a6113d67d2?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fHNraW5jYXJlJTIwcHJvZHVjdCUyMHdpdGglMjB0cmFuc3BhcmVudCUyMGJhY2tncm91bmR8ZW58MHx8MHx8fDA%3D" alt="Original model" className="w-full h-full object-cover" />
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <p className="text-sm text-gray-500 mb-1">With Product</p>
                                                            <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                                                                <img src={`${SUPABASE_PUBLIC_STORAGE_URL}/mybucket//Screenshot%202025-04-13%20at%2008.02.13.png`} alt="Model with product" className="w-full h-full object-cover" />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </TabsContent>

                                <TabsContent value="create" className="mt-0">
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                                        {/* Left column: Model Selection */}
                                        <div className="md:col-span-5 lg:col-span-4">
                                            <div className="bg-white border rounded-xl p-4 shadow-sm">
                                                <h2 className="text-xl font-medium mb-4">Select Your Model</h2>

                                                {/* Model/Template switcher tabs */}
                                                <div className="mb-4">
                                                    <Tabs
                                                        value={useTemplate ? "templates" : "models"}
                                                        onValueChange={(value) => setUseTemplate(value === "templates")}
                                                        className="w-full"
                                                    >
                                                        <TabsList className="grid w-full grid-cols-2">
                                                            <TabsTrigger value="models" className="text-sm">
                                                                <UserCircle size={16} className="mr-2" />
                                                                Your Models
                                                            </TabsTrigger>
                                                            <TabsTrigger value="templates" className="text-sm">
                                                                <Grid size={16} className="mr-2" />
                                                                Templates
                                                            </TabsTrigger>
                                                        </TabsList>

                                                        <TabsContent value="models" className="mt-4">
                                                            {/* Selected model preview */}
                                                            <div className="aspect-square rounded-lg overflow-hidden bg-gray-100 mb-4">
                                                                {selectedModel ? (
                                                                    <img
                                                                        src={selectedModel.image_url}
                                                                        alt="Selected AI Model"
                                                                        className="w-full h-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                                                                        <p>Select a model</p>
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Model name display */}
                                                            <div className="text-center mb-6">
                                                                <h3 className="font-medium text-gray-800">
                                                                    {selectedModel?.name || "No model selected"}
                                                                </h3>
                                                            </div>

                                                            {/* User models section */}
                                                            {loading ? (
                                                                renderSkeletonLoader()
                                                            ) : (
                                                                <div className="grid grid-cols-3 gap-3">
                                                                    {aiModels.map((model) => renderModelThumbnail(model))}
                                                                </div>
                                                            )}

                                                            {aiModels.length === 0 && !loading && (
                                                                <div className="text-center p-3 bg-gray-50 rounded-lg">
                                                                    <p className="text-gray-500 text-sm">No models found</p>
                                                                    <Button
                                                                        variant="outline"
                                                                        className="mt-2 text-xs"
                                                                        size="sm"
                                                                        asChild
                                                                    >
                                                                        <a href="/studio/create">Create your first model</a>
                                                                    </Button>
                                                                </div>
                                                            )}
                                                        </TabsContent>

                                                        <TabsContent value="templates" className="mt-4">
                                                            {/* Selected template preview */}
                                                            <div className="aspect-square rounded-lg overflow-hidden bg-gray-100 mb-4">
                                                                {selectedTemplate ? (
                                                                    <img
                                                                        src={selectedTemplate.image_url}
                                                                        alt="Selected Template"
                                                                        className="w-full h-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                                                                        <p>Select a template</p>
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Template name display */}
                                                            <div className="text-center mb-4">
                                                                <h3 className="font-medium text-gray-800">
                                                                    {selectedTemplate?.name || "No template selected"}
                                                                </h3>
                                                                {selectedTemplate?.description && (
                                                                    <p className="text-xs text-gray-500 mt-1">{selectedTemplate.description}</p>
                                                                )}
                                                            </div>

                                                            {/* Category filters */}
                                                            <div className="flex flex-wrap gap-1 mb-3">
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

                                                            {/* Template models section */}
                                                            {loadingTemplates ? (
                                                                renderSkeletonLoader()
                                                            ) : (
                                                                <div className="grid grid-cols-3 gap-3">
                                                                    {modelTemplates.map((template) => renderTemplateThumbnail(template))}
                                                                </div>
                                                            )}

                                                            {modelTemplates.length === 0 && !loadingTemplates && (
                                                                <div className="text-center p-3 bg-gray-50 rounded-lg">
                                                                    <p className="text-gray-500 text-sm">No templates available in this category</p>
                                                                </div>
                                                            )}
                                                        </TabsContent>
                                                    </Tabs>
                                                </div>

                                                <Button
                                                    onClick={handleDownloadModel}
                                                    disabled={!(selectedModel || selectedTemplate)}
                                                    className="w-full mt-4"
                                                    variant="outline"
                                                >
                                                    <Download size={16} className="mr-2" />
                                                    Download Model for Editing
                                                </Button>
                                            </div>
                                        </div>

                                        {/* Right column: Product Information and Generation */}
                                        <div className="md:col-span-7 lg:col-span-8">
                                            <div className="bg-white border rounded-xl p-6 shadow-sm">
                                                <div className="flex items-center mb-6">
                                                    <Sparkles size={20} className="text-blue-500 mr-2"/>
                                                    <h2 className="text-xl font-semibold">Create Product Actor</h2>
                                                </div>

                                                {apiError && (
                                                    <div className="p-4 mb-6 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                                                        <p>{apiError}</p>
                                                    </div>
                                                )}

                                                <div className="space-y-6">
                                                    {/* Step 1: Describe Product */}
                                                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                                                        <div className="flex items-center mb-3">
                                                            <div className="bg-blue-500 text-white w-6 h-6 rounded-full flex items-center justify-center mr-2 text-sm font-bold">1</div>
                                                            <h3 className="font-medium">Describe Your Product</h3>
                                                        </div>

                                                        <Textarea
                                                            className="w-full min-h-24 text-base bg-white"
                                                            placeholder="Example: A sleek white smartphone with a 6.5-inch display and minimalist design. The phone has a clean interface visible on the screen."
                                                            value={productDescription}
                                                            onChange={(e) => setProductDescription(e.target.value)}
                                                        />
                                                    </div>

                                                    {/* Required: Actor Talk Content */}
                                                    <div className="p-4 bg-purple-50 rounded-lg border border-purple-100">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <div className="flex items-center">
                                                                <div className="bg-purple-500 text-white w-6 h-6 rounded-full flex items-center justify-center mr-2 text-sm font-bold">2</div>
                                                                <h3 className="font-medium">What should the actor say?</h3>
                                                            </div>
                                                            <div className="flex items-center space-x-2">
                                                                <span className="text-xs text-gray-500 flex items-center">
                                                                    <Clock size={12} className="mr-1" />
                                                                    10s video
                                                                </span>
                                                                <div className="flex items-center">
                                                                    <span className="text-xs text-gray-500 mr-2">AI Optimize</span>
                                                                    <Switch
                                                                        checked={aiOptimizeScript}
                                                                        onCheckedChange={setAiOptimizeScript}
                                                                        aria-label="Toggle AI optimization"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <Textarea
                                                            className="w-full min-h-20 text-base bg-white"
                                                            placeholder="Example: Hi everyone! I'm excited to show you this amazing new product. It's compact, powerful, and has all the features you need."
                                                            value={actorTalkContent}
                                                            onChange={(e) => setActorTalkContent(e.target.value)}
                                                        />
                                                        <div className="flex justify-between mt-1">
                                                            <p className="text-xs text-purple-700">This text will be converted to speech in your final video</p>
                                                            {aiOptimizeScript && (
                                                                <p className={`text-xs ${getRemainingChars() < 0 ? 'text-red-500 font-medium' : 'text-gray-500'}`}>
                                                                    {getRemainingChars() < 0
                                                                        ? `${Math.abs(getRemainingChars())} characters over limit`
                                                                        : `${getRemainingChars()} characters remaining`}
                                                                </p>
                                                            )}
                                                        </div>
                                                        {aiOptimizeScript && (
                                                            <div className="mt-2 px-3 py-2 bg-purple-100 rounded-md">
                                                                <p className="text-xs text-purple-800">
                                                                    <span className="font-medium">AI Optimize:</span> Your script will be automatically optimized for a best resultsrunway.
                                                                    {getRemainingChars() < 0 && " Your text is currently too long and may be shortened."}
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Optional: Actor Action Suggestion */}
                                                    <div className="p-4 bg-indigo-50 rounded-lg border border-indigo-100">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <div className="flex items-center">
                                                                <div className="bg-indigo-500 text-white w-6 h-6 rounded-full flex items-center justify-center mr-2 text-sm font-bold">+</div>
                                                                <h3 className="font-medium">Actor action suggestions (Optional)</h3>
                                                            </div>
                                                        </div>

                                                        <Textarea
                                                            className="w-full min-h-20 text-base bg-white"
                                                            placeholder="Example: The person should smile, hold up the product, point to key features, and look excited about sharing it."
                                                            value={actorActionSuggestion}
                                                            onChange={(e) => setActorActionSuggestion(e.target.value)}
                                                        />
                                                        <p className="text-xs text-indigo-700 mt-1">Suggestions for how the actor should move or gesture</p>
                                                    </div>

                                                    {/* Step 3: ChatGPT Integration */}
                                                    <div className="p-4 bg-purple-50 rounded-lg border border-purple-100">
                                                        <div className="flex items-center mb-3">
                                                            <div className="bg-purple-500 text-white w-6 h-6 rounded-full flex items-center justify-center mr-2 text-sm font-bold">3</div>
                                                            <h3 className="font-medium">Edit with ChatGPT</h3>
                                                        </div>

                                                        <p className="text-sm text-gray-600 mb-4">
                                                            Click the button below to open ChatGPT with our pre-configured prompt. Upload both your model image and product image, then download the result.
                                                        </p>

                                                        <Button
                                                            onClick={async () => {
                                                                if (!productDescription || !(selectedModel || selectedTemplate)) return;

                                                                // Show loading state
                                                                toast({
                                                                    title: "Preparing ChatGPT",
                                                                    description: "Generating personalized prompt...",
                                                                    variant: "info"
                                                                });

                                                                try {
                                                                    const link = await generateChatGPTLink();
                                                                    window.open(link, '_blank');
                                                                } catch (error) {
                                                                    toast({
                                                                        title: "Error",
                                                                        description: "Failed to generate ChatGPT link",
                                                                        variant: "destructive"
                                                                    });
                                                                    console.error(error);
                                                                }
                                                            }}
                                                            disabled={!productDescription || !(selectedModel || selectedTemplate)}
                                                            className="w-full"
                                                            variant="outline"
                                                        >
                                                            <MessageSquare size={16} className="mr-2" />
                                                            Open in ChatGPT <ExternalLink size={14} className="ml-1" />
                                                        </Button>
                                                    </div>

                                                    {/* Step 4: Upload Result & Generate Video */}
                                                    <div className="p-4 bg-green-50 rounded-lg border border-green-100">
                                                        <div className="flex items-center mb-3">
                                                            <div className="bg-green-500 text-white w-6 h-6 rounded-full flex items-center justify-center mr-2 text-sm font-bold">4</div>
                                                            <h3 className="font-medium">Upload & Generate Video</h3>
                                                        </div>

                                                        <div className="mb-4">
                                                            <Label className="block text-sm font-medium mb-2" htmlFor="product-image">
                                                                Upload the edited image from ChatGPT
                                                            </Label>

                                                            {productImage ? (
                                                                <div className="relative mb-2">
                                                                    <img src={productImage} alt="Product with model" className="max-h-60 max-w-full rounded-lg border border-gray-200" />
                                                                    <Button
                                                                        variant="outline"
                                                                        size="sm"
                                                                        className="absolute top-2 right-2 bg-white bg-opacity-90"
                                                                        onClick={() => setProductImage(null)}
                                                                    >
                                                                        Replace
                                                                    </Button>
                                                                </div>
                                                            ) : (
                                                                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:bg-gray-50 transition-colors"
                                                                     onClick={() => document.getElementById('product-image').click()}>
                                                                    <ImageIcon size={32} className="mx-auto text-gray-400 mb-2" />
                                                                    <p className="text-sm text-gray-500">Click to upload or drag and drop</p>
                                                                    <p className="text-xs text-gray-400 mt-1">PNG, JPG, WEBP up to 10MB</p>
                                                                </div>
                                                            )}

                                                            <input
                                                                type="file"
                                                                id="product-image"
                                                                className="hidden"
                                                                accept="image/*"
                                                                onChange={handleProductImageUpload}
                                                            />
                                                        </div>

                                                        <Button
                                                            onClick={startFinalProcessing}
                                                            disabled={!productImage || !actorTalkContent || processing || (aiOptimizeScript && getRemainingChars() < -20) || userCredits < 15}
                                                            className="w-full"
                                                        >
                                                            {processing ? (
                                                                <>
                                                                    <div className="mr-2 h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                                                                    Processing...
                                                                </>
                                                            ) : userCredits < 15 ? (
                                                                <>
                                                                    Insufficient Credits
                                                                </>
                                                            ) : (
                                                                <>
                                                                    Generate Talking Video (15 Credits) <Zap size={16} className="ml-2" />
                                                                </>
                                                            )}
                                                        </Button>

                                                        {processing && renderProcessingStatus()}

                                                        {userCredits !== null && userCredits < 15 && !processing && (
                                                            <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                                                                <div className="flex items-start">
                                                                    <Zap size={16} className="text-yellow-500 mt-0.5 mr-2 flex-shrink-0" />
                                                                    <div>
                                                                        <p className="text-sm text-yellow-800 font-medium">Insufficient credits</p>
                                                                        <p className="text-xs text-yellow-700 mt-1">
                                                                            You need 15 credits to generate a product actor video.
                                                                            <a href="/billing" className="underline ml-1 font-medium hover:text-yellow-900">
                                                                                Get more credits
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Result Preview */}
                                                    {finalVideo && (
                                                        <div className="p-5 bg-gray-50 rounded-lg border mt-6">
                                                            <h3 className="text-lg font-medium mb-3">Your Product Video Is Ready! 🎉</h3>
                                                            <div className="aspect-video rounded-lg overflow-hidden bg-black mb-4">
                                                                <video
                                                                    src={finalVideo}
                                                                    controls
                                                                    poster={productImage}
                                                                    className="w-full h-full"
                                                                />
                                                            </div>
                                                            <div className="flex justify-between items-center mb-3">
                                                                <div className="flex items-center text-sm text-gray-600">
                                                                    <Clock size={14} className="mr-1" />
                                                                    <span>10 seconds</span>
                                                                </div>
                                                                <div className="flex justify-end space-x-2">
                                                                    <Button variant="outline" asChild>
                                                                        <a href="/library">Go to Library</a>
                                                                    </Button>
                                                                    <Button
                                                                        onClick={() => {
                                                                            // Create an anchor element and set the href attribute to the video URL
                                                                            const a = document.createElement('a');
                                                                            a.href = finalVideo;
                                                                            a.download = `product-actor-${Date.now()}.mp4`;
                                                                            document.body.appendChild(a);
                                                                            a.click();
                                                                            document.body.removeChild(a);
                                                                        }}
                                                                    >
                                                                        Download Video
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </TabsContent>
                            </Tabs>
                        </div>
                    </div>
                </div>
            </MBox>
        </CssVarsProvider>
    );
};

export default ProductActorPage;
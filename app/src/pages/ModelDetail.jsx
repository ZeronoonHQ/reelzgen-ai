import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { Box, CssVarsProvider } from "@mui/joy";
import {
  Home,
  ChevronRight,
  ArrowLeft,
  Download,
  Trash2,
  Copy,
  MoreVertical,
  Film,
  Image as ImageIcon,
  Clock,
  Calendar,
  Link as LinkIcon,
  Check,
  AlertCircle
} from 'lucide-react';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from '@/components/ui/skeleton';

const ModelDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams(); // Use useParams hook instead of router.query
  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('preview');
  const [refreshTimer, setRefreshTimer] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    if (id) {
      fetchModelDetails();
    }
  }, [id]);

  useEffect(() => {
    // Set up a refresh timer if the model is still processing
    if (model && model.status === 'processing') {
      const timer = setInterval(() => {
        fetchModelDetails();
      }, 5000); // Check every 5 seconds

      setRefreshTimer(timer);
    } else if (refreshTimer) {
      clearInterval(refreshTimer);
    }

    return () => {
      if (refreshTimer) clearInterval(refreshTimer);
    };
  }, [model]);

  const fetchModelDetails = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
          .from('ai_models')
          .select('*')
          .eq('id', id)
          .single();

      if (error) throw error;

      if (data) {
        setModel(data);
      } else {
        setError('Model not found');
      }
    } catch (error) {
      console.error('Error fetching model details:', error);
      setError(error.message || 'Failed to load model details');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!model || !model.image_url) {
      toast.error('No image available to download');
      return;
    }

    try {
      const response = await fetch(model.image_url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ai-model-${model.id}.png`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      toast.success('Image downloaded successfully');
    } catch (error) {
      console.error('Error downloading image:', error);
      toast.error('Failed to download image');
    }
  };

  const handleCopyPrompt = () => {
    if (!model || !model.prompt) {
      toast.error('No prompt available to copy');
      return;
    }

    navigator.clipboard.writeText(model.prompt)
        .then(() => {
          setCopySuccess(true);
          toast.success('Prompt copied to clipboard');
          setTimeout(() => setCopySuccess(false), 2000);
        })
        .catch(() => {
          toast.error('Failed to copy prompt');
        });
  };

  const handleGenerateVideo = async () => {
    if (!model || model.status !== 'completed') {
      toast.error('Cannot generate video from an incomplete model');
      return;
    }

    toast.info('Video generation feature coming soon!');
    // Here you would typically initiate a backend process for video generation
    // For now, we'll just show a toast message
  };

  const handleDeleteModel = async () => {
    try {
      // First delete the image from storage
      if (model.image_url) {
        const imagePath = `ai-models/${model.user_id}/${model.id}.png`;
        await supabase.storage.from('ai-models').remove([imagePath]);
      }

      if (model.thumbnail_url) {
        const thumbnailPath = `ai-models/${model.user_id}/${model.id}_thumb.png`;
        await supabase.storage.from('ai-models').remove([thumbnailPath]);
      }

      // Then delete the record from the database
      const { error } = await supabase
          .from('ai_models')
          .delete()
          .eq('id', id);

      if (error) throw error;

      toast.success('Model deleted successfully');
      navigate('/ai-models'); // Use navigate instead of router
    } catch (error) {
      console.error('Error deleting model:', error);
      toast.error('Failed to delete model');
    } finally {
      setDeleteDialogOpen(false);
    }
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'processing':
        return (
            <div className="flex items-center text-yellow-600 bg-yellow-50 px-3 py-1 rounded-full text-sm">
              <Clock size={14} className="mr-2" />
              Processing
            </div>
        );
      case 'completed':
        return (
            <div className="flex items-center text-green-600 bg-green-50 px-3 py-1 rounded-full text-sm">
              <Check size={14} className="mr-2" />
              Completed
            </div>
        );
      case 'failed':
        return (
            <div className="flex items-center text-red-600 bg-red-50 px-3 py-1 rounded-full text-sm">
              <AlertCircle size={14} className="mr-2" />
              Failed
            </div>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return (
        <CssVarsProvider disableTransitionOnChange>
          <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
            <Header />
            <Box sx={{ display: { xs: 'none', sm: 'block' }, width: 'auto' }}>
              <Sidebar />
            </Box>
            <main className="flex-1 flex flex-col w-full h-full overflow-y-auto">
              <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
                {/* Breadcrumb skeleton */}
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-32" />

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-6">
                  <div className="lg:col-span-2">
                    <Skeleton className="w-full aspect-square md:aspect-video" />
                  </div>

                  <div>
                    <Card>
                      <CardContent className="p-6">
                        <Skeleton className="h-8 w-3/4 mb-4" />
                        <Skeleton className="h-4 w-full mb-2" />
                        <Skeleton className="h-4 w-3/4 mb-6" />

                        <div className="space-y-4">
                          <Skeleton className="h-10 w-full" />
                          <Skeleton className="h-10 w-full" />
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </div>
            </main>
          </div>
        </CssVarsProvider>
    );
  }

  if (error) {
    return (
        <CssVarsProvider disableTransitionOnChange>
          <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
            <Header />
            <Box sx={{ display: { xs: 'none', sm: 'block' }, width: 'auto' }}>
              <Sidebar />
            </Box>
            <main className="flex-1 flex flex-col w-full h-full overflow-y-auto">
              <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
                <div>
                  <a href="/ai-models" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                    <ArrowLeft size={16} className="mr-1" />
                    Back to AI Models
                  </a>
                </div>

                <div className="flex items-center justify-center h-64">
                  <div className="text-center">
                    <AlertCircle className="mx-auto h-12 w-12 text-red-500 mb-4" />
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Error Loading Model</h2>
                    <p className="text-gray-600 mb-4">{error}</p>
                    <Button onClick={() => navigate('/ai-models')}>
                      Return to Models Library
                    </Button>
                  </div>
                </div>
              </div>
            </main>
          </div>
        </CssVarsProvider>
    );
  }

  if (!model) {
    return null;
  }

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
                    <li>
                      <a href="/ai-models" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                        AI Models
                      </a>
                    </li>
                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                    <li><span className="text-gray-800 text-xs font-medium">Model Details</span></li>
                  </ol>
                </nav>
              </div>
              <div>
                <a href="/ai-models" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                  <ArrowLeft size={16} className="mr-1" />
                  Back to models
                </a>
              </div>

              {/* Page Header */}
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <h1 className="text-2xl font-bold">Model Details</h1>
                  {renderStatusBadge(model.status)}
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon">
                      <MoreVertical size={16} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={handleCopyPrompt}>
                      <Copy className="mr-2" size={14} />
                      Copy Prompt
                    </DropdownMenuItem>
                    {model.status === 'completed' && (
                        <>
                          <DropdownMenuItem onClick={handleDownload}>
                            <Download className="mr-2" size={14} />
                            Download Image
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleGenerateVideo}>
                            <Film className="mr-2" size={14} />
                            Generate Video
                          </DropdownMenuItem>
                        </>
                    )}
                    <DropdownMenuItem
                        className="text-red-600"
                        onClick={() => setDeleteDialogOpen(true)}
                    >
                      <Trash2 className="mr-2" size={14} />
                      Delete Model
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Main Content */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column - Image Preview */}
                <div className="lg:col-span-2">
                  <Card>
                    <Tabs defaultValue="preview" className="w-full">
                      <TabsList className="bg-gray-100 px-4 pt-4">
                        <TabsTrigger value="preview">Preview</TabsTrigger>
                        <TabsTrigger value="info">Info</TabsTrigger>
                      </TabsList>

                      <TabsContent value="preview" className="p-0">
                        <div className="flex items-center justify-center p-6 bg-gray-50 rounded-b">
                          {model.status === 'processing' ? (
                              <div className="flex flex-col items-center justify-center py-12">
                                <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500 mb-4"></div>
                                <p className="text-lg font-medium text-gray-700">Generating your AI model...</p>
                                <p className="text-sm text-gray-500 mt-2">This may take a minute or two.</p>
                              </div>
                          ) : model.status === 'failed' ? (
                              <div className="flex flex-col items-center justify-center py-12">
                                <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
                                <p className="text-lg font-medium text-gray-700">Generation Failed</p>
                                <p className="text-sm text-gray-500 mt-2">There was an error generating this model.</p>
                                <Button
                                    variant="outline"
                                    className="mt-4"
                                    onClick={() => navigate('/ai-models/generate')}
                                >
                                  Try Again
                                </Button>
                              </div>
                          ) : (
                              <img
                                  src={model.image_url}
                                  alt={model.prompt}
                                  className="max-w-full max-h-[70vh] object-contain rounded"
                              />
                          )}
                        </div>
                      </TabsContent>

                      <TabsContent value="info" className="p-6">
                        <div className="space-y-6">
                          <div>
                            <h3 className="text-lg font-medium mb-2">Prompt</h3>
                            <div className="relative">
                              <div className="bg-gray-50 p-3 rounded-md text-gray-800">
                                {model.prompt}
                              </div>
                              <button
                                  onClick={handleCopyPrompt}
                                  className="absolute top-2 right-2 p-1 rounded-md hover:bg-gray-200"
                                  title="Copy prompt"
                              >
                                {copySuccess ? (
                                    <Check size={16} className="text-green-500" />
                                ) : (
                                    <Copy size={16} className="text-gray-500" />
                                )}
                              </button>
                            </div>
                          </div>

                          {model.negative_prompt && (
                              <div>
                                <h3 className="text-lg font-medium mb-2">Negative Prompt</h3>
                                <div className="bg-gray-50 p-3 rounded-md text-gray-800">
                                  {model.negative_prompt}
                                </div>
                              </div>
                          )}

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <h3 className="text-sm font-medium mb-1">Aspect Ratio</h3>
                              <p className="text-gray-700">{model.aspect_ratio || '1:1'}</p>
                            </div>
                            <div>
                              <h3 className="text-sm font-medium mb-1">Style Preset</h3>
                              <p className="text-gray-700">{model.style_preset || 'None'}</p>
                            </div>
                            <div>
                              <h3 className="text-sm font-medium mb-1">Seed</h3>
                              <p className="text-gray-700">{model.seed || 'Random'}</p>
                            </div>
                            <div>
                              <h3 className="text-sm font-medium mb-1">Created</h3>
                              <p className="text-gray-700">
                                {new Date(model.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                        </div>
                      </TabsContent>
                    </Tabs>
                  </Card>
                </div>

                {/* Right Column - Actions and Details */}
                <div>
                  <Card>
                    <CardContent className="p-6 space-y-6">
                      <div>
                        <h2 className="text-xl font-semibold mb-2">Actions</h2>
                        <div className="space-y-3">
                          {model.status === 'completed' && (
                              <>
                                <Button
                                    className="w-full flex items-center justify-center"
                                    onClick={handleDownload}
                                >
                                  <Download size={16} className="mr-2" />
                                  Download Image
                                </Button>

                                <Button
                                    className="w-full flex items-center justify-center"
                                    variant="outline"
                                    onClick={handleGenerateVideo}
                                >
                                  <Film size={16} className="mr-2" />
                                  Generate Video
                                </Button>
                              </>
                          )}

                          <Button
                              className="w-full flex items-center justify-center"
                              variant={model.status === 'completed' ? 'outline' : 'default'}
                              onClick={handleCopyPrompt}
                          >
                            <Copy size={16} className="mr-2" />
                            Copy Prompt
                          </Button>

                          <Button
                              className="w-full flex items-center justify-center text-red-600"
                              variant="ghost"
                              onClick={() => setDeleteDialogOpen(true)}
                          >
                            <Trash2 size={16} className="mr-2" />
                            Delete Model
                          </Button>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-gray-200">
                        <h2 className="text-xl font-semibold mb-4">Details</h2>
                        <dl className="space-y-3">
                          <div>
                            <dt className="text-sm font-medium text-gray-500">Status</dt>
                            <dd className="mt-1">{renderStatusBadge(model.status)}</dd>
                          </div>

                          <div>
                            <dt className="text-sm font-medium text-gray-500">Created</dt>
                            <dd className="mt-1 flex items-center text-gray-900">
                              <Calendar size={14} className="mr-1 text-gray-500" />
                              {new Date(model.created_at).toLocaleDateString()}
                            </dd>
                          </div>

                          <div>
                            <dt className="text-sm font-medium text-gray-500">Aspect Ratio</dt>
                            <dd className="mt-1 text-gray-900">{model.aspect_ratio || '1:1'}</dd>
                          </div>

                          {model.style_preset && (
                              <div>
                                <dt className="text-sm font-medium text-gray-500">Style Preset</dt>
                                <dd className="mt-1 text-gray-900">{model.style_preset}</dd>
                              </div>
                          )}

                          {model.seed && model.seed > 0 && (
                              <div>
                                <dt className="text-sm font-medium text-gray-500">Seed</dt>
                                <dd className="mt-1 text-gray-900">{model.seed}</dd>
                              </div>
                          )}
                        </dl>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          </main>
        </div>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete AI Model</DialogTitle>
            </DialogHeader>
            <div className="py-3">
              <p className="text-gray-700">
                Are you sure you want to delete this AI model? This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                  variant="destructive"
                  onClick={handleDeleteModel}
              >
                Delete
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CssVarsProvider>
  );
};

export default ModelDetail;
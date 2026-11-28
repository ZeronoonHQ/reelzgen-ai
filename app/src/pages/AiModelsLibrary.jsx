import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Image, Upload } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { Box } from "@mui/joy";
import { Home, ChevronRight, ArrowLeft, Plus, Search, Filter, LayoutGrid, List, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import { Skeleton } from '@/components/ui/skeleton';
import ModelUploadDialog from '../components/ModelUploadDialog';

const AIModelsLibrary = () => {
  const router = useNavigate();
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'processing', 'completed', 'failed'
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest', 'oldest', 'a-z', 'z-a'
  const [refreshTimer, setRefreshTimer] = useState(null);
  const [filterType, setFilterType] = useState('all'); // 'all', 'generated', 'uploaded'
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);

  useEffect(() => {
    fetchModels();

    // Set up refresh timer for models that are processing
    const timer = setInterval(() => {
      const hasProcessingModels = models.some(model => model.status === 'processing');
      if (hasProcessingModels) {
        fetchModels();
      }
    }, 10000); // Refresh every 10 seconds if there are processing models

    setRefreshTimer(timer);

    return () => {
      if (refreshTimer) clearInterval(refreshTimer);
    };
  }, []);

  // When filter, sort or search changes, refetch models
  useEffect(() => {
    fetchModels();
  }, [filterStatus, sortOrder, searchQuery, filterType]);

  const fetchModels = async () => {
    try {
      setLoading(true);
      let query = supabase
          .from('ai_models')
          .select('*');

      // Apply status filter
      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      // Apply type filter
      if (filterType !== 'all') {
        query = query.eq('type', filterType);
      }

      // Apply search filter if query exists
      if (searchQuery) {
        query = query.ilike('prompt', `%${searchQuery}%`);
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
          query = query.order('prompt', { ascending: true });
          break;
        case 'z-a':
          query = query.order('prompt', { ascending: false });
          break;
        default:
          query = query.order('created_at', { ascending: false });
      }

      const { data, error } = await query;

      if (error) throw error;
      setModels(data || []);
    } catch (error) {
      console.error('Error fetching models:', error);
      toast.error('Failed to load models');
    } finally {
      setLoading(false);
    }
  };

  const handleModelClick = (modelId) => {
    router(`/ai-models/${modelId}`);
  };

  const handleOpenUploadDialog = () => {
    setIsUploadDialogOpen(true);
  };

  const handleCloseUploadDialog = () => {
    setIsUploadDialogOpen(false);
  };

  const handleUploadComplete = () => {
    fetchModels();
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'processing':
        return (
            <div className="flex items-center text-yellow-600 bg-yellow-50 px-2 py-1 rounded-full text-xs">
              <Clock size={12} className="mr-1" />
              Processing
            </div>
        );
      case 'completed':
        return (
            <div className="flex items-center text-green-600 bg-green-50 px-2 py-1 rounded-full text-xs">
              <CheckCircle size={12} className="mr-1" />
              Completed
            </div>
        );
      case 'failed':
        return (
            <div className="flex items-center text-red-600 bg-red-50 px-2 py-1 rounded-full text-xs">
              <AlertCircle size={12} className="mr-1" />
              Failed
            </div>
        );
      default:
        return null;
    }
  };

  const renderTypeBadge = (type) => {
    if (!type || type === 'generated') return null;

    if (type === 'uploaded') {
      return (
          <div className="flex items-center text-blue-600 bg-blue-50 px-2 py-1 rounded-full text-xs">
            <Upload size={12} className="mr-1" />
            Uploaded
          </div>
      );
    }

    return null;
  };

  const renderGridView = () => {
    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {models.map((model) => (
              <Card
                  key={model.id}
                  className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => handleModelClick(model.id)}
              >
                <div className="aspect-square relative bg-gray-100">
                  {model.status === 'processing' ? (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                      </div>
                  ) : model.status === 'failed' ? (
                      <div className="absolute inset-0 flex items-center justify-center text-red-500">
                        <AlertCircle size={24} />
                      </div>
                  ) : (
                      <img
                          src={model.thumbnail_url || model.image_url}
                          alt={model.prompt}
                          className="object-cover w-full h-full"
                      />
                  )}
                  <div className="absolute top-2 right-2">
                    {renderStatusBadge(model.status)}
                  </div>
                  {model.type === 'uploaded' && (
                      <div className="absolute top-2 left-2">
                        {renderTypeBadge(model.type)}
                      </div>
                  )}
                </div>
                <CardContent className="p-3">
                  <p className="text-sm font-medium truncate">{model.prompt}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(model.created_at).toLocaleDateString()}
                  </p>
                </CardContent>
              </Card>
          ))}

          {/* Create New Model Card */}
          <Card
              className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow border-dashed border-2 border-gray-300 bg-gray-50"
              onClick={() => router('/ai-models/generate')}
          >
            <div className="aspect-square flex items-center justify-center">
              <div className="text-center p-4">
                <div className="mx-auto w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 mb-2">
                  <Plus size={24} />
                </div>
                <p className="font-medium text-sm">Generate New Model</p>
                <p className="text-xs text-gray-500 mt-1">Create an AI-generated model</p>
              </div>
            </div>
          </Card>

          {/* Upload Model Card */}
          <Card
              className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow border-dashed border-2 border-gray-300 bg-gray-50"
              onClick={handleOpenUploadDialog}
          >
            <div className="aspect-square flex items-center justify-center">
              <div className="text-center p-4">
                <div className="mx-auto w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 mb-2">
                  <Upload size={24} />
                </div>
                <p className="font-medium text-sm">Upload Model</p>
                <p className="text-xs text-gray-500 mt-1">Upload an existing model</p>
              </div>
            </div>
          </Card>
        </div>
    );
  };

  const renderListView = () => {
    return (
        <div className="space-y-3">
          {models.map((model) => (
              <Card
                  key={model.id}
                  className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => handleModelClick(model.id)}
              >
                <div className="flex p-3">
                  <div className="w-16 h-16 bg-gray-100 mr-4 rounded overflow-hidden shrink-0">
                    {model.status === 'processing' ? (
                        <div className="w-full h-full flex items-center justify-center">
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
                        </div>
                    ) : model.status === 'failed' ? (
                        <div className="w-full h-full flex items-center justify-center text-red-500">
                          <AlertCircle size={20} />
                        </div>
                    ) : (
                        <img
                            src={model.thumbnail_url || model.image_url}
                            alt={model.prompt}
                            className="object-cover w-full h-full"
                        />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm truncate pr-2">{model.prompt}</p>
                        {renderTypeBadge(model.type)}
                      </div>
                      {renderStatusBadge(model.status)}
                    </div>
                    <p className="text-xs text-gray-500 mb-1">
                      {new Date(model.created_at).toLocaleDateString()}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {model.type !== 'uploaded' && `Aspect Ratio: ${model.aspect_ratio || '1:1'}`}
                      {model.type !== 'uploaded' && model.style_preset && ` • Style: ${model.style_preset}`}
                      {model.description && (model.type === 'uploaded' ? model.description : ` • ${model.description}`)}
                    </p>
                  </div>
                </div>
              </Card>
          ))}

          {/* Create New Model Card */}
          <Card
              className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow border-dashed border-2 border-gray-300 bg-gray-50"
              onClick={() => router('/ai-models/generate')}
          >
            <div className="flex p-4">
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 mr-4">
                <Plus size={20} />
              </div>
              <div>
                <p className="font-medium">Generate New Model</p>
                <p className="text-xs text-gray-500 mt-1">Create an AI-generated model</p>
              </div>
            </div>
          </Card>

          {/* Upload Model Card */}
          <Card
              className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow border-dashed border-2 border-gray-300 bg-gray-50"
              onClick={handleOpenUploadDialog}
          >
            <div className="flex p-4">
              <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 mr-4">
                <Upload size={20} />
              </div>
              <div>
                <p className="font-medium">Upload Model</p>
                <p className="text-xs text-gray-500 mt-1">Upload an existing model</p>
              </div>
            </div>
          </Card>
        </div>
    );
  };

  const renderSkeletonLoader = () => {
    if (viewMode === 'grid') {
      return (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array(10).fill().map((_, i) => (
                <Card key={i} className="overflow-hidden">
                  <Skeleton className="aspect-square w-full" />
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
                    <Skeleton className="w-16 h-16 mr-4 rounded" />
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
                    <li><span className="text-gray-800 text-xs font-medium">AI Models</span></li>
                  </ol>
                </nav>
              </div>
              <div>
                <a href="/dashboard" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                  <ArrowLeft size={16} className="mr-1" />
                  Back to dashboard
                </a>
              </div>

              {/* Page Header */}
              <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">AI Models</h1>
                <div className="flex gap-2">
                  <Button
                      variant="outline"
                      onClick={handleOpenUploadDialog}
                      className="bg-white"
                  >
                    <Upload size={16} className="mr-2" />
                    Upload
                  </Button>
                  <Button onClick={() => router('/ai-models/generate')}>
                    <Plus size={16} className="mr-2" />
                    Generate
                  </Button>
                </div>
              </div>

              {/* Filters and Search */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <Input
                        placeholder="Search models..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                    />
                  </div>
                </div>
                <div className="flex gap-3 flex-wrap sm:flex-nowrap">
                  <Select
                      value={filterStatus}
                      onValueChange={setFilterStatus}
                  >
                    <SelectTrigger className="w-32 sm:w-40">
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
                      value={filterType}
                      onValueChange={setFilterType}
                  >
                    <SelectTrigger className="w-32 sm:w-40">
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="generated">Generated</SelectItem>
                      <SelectItem value="uploaded">Uploaded</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                      value={sortOrder}
                      onValueChange={setSortOrder}
                  >
                    <SelectTrigger className="w-32 sm:w-40">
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

              {/* Model List/Grid */}
              <div className="mt-6">
                {loading ? (
                    renderSkeletonLoader()
                ) : models.length === 0 ? (
                    <Card className="p-8 text-center">
                      <div className="mx-auto w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-4">
                        <Image size={28} />
                      </div>
                      <h3 className="text-lg font-medium mb-2">No models found</h3>
                      <p className="text-gray-500 mb-6">
                        {searchQuery || filterStatus !== 'all' || filterType !== 'all' ?
                            'No models match your search criteria.' :
                            'You haven\'t created or uploaded any AI models yet.'
                        }
                      </p>
                      <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Button onClick={() => router('/ai-models/generate')}>
                          <Plus size={16} className="mr-2" />
                          Generate Model
                        </Button>
                        <Button variant="outline" onClick={handleOpenUploadDialog}>
                          <Upload size={16} className="mr-2" />
                          Upload Model
                        </Button>
                      </div>
                    </Card>
                ) : viewMode === 'grid' ? (
                    renderGridView()
                ) : (
                    renderListView()
                )}
              </div>
            </div>
          </main>

          {/* Upload Model Dialog */}
          <ModelUploadDialog
              isOpen={isUploadDialogOpen}
              onClose={handleCloseUploadDialog}
              onUploadComplete={handleUploadComplete}
          />
        </div>
      </Box>
  );
};

export default AIModelsLibrary;
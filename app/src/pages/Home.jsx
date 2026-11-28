import * as React from 'react';
import { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import supabase from '../../utils/supabase.ts';

// Import your local components
import Header from '../components/Header';
import { CssVarsProvider } from '@mui/joy';

import '../../styles/Dashboard.css';
import Box from '@mui/joy/Box';
// Icons from lucide-react
import {
  Home as HomeIcon,
  ChevronRight,
  Plus,
  Film as FilmIcon,
  Laugh,
  Clock,
  TrendingUp,
  Filter,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  ChevronDown,
  MoreHorizontal,
  Download,
  Share,
  Trash,
  Sparkles,
  BarChart,
  Edit,
  RefreshCw,
  Play,
  AlertCircle,
  Loader,
  UserCheck // Added for UGC content
} from 'lucide-react';

export default function Home() {
  const [filter, setFilter] = useState('all');
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [selectedReels, setSelectedReels] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [generationType, setGenerationType] = useState('viral-slideshow');
  const [videos, setVideos] = useState([]);
  const [ugcVideos, setUgcVideos] = useState([]); // Added for UGC videos
  const [allVideos, setAllVideos] = useState([]); // Combined videos
  const [creditsUsage, setCreditsUsage] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const itemsPerPage = 5;

  // Fetch videos, UGC videos, and credits usage from Supabase
  useEffect(() => {
    async function fetchData() {
      setLoading(true);

      try {
        // Get the current user
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          throw new Error('Not authenticated');
        }

        localStorage.setItem('userId', user.id);

        // Fetch regular videos for current user
        const { data: videosData, error: videosError } = await supabase
            .from('videos')
            .select('*')
            .eq('user_id', user.id)
            .is('deleted_at', null)
            .order('created_at', { ascending: false });

        if (videosError) throw videosError;

        // Fetch UGC videos for current user
        const { data: ugcVideosData, error: ugcVideosError } = await supabase
            .from('ugc_videos')
            .select('*')
            .eq('user_id', user.id)
            .is('deleted_at', null)
            .order('created_at', { ascending: false });

        if (ugcVideosError) throw ugcVideosError;

        // Fetch credits usage for current user
        const { data: creditsData, error: creditsError } = await supabase
            .from('credit_usage')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (creditsError) throw creditsError;

        // Format UGC videos to match the regular videos structure
        const formattedUgcVideos = (ugcVideosData || []).map(video => ({
          ...video,
          video_id: video.ugc_video_id, // Map to common ID field
          type: 'ugc' // Add type identifier
        }));

        // Format regular videos to add type identifier
        const formattedVideos = (videosData || []).map(video => ({
          ...video,
          type: 'regular'
        }));

        // Combine and sort all videos by created_at date
        const combined = [...formattedVideos, ...formattedUgcVideos].sort(
            (a, b) => new Date(b.created_at) - new Date(a.created_at)
        );

        setVideos(formattedVideos || []);
        setUgcVideos(formattedUgcVideos || []);
        setAllVideos(combined);
        setCreditsUsage(creditsData || []);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  // Map status values to display values
  const getStatusDisplay = (status) => {
    const statusMap = {
      'pending': 'In Progress',
      'processing': 'In Progress',
      'completed': 'Published',
      'failed': 'Failed',
      'draft': 'Draft'
    };
    return statusMap[status] || status;
  };

  // Calculate total credits used
  const totalCreditsUsed = creditsUsage.reduce((sum, item) => sum + (item.credits_used || 0), 0);

  // Function to get relative time (e.g., "2 days ago")
  const getRelativeTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffDays > 0) {
      return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    } else if (diffHours > 0) {
      return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else {
      return `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''} ago`;
    }
  };

  // Filter videos based on current filter
  const filteredVideos = filter === 'all'
      ? allVideos
      : filter === 'ugc'
          ? allVideos.filter(video => video.type === 'ugc')
          : allVideos.filter(video => {
            if (filter === 'published') return video.status === 'completed';
            if (filter === 'draft') return video.status === 'draft';
            if (filter === 'in-review') return ['pending', 'processing'].includes(video.status);
            return true;
          });

  // Calculate pagination
  const totalPages = Math.ceil(filteredVideos.length / itemsPerPage);
  const paginatedVideos = filteredVideos.slice(
      (currentPage - 1) * itemsPerPage,
      currentPage * itemsPerPage
  );

  // Handle bulk selection
  const toggleSelectAll = () => {
    if (selectedReels.length === paginatedVideos.length) {
      setSelectedReels([]);
    } else {
      setSelectedReels(paginatedVideos.map(video => video.video_id || video.ugc_video_id));
    }
  };

  const toggleSelectReel = (id) => {
    if (selectedReels.includes(id)) {
      setSelectedReels(selectedReels.filter(videoId => videoId !== id));
    } else {
      setSelectedReels([...selectedReels, id]);
    }
  };

  // Reset selected reels when filter or page changes
  useEffect(() => {
    setSelectedReels([]);
  }, [filter, currentPage]);

  // Show/hide bulk actions based on selection
  useEffect(() => {
    setShowBulkActions(selectedReels.length > 0);
  }, [selectedReels]);

  // Handle soft delete of videos
  const handleDeleteVideos = async (videoIds) => {
    try {
      // Identify which videos are regular and which are UGC
      const regularVideos = videos.filter(v => videoIds.includes(v.video_id));
      const ugcVideosList = ugcVideos.filter(v => videoIds.includes(v.ugc_video_id));

      const regularIds = regularVideos.map(v => v.video_id);
      const ugcIds = ugcVideosList.map(v => v.ugc_video_id);

      // Update regular videos first if any
      if (regularIds.length > 0) {
        const { error: regularError } = await supabase
            .from('videos')
            .update({ deleted_at: new Date().toISOString() })
            .in('video_id', regularIds);

        if (regularError) throw regularError;
      }

      // Update UGC videos if any
      if (ugcIds.length > 0) {
        const { error: ugcError } = await supabase
            .from('ugc_videos')
            .update({ deleted_at: new Date().toISOString() })
            .in('ugc_video_id', ugcIds);

        if (ugcError) throw ugcError;
      }

      // Update state to remove deleted videos
      setAllVideos(allVideos.filter(video => !videoIds.includes(video.video_id) && !videoIds.includes(video.ugc_video_id)));
      setVideos(videos.filter(video => !videoIds.includes(video.video_id)));
      setUgcVideos(ugcVideos.filter(video => !videoIds.includes(video.ugc_video_id)));
      setSelectedReels([]);
    } catch (err) {
      console.error('Error deleting videos:', err);
      setError('Failed to delete videos');
    }
  };

  // Get video type display
  const getVideoTypeDisplay = (video) => {
    if (video.type === 'ugc') {
      return (
          <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-50 text-green-700">
          UGC
        </span>
      );
    }
    return (
        <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700">
        Viral Slideshow
      </span>
    );
  };

  if (loading) {
    return (
        <div className="flex items-center justify-center h-screen">
          <Loader className="animate-spin text-purple-600 mr-2" size={24} />
          <p className="text-gray-700">Loading your videos...</p>
        </div>
    );
  }

  if (error) {
    return (
        <div className="flex flex-col items-center justify-center h-screen">
          <AlertCircle className="text-red-500 mb-2" size={36} />
          <h3 className="text-lg font-medium text-gray-900">Error loading data</h3>
          <p className="text-gray-500">{error}</p>
        </div>
    );
  }

  return (
      <main className="flex-1 flex flex-col w-full h-full overflow-auto">
        <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
          <div className="flex items-center">
            <nav className="pl-0" aria-label="breadcrumbs">
              <ol className="flex items-center text-sm">
                <li>
                  <a
                      href="#dashboard"
                      aria-label="Home"
                      className="text-gray-500 hover:text-gray-700"
                  >
                    <HomeIcon size={16} />
                  </a>
                </li>
                <li className="mx-1">
                  <ChevronRight size={14} className="text-gray-400" />
                </li>
                <li>
                  <a
                      href="#dashboard"
                      className="text-gray-500 hover:text-gray-700 text-xs font-medium"
                  >
                    AI Studio
                  </a>
                </li>
              </ol>
            </nav>
          </div>

          {/* Dashboard Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">AI Reels Studio</h1>
              <p className="text-gray-500 mt-1">Generate and manage AI-powered video content</p>
            </div>
            <div className="flex gap-2">
              {/*<button*/}
              {/*    onClick={() => navigate("/create")}*/}
              {/*    className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 transition-colors shadow-sm"*/}
              {/*>*/}
              {/*  <Sparkles size={16} className="mr-2" />*/}
              {/*  Generate Reel*/}
              {/*</button>*/}
              <button
                  onClick={() => navigate("/start")}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 transition-colors shadow-sm"
              >
                <UserCheck size={16} className="mr-2" />
                Start Here
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 transition-all hover:shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="p-3 bg-gradient-to-br from-purple-400 to-purple-600 rounded-lg shadow-md">
                    <Sparkles size={22} className="text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Total Videos</p>
                    <p className="text-2xl font-bold mt-1">{allVideos.length}</p>
                  </div>
                </div>
                <div className="flex items-center bg-purple-50 px-2 py-1 rounded text-xs font-medium text-purple-700">
                  <ArrowUpRight size={14} className="mr-1" />
                  <span>
                  {allVideos.filter(v => {
                    const lastWeek = new Date();
                    lastWeek.setDate(lastWeek.getDate() - 7);
                    return new Date(v.created_at) > lastWeek;
                  }).length} this week
                </span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-500">
                <span className="font-medium text-green-600">
                  {allVideos.filter(v => v.status === 'completed').length}
                </span> published videos ({ugcVideos.length} UGC videos)
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 transition-all hover:shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="p-3 bg-gradient-to-br from-blue-400 to-blue-600 rounded-lg shadow-md">
                    <BarChart size={22} className="text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Credits Used</p>
                    <p className="text-2xl font-bold mt-1">{totalCreditsUsed}</p>
                  </div>
                </div>
                <div className="flex items-center bg-blue-50 px-2 py-1 rounded text-xs font-medium text-blue-700">
                  <Clock size={14} className="mr-1" />
                  <span>This month</span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-500">
                <span className="font-medium text-blue-600">
                  {creditsUsage.filter(c => {
                    const lastMonth = new Date();
                    lastMonth.setMonth(lastMonth.getMonth() - 1);
                    return new Date(c.created_at) > lastMonth;
                  }).length}
                </span> transactions this month
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 transition-all hover:shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="p-3 bg-gradient-to-br from-green-400 to-green-600 rounded-lg shadow-md">
                    <UserCheck size={22} className="text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">UGC Success</p>
                    <p className="text-2xl font-bold mt-1">
                      {ugcVideos.length > 0
                          ? `${Math.round((ugcVideos.filter(v => v.status === 'completed').length / ugcVideos.length) * 100)}%`
                          : '0%'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center bg-green-50 px-2 py-1 rounded text-xs font-medium text-green-700">
                  <ArrowUpRight size={14} className="mr-1" />
                  <span>New feature</span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-500">
                <span className="font-medium text-green-600">
                  {ugcVideos.filter(v => v.status === 'completed').length}
                </span> of {ugcVideos.length} UGC videos completed
                </p>
              </div>
            </div>
          </div>

          {/* Videos Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center">
                  <h2 className="text-lg font-semibold text-gray-800">Your Videos</h2>
                  <div className="ml-2 px-2 py-1 bg-gray-100 rounded-md text-xs font-medium text-gray-600">
                    {filteredVideos.length} total
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search videos..."
                        className="pl-10 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 w-full sm:w-auto"
                    />
                  </div>

                  <div className="relative">
                    <Filter size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <select
                        className="pl-10 pr-10 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 appearance-none bg-white w-full sm:w-auto"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="all">All Videos</option>
                      <option value="published">Published</option>
                      <option value="draft">Drafts</option>
                      <option value="in-review">In Progress</option>
                      <option value="ugc">UGC Videos</option>
                    </select>
                    <ChevronDown size={16} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  </div>
                </div>
              </div>
            </div>

            {/* Bulk Actions Bar - Conditionally shown */}
            {showBulkActions && (
                <div className="bg-purple-50 px-6 py-3 border-b border-purple-100 flex items-center justify-between">
                  <div className="flex items-center">
                    <span className="text-sm font-medium text-purple-700">{selectedReels.length} videos selected</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="inline-flex items-center px-3 py-1 text-xs font-medium text-purple-700 bg-purple-100 rounded-md hover:bg-purple-200">
                      <Download size={14} className="mr-1" />
                      Export
                    </button>
                    <button className="inline-flex items-center px-3 py-1 text-xs font-medium text-purple-700 bg-purple-100 rounded-md hover:bg-purple-200">
                      <Share size={14} className="mr-1" />
                      Share
                    </button>
                    <button
                        className="inline-flex items-center px-3 py-1 text-xs font-medium text-red-700 bg-red-100 rounded-md hover:bg-red-200"
                        onClick={() => handleDeleteVideos(selectedReels)}
                    >
                      <Trash size={14} className="mr-1" />
                      Delete
                    </button>
                  </div>
                </div>
            )}

            {filteredVideos.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center">
                  <div className="p-3 rounded-full bg-gray-100 mb-3">
                    <FilmIcon size={24} className="text-gray-500" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900">No videos found</h3>
                  <p className="text-gray-500 mt-1">Get started by creating your first video!</p>
                  <div className="mt-4 flex gap-2">
                    <button
                        onClick={() => navigate("/start")}
                        className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 transition-colors shadow-sm"
                    >
                      <Plus size={16} className="mr-2" />
                      Create New Video
                    </button>
                    <button
                        onClick={() => navigate("/start")}
                        className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 transition-colors shadow-sm"
                    >
                      <UserCheck size={16} className="mr-2" />
                      Create UGC
                    </button>
                  </div>
                </div>
            ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                    <tr className="bg-gray-50">
                      <th className="pl-6 pr-2 py-3">
                        <div className="flex items-center">
                          <input
                              type="checkbox"
                              className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                              checked={selectedReels.length === paginatedVideos.length && paginatedVideos.length > 0}
                              onChange={toggleSelectAll}
                          />
                        </div>
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Video Title</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Progress</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                    {paginatedVideos.map((video) => (
                        <tr key={video.video_id || video.ugc_video_id} className="hover:bg-gray-50 transition-colors">
                          <td className="pl-6 pr-2 py-4">
                            <div className="flex items-center">
                              <input
                                  type="checkbox"
                                  className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                                  checked={selectedReels.includes(video.video_id || video.ugc_video_id)}
                                  onChange={() => toggleSelectReel(video.video_id || video.ugc_video_id)}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center">
                              {video.thumbnail_url ? (
                                  <img
                                      src={video.thumbnail_url}
                                      alt={video.title}
                                      className="w-10 h-10 object-cover rounded mr-3"
                                  />
                              ) : (
                                  <div className="w-10 h-10 bg-gray-200 rounded flex items-center justify-center mr-3">
                                    <FilmIcon size={16} className="text-gray-400" />
                                  </div>
                              )}
                              <span className="text-sm font-medium text-gray-800">{video.title || "Untitled Video"}</span>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-sm">
                            {getVideoTypeDisplay(video)}
                          </td>
                          <td className="px-4 py-4 text-sm">
                        <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                            video.status === 'completed' ? 'bg-green-100 text-green-800' :
                                video.status === 'draft' ? 'bg-gray-100 text-gray-800' :
                                    video.status === 'failed' ? 'bg-red-100 text-red-800' :
                                        'bg-yellow-100 text-yellow-800'
                        }`}>
                          {getStatusDisplay(video.status)}
                        </span>
                          </td>
                          <td className="px-4 py-4 text-sm">
                            <div className="w-full bg-gray-200 rounded-full h-2.5">
                              <div
                                  className={`h-2.5 rounded-full ${
                                      video.status === 'completed' ? 'bg-green-600' :
                                          video.status === 'failed' ? 'bg-red-600' :
                                              'bg-purple-600'
                                  }`}
                                  style={{ width: `${video.progress || 0}%` }}
                              ></div>
                            </div>
                            <span className="text-xs text-gray-500 mt-1">{video.progress || 0}%</span>
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-600">{getRelativeTime(video.created_at)}</td>
                          <td className="px-4 py-4 text-sm text-center">
                            <div className="flex items-center justify-center space-x-2">
                              {video.url && (
                                  <a
                                      href={video.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-purple-600 hover:text-purple-800 font-medium text-xs flex items-center"
                                  >
                                    <Play size={12} className="mr-1" />
                                    Play
                                  </a>
                              )}
                              {video.url && <span className="text-gray-300">•</span>}
                              {video.status !== 'completed' && (
                                  <button
                                      className="text-purple-600 hover:text-purple-800 font-medium text-xs flex items-center"
                                      onClick={() => navigate(video.type === 'ugc' ? `/edit-ugc/${video.ugc_video_id}` : `/edit/${video.video_id}`)}
                                  >
                                    <Edit size={12} className="mr-1" />
                                    Edit
                                  </button>
                              )}
                              <div className="relative group">
                                <button className="text-gray-400 hover:text-gray-600">
                                  <MoreHorizontal size={16} />
                                </button>
                                <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-10 hidden group-hover:block">
                                  {video.url && (
                                      <a
                                          href={video.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                      >
                                        Download
                                      </a>
                                  )}
                                  <button
                                      className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                      onClick={() => navigate(video.type === 'ugc' ? `/duplicate-ugc/${video.ugc_video_id}` : `/duplicate/${video.video_id}`)}
                                  >
                                    Duplicate
                                  </button>
                                  <button
                                      className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100"
                                      onClick={() => handleDeleteVideos([video.video_id || video.ugc_video_id])}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                    ))}
                    </tbody>
                  </table>
                </div>
            )}

            {/* Pagination - Only show if there are videos */}
            {filteredVideos.length > 0 && (
                <div className="px-6 py-3 border-t border-gray-100 flex items-center justify-between">
                  <div className="text-sm text-gray-500">
                    Showing <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-medium">{Math.min(currentPage * itemsPerPage, filteredVideos.length)}</span> of <span className="font-medium">{filteredVideos.length}</span> videos
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        className={`p-2 rounded-md ${currentPage === 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100'}`}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                        <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`px-3 py-1 rounded-md ${currentPage === page ? 'bg-purple-100 text-purple-700 font-medium' : 'text-gray-700 hover:bg-gray-100'}`}
                        >
                          {page}
                        </button>
                    ))}
                    <button
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                        className={`p-2 rounded-md ${currentPage === totalPages ? 'text-gray-300 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100'}`}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
            )}
          </div>
        </div>
      </main>
  );
}
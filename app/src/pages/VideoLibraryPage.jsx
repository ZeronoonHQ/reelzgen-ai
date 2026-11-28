import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box as MBox } from "@mui/joy";
import {
    ChevronRight, ArrowLeft, Home, Eye, Trash2, Download, Clock,
    RefreshCw, Search, Filter, Grid, List, MoreVertical
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Sidebar from '../../src/components/Sidebar';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import axios from "axios";
import { format } from 'date-fns';
import { API_URL } from '@/config';

// API config

// Logger utility
const logger = {
    info: (message, data) => {
        console.log(`[VIDEO LIBRARY PAGE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[VIDEO LIBRARY PAGE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[VIDEO LIBRARY PAGE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[VIDEO LIBRARY PAGE DEBUG] ${message}`, data || '');
    }
};

const VideoLibraryPage = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState('');
    const [projects, setProjects] = useState([]);
    const [filteredProjects, setFilteredProjects] = useState([]);
    const [viewMode, setViewMode] = useState('grid');
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [sortBy, setSortBy] = useState('newest');
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [projectToDelete, setProjectToDelete] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    // Fetch user and projects
    useEffect(() => {
        const fetchUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    logger.info('User authenticated successfully', { userId: user.id });
                    setUserId(user.id);
                    fetchProjects(user.id);
                } else {
                    logger.error("No authenticated user found");
                    toast.error("Authentication required. Please log in again.");
                    navigate('/login');
                }
            } catch (error) {
                logger.error("Error fetching user authentication", error);
                toast.error("Failed to retrieve user information");
            }
        };

        fetchUser();
    }, [navigate]);

    // Apply filters when projects, search query, or status filter changes
    useEffect(() => {
        applyFilters();
    }, [projects, searchQuery, statusFilter, sortBy]);

    // Fetch projects from API
    const fetchProjects = async (userId) => {
        setLoading(true);
        try {
            const response = await axios.get(`${API_URL}/api/video-joiner/projects`, {
                params: { userId }
            });

            if (response.data && response.data.success) {
                logger.info('Projects fetched successfully', response.data.projects);
                setProjects(response.data.projects || []);
            } else {
                throw new Error('Failed to fetch projects');
            }
        } catch (error) {
            logger.error('Error fetching projects', error);
            toast.error("Failed to load video projects. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // Refresh projects
    const refreshProjects = async () => {
        if (refreshing) return;

        setRefreshing(true);
        try {
            await fetchProjects(userId);
            toast.success("Projects refreshed");
        } catch (error) {
            logger.error('Error refreshing projects', error);
        } finally {
            setRefreshing(false);
        }
    };

    // Apply filters and sorting
    const applyFilters = () => {
        let filtered = [...projects];

        // Apply search filter
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(project =>
                project.title.toLowerCase().includes(query)
            );
        }

        // Apply status filter
        if (statusFilter !== 'all') {
            filtered = filtered.filter(project => project.status === statusFilter);
        }

        // Apply sorting
        switch (sortBy) {
            case 'newest':
                filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
                break;
            case 'oldest':
                filtered.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
                break;
            case 'title-asc':
                filtered.sort((a, b) => a.title.localeCompare(b.title));
                break;
            case 'title-desc':
                filtered.sort((a, b) => b.title.localeCompare(a.title));
                break;
            default:
                filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        }

        setFilteredProjects(filtered);
    };

    // Handle delete project confirmation
    const confirmDelete = (project) => {
        setProjectToDelete(project);
        setShowDeleteConfirm(true);
    };

    // Delete a project
    const deleteProject = async () => {
        if (!projectToDelete) return;

        try {
            const response = await axios.delete(`${API_URL}/api/video-joiner/projects/${projectToDelete.id}`, {
                data: { userId }
            });

            if (response.data && response.data.success) {
                // Remove from state
                setProjects(projects.filter(p => p.id !== projectToDelete.id));
                toast.success("Project deleted successfully");
            } else {
                throw new Error('Failed to delete project');
            }
        } catch (error) {
            logger.error('Error deleting project', error);
            toast.error("Failed to delete project. Please try again.");
        } finally {
            setShowDeleteConfirm(false);
            setProjectToDelete(null);
        }
    };

    // Format date
    const formatDate = (dateString) => {
        try {
            return format(new Date(dateString), 'MMM d, yyyy h:mm a');
        } catch (e) {
            return dateString;
        }
    };

    // Get status badge color
    const getStatusBadgeClass = (status) => {
        switch (status) {
            case 'completed':
                return 'bg-green-100 text-green-800';
            case 'processing':
                return 'bg-blue-100 text-blue-800';
            case 'pending':
                return 'bg-yellow-100 text-yellow-800';
            case 'failed':
                return 'bg-red-100 text-red-800';
            case 'cancelled':
                return 'bg-gray-100 text-gray-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <MBox sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>
            {/* Sidebar */}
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
                                    <li><span className="text-gray-800 text-xs font-medium">Video Library</span></li>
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
                        <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
                            <div>
                                <h1 className="text-2xl font-bold text-gray-800">Video Library</h1>
                                <p className="text-gray-600 mt-1">Manage your joined video projects</p>
                            </div>
                            <div className="flex gap-2">
                                <Button
                                    onClick={() => navigate('/video-joiner')}
                                    className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
                                >
                                    Create New Join
                                </Button>
                                <Button
                                    onClick={refreshProjects}
                                    disabled={refreshing}
                                    className="p-2 rounded-md bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
                                >
                                    <RefreshCw size={18} className={refreshing ? "animate-spin" : ""} />
                                </Button>
                            </div>
                        </div>

                        {/* Filters and search */}
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-wrap gap-4 items-center justify-between">
                            {/* Search */}
                            <div className="relative flex-grow max-w-md">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Search size={16} className="text-gray-400" />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Search projects..."
                                    className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>

                            {/* Filters */}
                            <div className="flex flex-wrap gap-3">
                                {/* Status filter */}
                                <div className="flex items-center gap-2">
                                    <Filter size={16} className="text-gray-500" />
                                    <select
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                        className="py-2 pl-2 pr-8 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    >
                                        <option value="all">All Statuses</option>
                                        <option value="completed">Completed</option>
                                        <option value="processing">Processing</option>
                                        <option value="pending">Pending</option>
                                        <option value="failed">Failed</option>
                                        <option value="cancelled">Cancelled</option>
                                    </select>
                                </div>

                                {/* Sort filter */}
                                <div className="flex items-center gap-2">
                                    <select
                                        value={sortBy}
                                        onChange={(e) => setSortBy(e.target.value)}
                                        className="py-2 pl-2 pr-8 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    >
                                        <option value="newest">Newest First</option>
                                        <option value="oldest">Oldest First</option>
                                        <option value="title-asc">Title (A-Z)</option>
                                        <option value="title-desc">Title (Z-A)</option>
                                    </select>
                                </div>

                                {/* View mode toggle */}
                                <div className="flex rounded-md overflow-hidden border border-gray-300">
                                    <button
                                        onClick={() => setViewMode('grid')}
                                        className={`p-2 ${viewMode === 'grid' ? 'bg-indigo-100 text-indigo-700' : 'bg-white text-gray-700'}`}
                                    >
                                        <Grid size={16} />
                                    </button>
                                    <button
                                        onClick={() => setViewMode('list')}
                                        className={`p-2 ${viewMode === 'list' ? 'bg-indigo-100 text-indigo-700' : 'bg-white text-gray-700'}`}
                                    >
                                        <List size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Projects list */}
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                            {loading ? (
                                <div className="flex justify-center items-center h-64">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
                                </div>
                            ) : filteredProjects.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-64 text-center">
                                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No projects found</h3>
                                    <p className="text-gray-500 max-w-md mb-4">
                                        {searchQuery || statusFilter !== 'all'
                                            ? "No projects match your current filters. Try adjusting your search or filters."
                                            : "You haven't created any video join projects yet. Start by creating your first project!"}
                                    </p>
                                    <Button
                                        onClick={() => navigate('/video-joiner')}
                                        className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
                                    >
                                        Create Your First Project
                                    </Button>
                                </div>
                            ) : viewMode === 'grid' ? (
                                // Grid view
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                    {filteredProjects.map(project => (
                                        <div key={project.id} className="border border-gray-200 rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                                            {/* Video thumbnail or preview */}
                                            <div className="aspect-[9/16] bg-gray-100 relative">
                                                {project.output_video_url ? (
                                                    <video
                                                        src={project.output_video_url}
                                                        className="w-full h-full object-cover"
                                                        poster="/api/placeholder/400/700"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center bg-gray-100">
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                                        </svg>
                                                    </div>
                                                )}
                                                {/* Status badge */}
                                                <div className="absolute top-2 right-2">
                                                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(project.status)}`}>
                                                        {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Project info */}
                                            <div className="p-4">
                                                <h3 className="font-medium text-gray-900 mb-1 truncate">{project.title}</h3>
                                                <div className="flex items-center text-gray-500 text-xs mb-3">
                                                    <Clock size={12} className="mr-1" />
                                                    <span>{formatDate(project.created_at)}</span>
                                                </div>

                                                {/* Action buttons */}
                                                <div className="flex justify-between items-center mt-2">
                                                    {project.status === 'completed' ? (
                                                        <>
                                                            <a
                                                                href={project.output_video_url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="p-2 text-indigo-600 hover:text-indigo-800"
                                                            >
                                                                <Eye size={18} />
                                                            </a>
                                                            <a
                                                                href={project.output_video_url}
                                                                download
                                                                className="p-2 text-indigo-600 hover:text-indigo-800"
                                                            >
                                                                <Download size={18} />
                                                            </a>
                                                        </>
                                                    ) : (
                                                        <span className="text-xs text-gray-500">
                                                            {project.status === 'processing' ? 'Processing...' :
                                                                project.status === 'pending' ? 'Waiting...' :
                                                                    project.status === 'failed' ? 'Failed' : 'Cancelled'}
                                                        </span>
                                                    )}
                                                    <button
                                                        onClick={() => confirmDelete(project)}
                                                        className="p-2 text-red-600 hover:text-red-800"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                // List view
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                        <tr>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Project</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                        </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                        {filteredProjects.map((project) => (
                                            <tr key={project.id}>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <div className="h-10 w-10 bg-gray-100 rounded">
                                                            {project.output_video_url ? (
                                                                <video
                                                                    src={project.output_video_url}
                                                                    className="h-10 w-10 object-cover rounded"
                                                                />
                                                            ) : (
                                                                <div className="h-10 w-10 flex items-center justify-center rounded bg-gray-100">
                                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                                                    </svg>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="ml-4">
                                                            <div className="text-sm font-medium text-gray-900">{project.title}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(project.status)}`}>
                                                            {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                                                        </span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                    {formatDate(project.created_at)}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                    <div className="flex items-center space-x-3">
                                                        {project.status === 'completed' && (
                                                            <>
                                                                <a
                                                                    href={project.output_video_url}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-indigo-600 hover:text-indigo-800"
                                                                >
                                                                    <Eye size={18} />
                                                                </a>
                                                                <a
                                                                    href={project.output_video_url}
                                                                    download
                                                                    className="text-indigo-600 hover:text-indigo-800"
                                                                >
                                                                    <Download size={18} />
                                                                </a>
                                                            </>
                                                        )}
                                                        <button
                                                            onClick={() => confirmDelete(project)}
                                                            className="text-red-600 hover:text-red-800"
                                                        >
                                                            <Trash2 size={18} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Confirm Delete</h3>
                        <p className="text-gray-600 mb-6">
                            Are you sure you want to delete "{projectToDelete?.title}"? This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-4">
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={deleteProject}
                                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </MBox>
    );
};

export default VideoLibraryPage;
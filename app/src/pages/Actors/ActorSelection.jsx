import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { Box as MBox } from "@mui/joy";
import { Search, Filter, X, Video, ChevronDown, ChevronRight, ArrowLeft, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Sidebar from '../../components/Sidebar';
import { toast } from "sonner";
import supabase from "../../../utils/supabase.js";

// Logger utility
const logger = {
    info: (message, data) => {
        console.log(`[ACTOR PAGE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[ACTOR PAGE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[ACTOR PAGE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[ACTOR PAGE DEBUG] ${message}`, data || '');
    }
};

// Main component for Actor Selection with modern UI
const ActorSelection = () => {
    const router = useNavigate();
    const navigate = useNavigate();
    const [actors, setActors] = useState([]);
    const [filteredActors, setFilteredActors] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilters, setActiveFilters] = useState({
        gender: [],
        age: [],
        emotion: [],
        lighting: [],
        background: [],
        style: []
    });
    const [expandedFilter, setExpandedFilter] = useState(null);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState('');

    // Fetch actors from Supabase
    useEffect(() => {
        const fetchActors = async () => {
            try {
                logger.info('Fetching actors data');
                setLoading(true);

                const { data, error } = await supabase
                    .from('actors')
                    .select('*');

                if (error) {
                    logger.error('Error fetching actors:', error);
                    toast.error("Failed to load actors. Please try again.");
                    throw error;
                }

                logger.info('Successfully fetched actors', { count: data.length });
                setActors(data);
                setFilteredActors(data);
            } catch (error) {
                console.error('Error fetching actors:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchActors();
    }, []);

    // Fetch user authentication
    useEffect(() => {
        logger.info('Fetching user authentication data');
        const fetchUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    logger.info('User authenticated successfully', { userId: user.id });
                    setUserId(user.id);
                } else {
                    logger.error("No authenticated user found");
                    toast.error("Authentication required. Please log in again.");
                    router('/login');
                }
            } catch (error) {
                logger.error("Error fetching user authentication", error);
                toast.error("Failed to retrieve user information");
            }
        };

        fetchUser();
    }, [router]);

    // Apply filters and search
    useEffect(() => {
        let result = [...actors];

        // Apply search query
        if (searchQuery) {
            result = result.filter(actor =>
                actor.name.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        // Apply all active filters
        Object.entries(activeFilters).forEach(([category, values]) => {
            if (values.length > 0) {
                result = result.filter(actor => values.includes(actor[category]));
            }
        });

        setFilteredActors(result);
    }, [searchQuery, activeFilters, actors]);

    // Toggle a filter value
    const toggleFilter = (category, value) => {
        setActiveFilters(prev => {
            const updated = { ...prev };
            if (updated[category].includes(value)) {
                updated[category] = updated[category].filter(v => v !== value);
            } else {
                updated[category] = [...updated[category], value];
            }
            return updated;
        });
    };

    // Clear all filters
    const clearFilters = () => {
        setActiveFilters({
            gender: [],
            age: [],
            emotion: [],
            lighting: [],
            background: [],
            style: []
        });
        setSearchQuery('');
    };

    // Handle actor selection
    const handleCreateVideo = (actorId) => {
        logger.info(`Creating video with actor ID: ${actorId}`);
        toast.success(`Actor selected. Proceeding to script customization.`);
        navigate(`/actors/${actorId}/customize`);
    };

    // Filter categories and options
    const filterOptions = {
        gender: ['male', 'female', 'non-binary'],
        age: ['young-adult', 'adult', 'senior'],
        emotion: ['happy', 'sad', 'neutral', 'excited', 'thoughtful', 'surprised'],
        lighting: ['bright', 'dim', 'studio', 'natural', 'dramatic'],
        background: ['plain', 'office', 'outdoors', 'studio', 'urban'],
        style: ['casual', 'professional', 'formal', 'sporty', 'elegant']
    };

    // Check if any filters are active
    const hasActiveFilters = Object.values(activeFilters).some(arr => arr.length > 0);

    return (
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
                                    <li><span className="text-gray-800 text-xs font-medium">Select Actor</span></li>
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
                        <div className="mb-2">
                            <h1 className="text-2xl font-bold text-gray-800">Select an Actor for Your Video</h1>
                            <p className="text-gray-600 mt-1">Choose from our collection of professional actors to create your UGC video</p>
                        </div>

                        {/* Search and filters section */}
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                            <div className="flex items-center gap-4 flex-wrap">
                                {/* Search input */}
                                <div className="relative flex-grow max-w-md">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Search className="h-5 w-5 text-gray-400" />
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Search actors by name"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-10 pr-4 py-2 w-full rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                    {searchQuery && (
                                        <button
                                            onClick={() => setSearchQuery('')}
                                            className="absolute inset-y-0 right-0 pr-3 flex items-center"
                                        >
                                            <X className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                                        </button>
                                    )}
                                </div>

                                {/* Filter dropdowns */}
                                <div className="flex flex-wrap gap-2">
                                    {Object.entries(filterOptions).map(([category, options]) => (
                                        <div key={category} className="relative">
                                            <button
                                                onClick={() => setExpandedFilter(expandedFilter === category ? null : category)}
                                                className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${
                                                    activeFilters[category].length > 0
                                                        ? 'border-purple-500 bg-purple-50 text-purple-700'
                                                        : 'border-gray-300 bg-white text-gray-700'
                                                } hover:bg-gray-50`}
                                            >
                                                <Filter className="h-4 w-4" />
                                                <span className="capitalize">{category}</span>
                                                {activeFilters[category].length > 0 && (
                                                    <span className="ml-1 inline-flex items-center justify-center w-5 h-5 text-xs font-semibold rounded-full bg-purple-600 text-white">
                                                        {activeFilters[category].length}
                                                    </span>
                                                )}
                                                <ChevronDown className="h-4 w-4" />
                                            </button>

                                            {expandedFilter === category && (
                                                <div className="absolute z-10 mt-1 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5">
                                                    <div className="p-2 max-h-60 overflow-auto">
                                                        {options.map(option => (
                                                            <div
                                                                key={option}
                                                                className="flex items-center px-3 py-2 rounded hover:bg-gray-100 cursor-pointer"
                                                                onClick={() => toggleFilter(category, option)}
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    checked={activeFilters[category].includes(option)}
                                                                    onChange={() => {}}
                                                                    className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                                                                />
                                                                <span className="ml-2 capitalize">{option}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}

                                    {/* Clear filters button */}
                                    {hasActiveFilters && (
                                        <button
                                            onClick={clearFilters}
                                            className="px-3 py-2 text-sm flex items-center gap-1 text-red-600 hover:text-red-800"
                                        >
                                            <X className="h-4 w-4" />
                                            Clear all
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Active filters display */}
                            {hasActiveFilters && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {Object.entries(activeFilters).map(([category, values]) =>
                                        values.map(value => (
                                            <span
                                                key={`${category}-${value}`}
                                                className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800"
                                            >
                                                <span className="capitalize">{category}: {value}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleFilter(category, value)}
                                                    className="ml-1 inline-flex text-purple-500 hover:text-purple-700"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </span>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Actor grid */}
                        <div className="p-4 rounded-xl bg-white shadow-sm border border-gray-100">
                            {loading ? (
                                <div className="flex justify-center items-center h-64">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
                                </div>
                            ) : filteredActors.length === 0 ? (
                                <div className="text-center py-12">
                                    <p className="text-gray-500 text-lg">No actors match your current filters</p>
                                    <button
                                        onClick={clearFilters}
                                        className="mt-4 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                                    >
                                        Clear Filters
                                    </button>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                                    {filteredActors.map(actor => (
                                        <div
                                            key={actor.id}
                                            className="relative rounded-lg overflow-hidden bg-white border border-gray-200 shadow-sm group"
                                        >
                                            <div className="aspect-[3/4] relative">
                                                <img
                                                    src={actor.thumbnail_path}
                                                    alt={actor.name}
                                                    className="w-full h-full object-cover"
                                                />

                                                {/* Hover overlay */}
                                                <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                    <Button
                                                        onClick={() => handleCreateVideo(actor.id)}
                                                        className="px-3 py-2 bg-purple-600 text-white rounded-lg flex items-center gap-2 hover:bg-purple-700 transition-colors"
                                                    >
                                                        <Video className="h-4 w-4" />
                                                        Create Video
                                                    </Button>
                                                </div>
                                            </div>

                                            {/* Actor info */}
                                            <div className="p-2 text-center">
                                                <h3 className="font-medium text-gray-900">{actor.name}</h3>
                                                <p className="text-sm text-gray-500 capitalize">{actor.style} • {actor.emotion}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Pagination */}
                            {filteredActors.length > 0 && (
                                <div className="mt-6 flex justify-center">
                                    <nav className="flex items-center gap-1">
                                        <button className="px-3 py-1 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">Previous</button>
                                        <button className="px-3 py-1 rounded border border-purple-500 bg-purple-50 text-purple-700">1</button>
                                        <button className="px-3 py-1 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">2</button>
                                        <button className="px-3 py-1 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">3</button>
                                        <span className="px-2 text-gray-500">...</span>
                                        <button className="px-3 py-1 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">Next</button>
                                    </nav>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </MBox>
    );
};

export default ActorSelection;
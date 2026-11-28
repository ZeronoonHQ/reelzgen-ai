// src/pages/ContentCalendar.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Home,
    ChevronRight,
    ArrowLeft,
    Calendar,
    Plus,
    Clock,
    CheckCircle,
    AlertCircle,
    Trash,
    RefreshCw,
    Eye,
    Download,
    Edit,
    MessageSquare,
    Image,
    Video,
    ChevronLeft,
    ChevronDown
} from 'lucide-react';
import supabase from '../../../utils/supabase.ts';

// Import local components
import Sidebar from '../../components/Sidebar';
import Header from '../../components/Header';

// Day labels for calendar
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function ContentCalendar() {
    const navigate = useNavigate();

    // State management
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(null);
    const [userId, setUserId] = useState('');
    const [automations, setAutomations] = useState([]);
    const [contentQueue, setContentQueue] = useState([]);
    const [generatedContent, setGeneratedContent] = useState([]);
    const [contentSuggestions, setContentSuggestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [viewMode, setViewMode] = useState('calendar'); // 'calendar' or 'list'
    const [selectedContent, setSelectedContent] = useState(null);

    // Get user ID and fetch data
    useEffect(() => {
        const storedUserId = localStorage.getItem('userId');
        if (storedUserId) {
            setUserId(storedUserId);
            fetchAutomations(storedUserId);
            fetchContentData(storedUserId);
        }
    }, []);

    // Fetch data when month changes
    useEffect(() => {
        if (userId) {
            fetchContentData(userId);
        }
    }, [currentDate]);

    // Fetch automations for this user
    const fetchAutomations = async (userId) => {
        try {
            const { data, error } = await supabase
                .from('automations')
                .select('*')
                .eq('user_id', userId);

            if (error) throw error;

            setAutomations(data || []);
        } catch (err) {
            console.error('Error fetching automations:', err);
            setError('Failed to load automations. Please try again.');
        }
    };

    // Fetch content data (queue, generated, suggestions)
    const fetchContentData = async (userId) => {
        setLoading(true);
        try {
            // Calculate date range for current month view
            const year = currentDate.getFullYear();
            const month = currentDate.getMonth();
            const firstDay = new Date(year, month, 1);
            const lastDay = new Date(year, month + 1, 0);

            const startDate = firstDay.toISOString().split('T')[0];
            const endDate = lastDay.toISOString().split('T')[0];

            // Fetch content queue
            const { data: queueData, error: queueError } = await supabase
                .from('content_queue')
                .select(`
          *,
          automations (id, name, account_name, account_type)
        `)
                .eq('user_id', userId)
                .gte('scheduled_date', startDate)
                .lte('scheduled_date', endDate);

            if (queueError) throw queueError;

            // Fetch generated content
            const { data: generatedData, error: generatedError } = await supabase
                .from('generated_content')
                .select(`
          *,
          automations (id, name, account_name, account_type)
        `)
                .eq('user_id', userId)
                .gte('created_at', `${startDate}T00:00:00`)
                .lte('created_at', `${endDate}T23:59:59`);

            if (generatedError) throw generatedError;

            // Fetch content suggestions
            const { data: suggestionsData, error: suggestionsError } = await supabase
                .from('content_suggestions')
                .select('*')
                .eq('user_id', userId)
                .gte('suggested_date', startDate)
                .lte('suggested_date', endDate);

            if (suggestionsError) throw suggestionsError;

            setContentQueue(queueData || []);
            setGeneratedContent(generatedData || []);
            setContentSuggestions(suggestionsData || []);
            setError(null);
        } catch (err) {
            console.error('Error fetching content data:', err);
            setError('Failed to load content data. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    // Navigate to previous month
    const previousMonth = () => {
        const newDate = new Date(currentDate);
        newDate.setMonth(newDate.getMonth() - 1);
        setCurrentDate(newDate);
    };

    // Navigate to next month
    const nextMonth = () => {
        const newDate = new Date(currentDate);
        newDate.setMonth(newDate.getMonth() + 1);
        setCurrentDate(newDate);
    };

    // Generate calendar days
    const generateCalendarDays = () => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();

        // First day of the month
        const firstDay = new Date(year, month, 1);
        // Last day of the month
        const lastDay = new Date(year, month + 1, 0);

        // Get the day of week for the first day (0 = Sunday, 1 = Monday, etc.)
        const firstDayOfWeek = firstDay.getDay();

        // Calculate days from previous month
        const daysInPreviousMonth = new Date(year, month, 0).getDate();
        const daysFromPreviousMonth = firstDayOfWeek;

        // Calculate days in current month
        const daysInMonth = lastDay.getDate();

        // Calculate days from next month
        const totalCells = 42; // 6 rows of 7 days
        const daysFromNextMonth = totalCells - daysInMonth - daysFromPreviousMonth;

        // Generate calendar days array
        const days = [];

        // Add days from previous month
        for (let i = 0; i < daysFromPreviousMonth; i++) {
            const day = daysInPreviousMonth - daysFromPreviousMonth + i + 1;
            days.push({
                date: new Date(year, month - 1, day),
                day,
                isCurrentMonth: false,
                isToday: false
            });
        }

        // Add days from current month
        const today = new Date();
        for (let i = 1; i <= daysInMonth; i++) {
            const date = new Date(year, month, i);
            days.push({
                date,
                day: i,
                isCurrentMonth: true,
                isToday: date.getDate() === today.getDate() &&
                    date.getMonth() === today.getMonth() &&
                    date.getFullYear() === today.getFullYear()
            });
        }

        // Add days from next month
        for (let i = 1; i <= daysFromNextMonth; i++) {
            days.push({
                date: new Date(year, month + 1, i),
                day: i,
                isCurrentMonth: false,
                isToday: false
            });
        }

        return days;
    };

    // Get content for a specific date
    const getContentForDate = (date) => {
        if (!date) return { queue: [], generated: [], suggestions: [] };

        const dateString = date.toISOString().split('T')[0];

        const queueItems = contentQueue.filter(item =>
            item.scheduled_date && item.scheduled_date.split('T')[0] === dateString
        );

        const generatedItems = generatedContent.filter(item => {
            const createdDate = new Date(item.created_at);
            return createdDate.toISOString().split('T')[0] === dateString;
        });

        const suggestionItems = contentSuggestions.filter(item =>
            item.suggested_date && item.suggested_date.split('T')[0] === dateString
        );

        return { queue: queueItems, generated: generatedItems, suggestions: suggestionItems };
    };

    // Determine content badge color based on status
    const getStatusColor = (status) => {
        switch (status) {
            case 'completed':
                return 'bg-green-100 text-green-800';
            case 'pending_approval':
                return 'bg-yellow-100 text-yellow-800';
            case 'processing':
                return 'bg-blue-100 text-blue-800';
            case 'failed':
                return 'bg-red-100 text-red-800';
            case 'rejected':
                return 'bg-gray-100 text-gray-800';
            default:
                return 'bg-purple-100 text-purple-800';
        }
    };

    // Determine content icon based on post type
    const getContentTypeIcon = (type) => {
        switch (type) {
            case 'meme':
                return <MessageSquare size={14} />;
            case 'slideshow':
                return <Image size={14} />;
            case 'talking_actor':
                return <Video size={14} />;
            default:
                return <Calendar size={14} />;
        }
    };

    // Handle day selection
    const handleDayClick = (day) => {
        setSelectedDate(day.date);
    };

    // Handle content selection
    const handleContentClick = (content, type) => {
        setSelectedContent({ ...content, type });
    };

    // Handle content approval
    const handleApproveContent = async (id) => {
        try {
            const response = await fetch('/api/content/queue/' + id + '/approve', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ userId }),
            });

            if (!response.ok) {
                throw new Error('Failed to approve content');
            }

            // Refresh content data
            fetchContentData(userId);

            // Close the detail view
            setSelectedContent(null);
        } catch (error) {
            console.error('Error approving content:', error);
            setError('Failed to approve content. Please try again.');
        }
    };

    // Handle content rejection
    const handleRejectContent = async (id) => {
        try {
            const response = await fetch('/api/content/queue/' + id + '/reject', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ userId }),
            });

            if (!response.ok) {
                throw new Error('Failed to reject content');
            }

            // Refresh content data
            fetchContentData(userId);

            // Close the detail view
            setSelectedContent(null);
        } catch (error) {
            console.error('Error rejecting content:', error);
            setError('Failed to reject content. Please try again.');
        }
    };

    // Handle content regeneration
    const handleRegenerateContent = async (id) => {
        try {
            const response = await fetch('/api/content/queue/' + id + '/regenerate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ userId }),
            });

            if (!response.ok) {
                throw new Error('Failed to regenerate content');
            }

            // Refresh content data
            fetchContentData(userId);

            // Close the detail view
            setSelectedContent(null);
        } catch (error) {
            console.error('Error regenerating content:', error);
            setError('Failed to regenerate content. Please try again.');
        }
    };

    // Render content list for a specific date
    const renderDateContent = (date) => {
        if (!date) return null;

        const { queue, generated, suggestions } = getContentForDate(date);
        const hasContent = queue.length > 0 || generated.length > 0 || suggestions.length > 0;

        if (!hasContent) {
            return (
                <div className="p-4 text-center text-gray-500">
                    <p>No content scheduled for this date.</p>
                    <button
                        onClick={() => navigate('/automation/new')}
                        className="mt-2 text-purple-600 hover:text-purple-700 text-sm font-medium"
                    >
                        Set up an automation
                    </button>
                </div>
            );
        }

        return (
            <div className="divide-y divide-gray-100">
                {queue.map(item => (
                    <div
                        key={`queue-${item.id}`}
                        className="p-3 hover:bg-gray-50 cursor-pointer"
                        onClick={() => handleContentClick(item, 'queue')}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center">
                                {getContentTypeIcon(item.post_type)}
                                <span className="ml-1 text-sm font-medium">
                  {item.automations?.name || 'Automation'}
                </span>
                            </div>
                            <div className={`px-2 py-0.5 rounded-full text-xs ${getStatusColor(item.status)}`}>
                                {item.status === 'pending_approval' ? 'Needs Approval' :
                                    item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                            </div>
                        </div>
                        <p className="text-xs text-gray-500">
                            {item.post_type === 'meme' ? 'UGC-style Video' :
                                item.post_type === 'slideshow' ? 'B-Roll + Voiceover' : 'Talking Avatar'}
                        </p>
                    </div>
                ))}

                {generated.map(item => (
                    <div
                        key={`generated-${item.id}`}
                        className="p-3 hover:bg-gray-50 cursor-pointer"
                        onClick={() => handleContentClick(item, 'generated')}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center">
                                {getContentTypeIcon(item.content_type)}
                                <span className="ml-1 text-sm font-medium">
                  {item.automations?.name || 'Generated Content'}
                </span>
                            </div>
                            <div className="bg-green-100 text-green-800 px-2 py-0.5 rounded-full text-xs">
                                {item.is_published ? 'Published' : 'Ready'}
                            </div>
                        </div>
                        <p className="text-xs text-gray-500">
                            {item.content_type === 'meme' ? 'UGC-style Video' :
                                item.content_type === 'slideshow' ? 'B-Roll + Voiceover' : 'Talking Avatar'}
                        </p>
                    </div>
                ))}

                {suggestions.map(item => (
                    <div
                        key={`suggestion-${item.id}`}
                        className="p-3 hover:bg-gray-50 cursor-pointer"
                        onClick={() => handleContentClick(item, 'suggestion')}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center">
                                {getContentTypeIcon(item.content_type)}
                                <span className="ml-1 text-sm font-medium">{item.title}</span>
                            </div>
                            <div className="bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full text-xs">
                                Suggestion
                            </div>
                        </div>
                        <p className="text-xs text-gray-500">
                            {item.content_type === 'meme' ? 'UGC-style Video' :
                                item.content_type === 'slideshow' ? 'B-Roll + Voiceover' : 'Talking Avatar'}
                        </p>
                    </div>
                ))}
            </div>
        );
    };

    // Render calendar view
    const renderCalendarView = () => {
        const days = generateCalendarDays();

        return (
            <div className="bg-white rounded-lg shadow overflow-hidden">
                {/* Calendar header */}
                <div className="px-6 py-4 bg-gray-50 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900">
                            {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
                        </h2>
                        <p className="text-sm text-gray-500">Content Calendar</p>
                    </div>
                    <div className="flex space-x-2">
                        <button
                            onClick={previousMonth}
                            className="p-2 rounded-full hover:bg-gray-200"
                        >
                            <ChevronLeft size={20} className="text-gray-600" />
                        </button>
                        <button
                            onClick={() => setCurrentDate(new Date())}
                            className="p-2 rounded-full hover:bg-gray-200"
                        >
                            <Calendar size={20} className="text-gray-600" />
                        </button>
                        <button
                            onClick={nextMonth}
                            className="p-2 rounded-full hover:bg-gray-200"
                        >
                            <ChevronRight size={20} className="text-gray-600" />
                        </button>
                    </div>
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 border-b border-gray-200">
                    {DAYS.map(day => (
                        <div key={day} className="py-2 text-center text-sm font-medium text-gray-500">
                            {day}
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-7 grid-rows-6 gap-px bg-gray-200">
                    {days.map((day, index) => {
                        const dateContent = getContentForDate(day.date);
                        const hasContent = dateContent.queue.length > 0 ||
                            dateContent.generated.length > 0 ||
                            dateContent.suggestions.length > 0;

                        const isSelected = selectedDate &&
                            selectedDate.getDate() === day.date.getDate() &&
                            selectedDate.getMonth() === day.date.getMonth() &&
                            selectedDate.getFullYear() === day.date.getFullYear();

                        return (
                            <div
                                key={index}
                                onClick={() => handleDayClick(day)}
                                className={`min-h-24 bg-white p-1 ${day.isCurrentMonth ? '' : 'bg-gray-50'} 
                          ${day.isToday ? 'bg-purple-50' : ''} 
                          ${isSelected ? 'ring-2 ring-purple-600' : ''}
                          hover:bg-purple-50 cursor-pointer`}
                            >
                                <div className={`text-right ${day.isCurrentMonth ? 'text-gray-900' : 'text-gray-400'} 
                                ${day.isToday ? 'font-semibold' : ''}`}>
                                    {day.day}
                                </div>

                                {/* Content indicators */}
                                {hasContent && (
                                    <div className="mt-1 flex flex-wrap gap-1">
                                        {dateContent.queue.length > 0 && (
                                            <div className="w-full">
                                                <div className="flex items-center justify-between">
                                                    <div className="text-xs bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">
                                                        {dateContent.queue.length} Queued
                                                    </div>

                                                    {/* Show approval badge if needed */}
                                                    {dateContent.queue.some(item => item.status === 'pending_approval') && (
                                                        <div className="text-xs bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded">
                                                            Needs Approval
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {dateContent.generated.length > 0 && (
                                            <div className="text-xs bg-green-100 text-green-800 px-1.5 py-0.5 rounded">
                                                {dateContent.generated.length} Ready
                                            </div>
                                        )}

                                        {dateContent.suggestions.length > 0 && (
                                            <div className="text-xs bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded">
                                                {dateContent.suggestions.length} Ideas
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    // Render content detail view
    const renderContentDetail = () => {
        if (!selectedContent) return null;

        // Different rendering based on content type
        if (selectedContent.type === 'queue') {
            return (
                <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <h3 className="text-lg font-semibold text-gray-900">
                                {selectedContent.automations?.name || 'Content'}
                            </h3>
                            <p className="text-sm text-gray-500">
                                {selectedContent.post_type === 'meme' ? 'UGC-style Video' :
                                    selectedContent.post_type === 'slideshow' ? 'B-Roll + Voiceover' : 'Talking Avatar'}
                            </p>
                        </div>
                        <div className={`px-2.5 py-1 rounded-full text-xs ${getStatusColor(selectedContent.status)}`}>
                            {selectedContent.status === 'pending_approval' ? 'Needs Approval' :
                                selectedContent.status.charAt(0).toUpperCase() + selectedContent.status.slice(1)}
                        </div>
                    </div>

                    {selectedContent.video_url && (
                        <div className="mb-4">
                            <video
                                src={selectedContent.video_url}
                                controls
                                className="w-full rounded-lg border border-gray-200"
                                style={{ maxHeight: '400px' }}
                            />
                        </div>
                    )}

                    <div className="mb-4">
                        <h4 className="text-sm font-medium text-gray-700 mb-1">Details</h4>
                        <div className="bg-gray-50 p-3 rounded-lg">
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                <div>
                                    <span className="text-gray-500">Scheduled:</span>
                                    <span className="ml-1 font-medium">
                    {new Date(selectedContent.scheduled_date).toLocaleDateString()}
                  </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Style:</span>
                                    <span className="ml-1 font-medium">
                    {selectedContent.post_style}
                  </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Account:</span>
                                    <span className="ml-1 font-medium">
                    {selectedContent.automations?.account_name || 'N/A'}
                  </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Platform:</span>
                                    <span className="ml-1 font-medium">
                    {selectedContent.automations?.account_type || 'N/A'}
                  </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Show error message if any */}
                    {selectedContent.error_message && (
                        <div className="mb-4 bg-red-50 border border-red-200 p-3 rounded-lg">
                            <h4 className="text-sm font-medium text-red-800 mb-1">Error</h4>
                            <p className="text-sm text-red-700">{selectedContent.error_message}</p>
                        </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex space-x-2">
                        {selectedContent.status === 'pending_approval' && (
                            <>
                                <button
                                    onClick={() => handleApproveContent(selectedContent.id)}
                                    className="flex-1 bg-green-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-green-700"
                                >
                                    Approve
                                </button>
                                <button
                                    onClick={() => handleRejectContent(selectedContent.id)}
                                    className="flex-1 bg-red-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-red-700"
                                >
                                    Reject
                                </button>
                            </>
                        )}

                        {(selectedContent.status === 'failed' || selectedContent.status === 'rejected') && (
                            <button
                                onClick={() => handleRegenerateContent(selectedContent.id)}
                                className="flex-1 bg-purple-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-purple-700"
                            >
                                Regenerate
                            </button>
                        )}

                        <button
                            onClick={() => setSelectedContent(null)}
                            className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-lg font-medium hover:bg-gray-300"
                        >
                            Close
                        </button>
                    </div>
                </div>
            );
        } else if (selectedContent.type === 'generated') {
            return (
                <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <h3 className="text-lg font-semibold text-gray-900">
                                {selectedContent.automations?.name || 'Generated Content'}
                            </h3>
                            <p className="text-sm text-gray-500">
                                {selectedContent.content_type === 'meme' ? 'UGC-style Video' :
                                    selectedContent.content_type === 'slideshow' ? 'B-Roll + Voiceover' : 'Talking Avatar'}
                            </p>
                        </div>
                        <div className="bg-green-100 text-green-800 px-2.5 py-1 rounded-full text-xs">
                            {selectedContent.is_published ? 'Published' : 'Ready'}
                        </div>
                    </div>

                    {selectedContent.video_url && (
                        <div className="mb-4">
                            <video
                                src={selectedContent.video_url}
                                controls
                                className="w-full rounded-lg border border-gray-200"
                                style={{ maxHeight: '400px' }}
                            />
                        </div>
                    )}

                    <div className="mb-4">
                        <h4 className="text-sm font-medium text-gray-700 mb-1">Details</h4>
                        <div className="bg-gray-50 p-3 rounded-lg">
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                <div>
                                    <span className="text-gray-500">Created:</span>
                                    <span className="ml-1 font-medium">
                    {new Date(selectedContent.created_at).toLocaleDateString()}
                  </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Type:</span>
                                    <span className="ml-1 font-medium">
                    {selectedContent.content_type}
                  </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Account:</span>
                                    <span className="ml-1 font-medium">
                    {selectedContent.automations?.account_name || 'N/A'}
                  </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Platform:</span>
                                    <span className="ml-1 font-medium">
                    {selectedContent.automations?.account_type || 'N/A'}
                  </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex space-x-2">
                        <button
                            onClick={() => window.open(selectedContent.video_url, '_blank')}
                            className="flex-1 bg-purple-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-purple-700"
                            disabled={!selectedContent.video_url}
                        >
                            Download
                        </button>
                        <button
                            onClick={() => setSelectedContent(null)}
                            className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-lg font-medium hover:bg-gray-300"
                        >
                            Close
                        </button>
                    </div>
                </div>
            );
        } else if (selectedContent.type === 'suggestion') {
            return (
                <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <h3 className="text-lg font-semibold text-gray-900">{selectedContent.title}</h3>
                            <p className="text-sm text-gray-500">Content Suggestion</p>
                        </div>
                        <div className="bg-purple-100 text-purple-800 px-2.5 py-1 rounded-full text-xs">
                            Suggestion
                        </div>
                    </div>

                    <div className="mb-4">
                        <h4 className="text-sm font-medium text-gray-700 mb-1">Details</h4>
                        <div className="bg-gray-50 p-3 rounded-lg">
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                <div>
                                    <span className="text-gray-500">Date:</span>
                                    <span className="ml-1 font-medium">
                    {new Date(selectedContent.suggested_date).toLocaleDateString()}
                  </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Type:</span>
                                    <span className="ml-1 font-medium">
                    {selectedContent.content_type === 'meme' ? 'UGC-style Video' :
                        selectedContent.content_type === 'slideshow' ? 'B-Roll + Voiceover' : 'Talking Avatar'}
                  </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Style:</span>
                                    <span className="ml-1 font-medium">
                    {selectedContent.content_style}
                  </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {selectedContent.description && (
                        <div className="mb-4">
                            <h4 className="text-sm font-medium text-gray-700 mb-1">Description</h4>
                            <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
                                {selectedContent.description}
                            </p>
                        </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex space-x-2">
                        <button
                            onClick={() => navigate('/automation/new')}
                            className="flex-1 bg-purple-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-purple-700"
                        >
                            Create Content
                        </button>
                        <button
                            onClick={() => setSelectedContent(null)}
                            className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-lg font-medium hover:bg-gray-300"
                        >
                            Close
                        </button>
                    </div>
                </div>
            );
        }

        return null;
    };

    // Main component render
    return (
        <div className="flex h-screen bg-gray-50">
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                <Header />

                <main className="flex-1 overflow-y-auto py-6">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        {/* Breadcrumb */}
                        <div className="flex items-center text-sm text-gray-500 mb-6">
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="flex items-center hover:text-purple-600"
                            >
                                <Home size={16} className="mr-1" />
                                Dashboard
                            </button>
                            <ChevronRight size={16} className="mx-2" />
                            <span className="text-gray-900">Content Calendar</span>
                        </div>

                        {/* Header */}
                        <div className="mb-6 flex justify-between items-center">
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">Content Calendar</h1>
                                <p className="text-gray-500 mt-1">
                                    Plan, schedule, and manage your automated content
                                </p>
                            </div>

                            <div className="flex space-x-3">
                                <button
                                    onClick={() => setViewMode(viewMode === 'calendar' ? 'list' : 'calendar')}
                                    className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                                >
                                    {viewMode === 'calendar' ? (
                                        <>
                                            <MessageSquare size={16} className="mr-2" />
                                            List View
                                        </>
                                    ) : (
                                        <>
                                            <Calendar size={16} className="mr-2" />
                                            Calendar View
                                        </>
                                    )}
                                </button>

                                <button
                                    onClick={() => navigate('/automation/new')}
                                    className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700"
                                >
                                    <Plus size={16} className="mr-2" />
                                    Create Content
                                </button>
                            </div>
                        </div>

                        {/* Error message */}
                        {error && (
                            <div className="mb-6 bg-red-50 border border-red-200 text-red-800 rounded-lg p-4">
                                {error}
                            </div>
                        )}

                        {/* Content */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className={`${selectedDate || viewMode === 'list' ? 'md:col-span-2' : 'md:col-span-3'}`}>
                                {viewMode === 'calendar' ? (
                                    renderCalendarView()
                                ) : (
                                    <div className="bg-white rounded-lg shadow overflow-hidden">
                                        <div className="px-6 py-4 bg-gray-50 flex items-center justify-between">
                                            <div>
                                                <h2 className="text-lg font-semibold text-gray-900">Upcoming Content</h2>
                                                <p className="text-sm text-gray-500">All scheduled and generated content</p>
                                            </div>
                                            <div>
                                                <button
                                                    onClick={() => fetchContentData(userId)}
                                                    className="p-2 rounded-full hover:bg-gray-200"
                                                    title="Refresh content"
                                                >
                                                    <RefreshCw size={20} className="text-gray-600" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="divide-y divide-gray-100 max-h-[calc(100vh-300px)] overflow-y-auto">
                                            {loading ? (
                                                <div className="p-6 text-center">
                                                    <div className="animate-spin w-8 h-8 border-4 border-purple-200 rounded-full border-t-purple-600 mx-auto mb-4"></div>
                                                    <p className="text-gray-500">Loading content...</p>
                                                </div>
                                            ) : contentQueue.length === 0 && generatedContent.length === 0 ? (
                                                <div className="p-6 text-center">
                                                    <div className="bg-gray-100 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                                                        <Calendar size={24} className="text-gray-400" />
                                                    </div>
                                                    <h3 className="text-lg font-medium text-gray-800 mb-1">No content found</h3>
                                                    <p className="text-gray-500 mb-4">Start by setting up an automation</p>
                                                    <button
                                                        onClick={() => navigate('/automation/new')}
                                                        className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700"
                                                    >
                                                        <Plus size={16} className="mr-2" />
                                                        Create Automation
                                                    </button>
                                                </div>
                                            ) : (
                                                // Group content by date
                                                (() => {
                                                    // Create date-based grouping of all content
                                                    const allContent = [];

                                                    contentQueue.forEach(item => {
                                                        allContent.push({
                                                            ...item,
                                                            contentType: 'queue',
                                                            date: new Date(item.scheduled_date)
                                                        });
                                                    });

                                                    generatedContent.forEach(item => {
                                                        allContent.push({
                                                            ...item,
                                                            contentType: 'generated',
                                                            date: new Date(item.created_at)
                                                        });
                                                    });

                                                    // Sort by date (newest first)
                                                    allContent.sort((a, b) => b.date - a.date);

                                                    // Group by date string
                                                    const groupedContent = {};

                                                    allContent.forEach(item => {
                                                        const dateStr = item.date.toDateString();
                                                        if (!groupedContent[dateStr]) {
                                                            groupedContent[dateStr] = [];
                                                        }
                                                        groupedContent[dateStr].push(item);
                                                    });

                                                    // Render grouped content
                                                    return Object.entries(groupedContent).map(([dateStr, items]) => (
                                                        <div key={dateStr}>
                                                            <div className="px-4 py-2 bg-gray-50 border-t border-b border-gray-100">
                                                                <h3 className="text-sm font-medium text-gray-700">{dateStr}</h3>
                                                            </div>
                                                            <div className="divide-y divide-gray-100">
                                                                {items.map((item, idx) => (
                                                                    <div
                                                                        key={`${item.contentType}-${item.id}-${idx}`}
                                                                        className="p-3 hover:bg-gray-50 cursor-pointer"
                                                                        onClick={() => handleContentClick(item, item.contentType)}
                                                                    >
                                                                        <div className="flex items-center justify-between mb-1">
                                                                            <div className="flex items-center">
                                                                                {getContentTypeIcon(item.post_type || item.content_type)}
                                                                                <span className="ml-1 text-sm font-medium">
                                          {item.automations?.name || 'Content'}
                                        </span>
                                                                            </div>
                                                                            {item.contentType === 'queue' ? (
                                                                                <div className={`px-2 py-0.5 rounded-full text-xs ${getStatusColor(item.status)}`}>
                                                                                    {item.status === 'pending_approval' ? 'Needs Approval' :
                                                                                        item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                                                                                </div>
                                                                            ) : (
                                                                                <div className="bg-green-100 text-green-800 px-2 py-0.5 rounded-full text-xs">
                                                                                    {item.is_published ? 'Published' : 'Ready'}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                        <p className="text-xs text-gray-500">
                                                                            {(item.post_type || item.content_type) === 'meme' ? 'UGC-style Video' :
                                                                                (item.post_type || item.content_type) === 'slideshow' ? 'B-Roll + Voiceover' : 'Talking Avatar'}
                                                                        </p>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    ));
                                                })()
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Right sidebar for selected date content or content detail */}
                            {(selectedDate || selectedContent) && (
                                <div className="md:col-span-1">
                                    {selectedContent ? (
                                        renderContentDetail()
                                    ) : (
                                        <div className="bg-white rounded-lg shadow overflow-hidden">
                                            <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                                                <h3 className="text-md font-medium text-gray-800">
                                                    {selectedDate.toDateString()}
                                                </h3>
                                            </div>
                                            {renderDateContent(selectedDate)}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
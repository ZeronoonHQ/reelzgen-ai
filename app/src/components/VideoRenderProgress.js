// src/components/VideoRenderProgress.jsx
import React, { useState, useEffect } from 'react';
import { Progress } from '@/components/ui/progress';
import { Loader2 } from 'lucide-react';
import supabase from '../../utils/supabase.js';

const statusMessages = {
    processing: 'Waiting to start...',
    rendering: 'Rendering your video...',
    completed: 'Video is ready!',
    failed: 'Rendering failed',
};

const VideoRenderProgress = ({ videoId }) => {
    const [status, setStatus] = useState('processing');
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Initial status fetch
        fetchVideoStatus();

        // Set up polling for status updates
        const interval = setInterval(fetchVideoStatus, 10000);
        return () => clearInterval(interval);
    }, [videoId]);

    const fetchVideoStatus = async () => {
        try {
            setLoading(true);

            // Fetch from our database
            const { data, error } = await supabase
                .from('ugc_videos')
                .select('status, error_message, remotion_render_id')
                .eq('id', videoId)
                .single();

            if (error) {
                console.error('Error fetching video status:', error);
                return;
            }

            setStatus(data.status);
            setError(data.error_message);

            // If video is rendering, fetch progress from API
            if (data.status === 'rendering' && data.remotion_render_id) {
                await fetchRenderProgress(data.remotion_render_id);
            } else {
                // Set progress based on status
                if (data.status === 'completed') {
                    setProgress(100);
                } else if (data.status === 'processing') {
                    setProgress(10);
                } else if (data.status === 'failed') {
                    setProgress(0);
                }
            }
        } catch (err) {
            console.error('Error in progress component:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchRenderProgress = async (renderId) => {
        try {
            const response = await fetch(`/api/render-progress?id=${renderId}`);
            const data = await response.json();

            if (data.success) {
                setProgress(Math.round(data.progress * 100));
            }
        } catch (err) {
            console.error('Error fetching render progress:', err);
        }
    };

    const getStatusColor = () => {
        switch (status) {
            case 'completed':
                return 'bg-green-500';
            case 'failed':
                return 'bg-red-500';
            default:
                return 'bg-blue-500';
        }
    };

    if (loading && !status) {
        return (
            <div className="flex items-center justify-center p-4">
                <Loader2 className="h-5 w-5 animate-spin text-gray-500" />
            </div>
        );
    }

    return (
        <div className="w-full space-y-2">
            <div className="flex justify-between items-center">
        <span className="text-sm font-medium">
          {statusMessages[status] || 'Processing...'}
        </span>
                <span className="text-xs text-gray-500">{progress}%</span>
            </div>

            <Progress value={progress} className={`h-2 ${getStatusColor()}`} />

            {error && (
                <p className="text-xs text-red-500 mt-1">
                    Error: {error}
                </p>
            )}
        </div>
    );
};

export default VideoRenderProgress;
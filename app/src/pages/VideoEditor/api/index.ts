// src/client/api/index.ts
import axios from 'axios';
import { Track } from '../types';
import { API_URL } from '@/config';

// Create axios instance with base URL
const api = axios.create({
    baseURL: `${API_URL}/`,
    headers: {
        'Content-Type': 'application/json'
    }
});

// Types
export interface RenderStartResponse {
    renderId: string;
    message: string;
}

export interface RenderProgressResponse {
    renderId: string;
    status: 'processing' | 'completed' | 'failed';
    progress: number;
    outputUrl: string | null;
    error?: string[];
}

export interface MediaUploadResponse {
    url: string;
    type: 'video' | 'audio' | 'image';
    name: string;
    size: number;
}

export interface MediaItem {
    id: string;
    name: string;
    type: string;
    url: string;
    thumbnail: string;
    uploadDate: string;
}

export interface MediaListResponse {
    media: MediaItem[];
}

// API methods
export const renderApi = {
    /**
     * Start a new render job
     */
    startRender: async (tracks: Track[]): Promise<RenderStartResponse> => {
        const response = await api.post('/render/start', {
            timelineData: { tracks }
        });
        return response.data;
    },

    /**
     * Check render progress
     */
    checkProgress: async (renderId: string): Promise<RenderProgressResponse> => {
        const response = await api.get(`/render/progress/${renderId}`);
        return response.data;
    },

    /**
     * Get all render jobs
     */
    getRenderJobs: async () => {
        const response = await api.get('/render/jobs');
        return response.data;
    }
};

export const mediaApi = {
    /**
     * Upload a media file
     */
    uploadMedia: async (file: File): Promise<MediaUploadResponse> => {
        const formData = new FormData();
        formData.append('file', file);

        const response = await api.post('/media/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            },
            onUploadProgress: (progressEvent) => {
                // You can use this to track upload progress if needed
                const percentCompleted = Math.round(
                    (progressEvent.loaded * 100) / (progressEvent.total || 100)
                );
                console.log(`Upload progress: ${percentCompleted}%`);
            }
        });

        return response.data;
    },

    /**
     * Get list of media files
     */
    getMediaList: async (): Promise<MediaListResponse> => {
        const response = await api.get('/media/list');
        return response.data;
    }
};

export default {
    render: renderApi,
    media: mediaApi
};
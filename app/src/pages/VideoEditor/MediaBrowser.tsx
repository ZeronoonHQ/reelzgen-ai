import React, { useState, useEffect } from 'react';
import { mediaApi, MediaItem } from './api/index.ts';
import supabase from '../../../utils/supabase.ts';
import './MediaBrowser.css';

interface MediaBrowserProps {
    onSelectMedia: (url: string, type: 'video' | 'audio' | 'image') => void;
}

type MediaTab = 'library' | 'reelzgen' | 'ugc' | 'narrated';

interface VideoData {
    id: string;
    title: string;
    url: string | null;
    video_url?: string | null;
    output_url?: string | null;
    thumbnail_url: string | null;
    status: string;
    created_at: string;
}

export const MediaBrowser: React.FC<MediaBrowserProps> = ({ onSelectMedia }) => {
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState<'all' | 'video' | 'audio' | 'image'>('all');
    const [currentTab, setCurrentTab] = useState<MediaTab>('library');

    // States for different video types
    const [reelzgenVideos, setReelzgenVideos] = useState<VideoData[]>([]);
    const [ugcVideos, setUgcVideos] = useState<VideoData[]>([]);
    const [narratedVideos, setNarratedVideos] = useState<VideoData[]>([]);
    const [loadingVideos, setLoadingVideos] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Fetch media items when component mounts or tab changes
    useEffect(() => {
        if (currentTab === 'library') {
            fetchMediaItems();
        } else if (currentTab === 'reelzgen') {
            fetchReelzgenVideos();
        } else if (currentTab === 'ugc') {
            fetchUgcVideos();
        } else if (currentTab === 'narrated') {
            fetchNarratedVideos();
        }
    }, [currentTab]);

    // Fetch media items from API
    const fetchMediaItems = async () => {
        try {
            setLoading(true);
            setError(null);
            const { media } = await mediaApi.getMediaList();
            setMediaItems(media);
        } catch (error) {
            console.error('Failed to fetch media items:', error);
            setError('Failed to load media library items. Please try again later.');
        } finally {
            setLoading(false);
        }
    };

    // Fetch Reelzgen videos from Supabase directly
    const fetchReelzgenVideos = async () => {
        try {
            setLoadingVideos(true);
            setError(null);

            // Fetch completed videos that haven't been deleted
            const { data, error: supabaseError } = await supabase
                .from('videos')
                .select('id, title, url, thumbnail_url, status, created_at')
                .order('created_at', { ascending: false });

            if (supabaseError) {
                console.error('Failed to fetch Reelzgen videos:', supabaseError.message);
                setError('Failed to load videos. Please try again later.');
                return;
            }

            setReelzgenVideos(data || []);
        } catch (error) {
            console.error('Failed to fetch Reelzgen videos:', error);
            setError('Failed to load videos. Please try again later.');
        } finally {
            setLoadingVideos(false);
        }
    };

    // Fetch UGC videos from Supabase directly
    const fetchUgcVideos = async () => {
        try {
            setLoadingVideos(true);
            setError(null);

            const { data, error: supabaseError } = await supabase
                .from('ugc_videos')
                .select('id, output_url, thumbnail_url, status, created_at')
                .order('created_at', { ascending: false });

            if (supabaseError) {
                console.error('Failed to fetch UGC videos:', supabaseError.message);
                setError('Failed to load UGC videos. Please try again later.');
                return;
            }

            // Map the data to match our VideoData interface
            const formattedData = data?.map(item => ({
                ...item,
                url: item.video_url // Ensure url field is populated for consistent handling
            })) || [];

            setUgcVideos(formattedData);
        } catch (error) {
            console.error('Failed to fetch UGC videos:', error);
            setError('Failed to load UGC videos. Please try again later.');
        } finally {
            setLoadingVideos(false);
        }
    };

    // Fetch Narrated Slideshows from Supabase directly
    const fetchNarratedVideos = async () => {
        try {
            setLoadingVideos(true);
            setError(null);

            const { data, error: supabaseError } = await supabase
                .from('narrated_slideshows')
                .select('id, title, output_url, avatar_url, status, created_at')
                .order('created_at', { ascending: false });

            if (supabaseError) {
                console.error('Failed to fetch Narrated Slideshows:', supabaseError.message);
                setError('Failed to load narrated slideshows. Please try again later.');
                return;
            }

            const formattedData = data?.map(item => ({
                ...item,
                url: item.output_url,
                thumbnail_url: item.avatar_url // Manually assign alias here
            })) || [];

            setNarratedVideos(formattedData);
        } catch (error) {
            console.error('Failed to fetch Narrated Slideshows:', error);
            setError('Failed to load narrated slideshows. Please try again later.');
        } finally {
            setLoadingVideos(false);
        }
    };

    // Handle file upload
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            setUploading(true);
            setUploadProgress(0);
            setError(null);

            // Create XMLHttpRequest for upload progress
            const xhr = new XMLHttpRequest();
            xhr.upload.addEventListener('progress', (event) => {
                if (event.lengthComputable) {
                    const progress = Math.round((event.loaded / event.total) * 100);
                    setUploadProgress(progress);
                }
            });

            // Use the API client for the actual upload
            const mediaData = await mediaApi.uploadMedia(file);

            // Add the new item to the list
            setMediaItems(prev => [
                {
                    id: String(Date.now()),
                    name: file.name,
                    type: mediaData.type,
                    url: mediaData.url,
                    thumbnail: mediaData.type === 'image' ? mediaData.url : `https://via.placeholder.com/100x56?text=${mediaData.type}`,
                    uploadDate: new Date().toISOString()
                },
                ...prev
            ]);

            // Select the newly uploaded media
            onSelectMedia(mediaData.url, mediaData.type);

        } catch (error) {
            console.error('Upload failed:', error);
            setError('Failed to upload file. Please try again.');
            alert('Failed to upload file: ' + (error instanceof Error ? error.message : 'Unknown error'));
        } finally {
            setUploading(false);
            setUploadProgress(0);
        }
    };

    // Handle video selection with proper URL handling based on video type
    const handleVideoSelect = (videoData: VideoData, type: 'video' | 'audio' | 'image' = 'video') => {
        // Determine the correct URL based on which field is available
        let url = videoData.url;


        if (!url) {
            if (videoData.video_url) {
                url = videoData.video_url;
            } else if (videoData.output_url) {
                url = videoData.output_url;
            } else {
                console.log(url)
                console.log(videoData)
                console.error('No valid URL found for this video');
                setError('This video does not have a valid URL.');
                return;
            }
        }

        if (url) {
            onSelectMedia(url, type);
        }
    };

    // Filter media items
    const filteredItems = mediaItems.filter(item =>
        filter === 'all' || item.type === filter
    );

    // Render the content based on current tab
    const renderTabContent = () => {
        if (currentTab === 'library') {
            return (
                <>
                    <div className="upload-section">
                        <label className="upload-button">
                            {uploading ? `Uploading ${uploadProgress}%` : 'Upload New Media'}
                            <input
                                type="file"
                                onChange={handleFileUpload}
                                accept="video/*,audio/*,image/*"
                                disabled={uploading}
                                hidden
                            />
                        </label>

                        {uploading && (
                            <div className="upload-progress">
                                <div
                                    className="progress-bar"
                                    style={{ width: `${uploadProgress}%` }}
                                ></div>
                            </div>
                        )}
                    </div>

                    <div className="filter-tabs">
                        <button
                            className={filter === 'all' ? 'active' : ''}
                            onClick={() => setFilter('all')}
                        >
                            All
                        </button>
                        <button
                            className={filter === 'video' ? 'active' : ''}
                            onClick={() => setFilter('video')}
                        >
                            Videos
                        </button>
                        <button
                            className={filter === 'audio' ? 'active' : ''}
                            onClick={() => setFilter('audio')}
                        >
                            Audio
                        </button>
                        <button
                            className={filter === 'image' ? 'active' : ''}
                            onClick={() => setFilter('image')}
                        >
                            Images
                        </button>
                    </div>

                    <div className="media-grid">
                        {loading ? (
                            <div className="loading-message">Loading media...</div>
                        ) : error ? (
                            <div className="error-message">{error}</div>
                        ) : filteredItems.length > 0 ? (
                            filteredItems.map(item => (
                                <div
                                    key={item.id}
                                    className="media-item"
                                    onClick={() => onSelectMedia(item.url, item.type as 'video' | 'audio' | 'image')}
                                >
                                    <div className="media-thumbnail">
                                        <img src={item.thumbnail} alt={item.name} />
                                        <div className="media-type">{item.type}</div>
                                    </div>
                                    <div className="media-name">{item.name}</div>
                                </div>
                            ))
                        ) : (
                            <div className="empty-message">
                                No media items found. Upload some media to get started.
                            </div>
                        )}
                    </div>
                </>
            );
        } else {
            // For reelzgen, ugc, and narrated tabs
            let videos: VideoData[] = [];

            if (currentTab === 'reelzgen') {
                videos = reelzgenVideos;
            } else if (currentTab === 'ugc') {
                videos = ugcVideos;
            } else if (currentTab === 'narrated') {
                videos = narratedVideos;
            }

            return (
                <div className="video-collection">
                    <div className="media-grid">
                        {loadingVideos ? (
                            <div className="loading-message">Loading videos...</div>
                        ) : error ? (
                            <div className="error-message">{error}</div>
                        ) : videos.length > 0 ? (
                            videos.map(video => (
                                <div
                                    key={video.id}
                                    className="media-item"
                                    onClick={() => handleVideoSelect(video)}
                                >
                                    <div className="media-thumbnail">
                                        <img src={video.thumbnail_url || `https://via.placeholder.com/100x56?text=Video`} alt={video.title} />
                                        <div className="media-type">video</div>
                                        {video.status !== 'completed' && (
                                            <div className="media-status">{video.status}</div>
                                        )}
                                    </div>
                                    <div className="media-name">{video.title || 'Untitled Video'}</div>
                                </div>
                            ))
                        ) : (
                            <div className="empty-message">
                                No videos found in this category.
                            </div>
                        )}
                    </div>
                </div>
            );
        }
    };

    return (
        <div className="media-browser">
            <h3>Media Library</h3>

            <div className="media-tabs">
                <button
                    className={`tab-button ${currentTab === 'library' ? 'active' : ''}`}
                    onClick={() => setCurrentTab('library')}
                >
                    Media Library
                </button>
                <button
                    className={`tab-button ${currentTab === 'reelzgen' ? 'active' : ''}`}
                    onClick={() => setCurrentTab('reelzgen')}
                >
                    Videos
                </button>
                <button
                    className={`tab-button ${currentTab === 'ugc' ? 'active' : ''}`}
                    onClick={() => setCurrentTab('ugc')}
                >
                    UGC
                </button>
                <button
                    className={`tab-button ${currentTab === 'narrated' ? 'active' : ''}`}
                    onClick={() => setCurrentTab('narrated')}
                >
                    Slideshows
                </button>
            </div>

            <div className="media-content">
                {renderTabContent()}
            </div>
        </div>
    );
};
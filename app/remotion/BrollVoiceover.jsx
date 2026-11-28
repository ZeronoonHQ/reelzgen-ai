// src/remotion/compositions/BrollVoiceover.jsx
import { useCallback, useEffect, useState } from 'react';
import {
    AbsoluteFill,
    Audio,
    Img,
    useCurrentFrame,
    useVideoConfig,
    OffthreadVideo,
    Sequence,
    staticFile,
    delayRender,
    continueRender,
} from 'remotion';

// Helper function to get proper media URL based on environment
const getMediaUrl = (url) => {
    // If URL is already an S3 URL, return it directly
    if (url.includes('amazonaws.com') || url.includes('s3.')) {
        return url;
    }

    // For local development (if needed)
    if (process.env.NODE_ENV === 'development' && !url.startsWith('http')) {
        return url;
    }

    // Ensure proper URL format
    return url;
};

export const BrollVoiceover = ({ broll }) => {
    const frame = useCurrentFrame();
    const { fps, durationInFrames, width, height } = useVideoConfig();
    const [handle] = useState(() => delayRender("Loading media files"));
    const [videoMetadata, setVideoMetadata] = useState(null);
    const [audioMetadata, setAudioMetadata] = useState(null);
    const [videoError, setVideoError] = useState(null);
    const [audioError, setAudioError] = useState(null);

    // Safety mechanism to prevent infinite waiting
    useEffect(() => {
        const timeoutId = setTimeout(() => {
            continueRender(handle);
            console.log('Media loading timed out, continuing render anyway');
        }, 25000); // Set a timeout slightly less than Remotion's 30s default

        return () => clearTimeout(timeoutId);
    }, [handle]);

    // Handle video loaded event
    const onVideoLoaded = useCallback(() => {
        console.log('Video loaded successfully');
        setVideoMetadata({
            loaded: true,
        });
    }, []);

    // Handle video error
    const onVideoError = useCallback((error) => {
        console.error('Video loading error:', error);
        setVideoError(error);
        // Continue render even if video fails to load
        continueRender(handle);
    }, [handle]);

    // Handle audio loaded event
    const onAudioLoaded = useCallback(() => {
        console.log('Audio loaded successfully');
        setAudioMetadata({
            loaded: true,
        });
    }, []);

    // Handle audio error
    const onAudioError = useCallback((error) => {
        console.error('Audio loading error:', error);
        setAudioError(error);
        // Continue render even if audio fails to load
        continueRender(handle);
    }, [handle]);

    // Continue render once we have both metadata or an error
    useEffect(() => {
        if ((videoMetadata?.loaded || videoError) &&
            (!broll.audioUrl || audioMetadata?.loaded || audioError)) {
            continueRender(handle);
            console.log('All media loaded or errored, continuing render');
        }
    }, [handle, videoMetadata, audioMetadata, videoError, audioError, broll.audioUrl]);

    // Get proper URLs
    const videoUrl = getMediaUrl(broll.videoUrl);
    const audioUrl = broll.audioUrl ? getMediaUrl(broll.audioUrl) : null;

    return (
        <AbsoluteFill>
            {/* The video as the base layer using OffthreadVideo */}
            <OffthreadVideo
                src={videoUrl}
                style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                }}
                crossOrigin="anonymous"
                onLoad={onVideoLoaded}
                onError={onVideoError}
                muted
                // Important: For S3 videos, we need to specify these attributes
                playsInline
                preload="auto"
            />

            {/* Add the audio on top */}
            {audioUrl && (
                <Audio
                    src={audioUrl}
                    onLoad={onAudioLoaded}
                    onError={onAudioError}
                    crossOrigin="anonymous"
                    volume={1}
                />
            )}

            {/* If you want to add a caption/subtitle overlay */}
            {broll.showCaption && (
                <div
                    style={{
                        position: 'absolute',
                        bottom: 50,
                        left: 0,
                        right: 0,
                        textAlign: 'center',
                        backgroundColor: 'rgba(0, 0, 0, 0.5)',
                        color: 'white',
                        padding: '10px 20px',
                        fontSize: 24,
                        fontFamily: 'Arial, sans-serif',
                    }}
                >
                    {broll.script}
                </div>
            )}
        </AbsoluteFill>
    );
};
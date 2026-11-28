// src/remotion/SlideshowComposition.jsx
import React, { useEffect, useState } from 'react';
import {
    AbsoluteFill,
    Audio,
    Img,
    Sequence,
    interpolate,
    useCurrentFrame,
    useVideoConfig,
    Easing,
    delayRender,
    continueRender
} from 'remotion';
import ChromaKeyAvatar from './ChromaKeyAvatar';

const fontFamily = 'sans-serif';

// Caption component with TikTok style (bold text with border/shadow) positioned in the middle
const Caption = ({ text, showDuration }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();

    // Timing for fade effects (in frames)
    const fadeInDuration = fps * 0.5; // 0.5 seconds
    const fadeOutDuration = fps * 0.5; // 0.5 seconds
    const showFrames = showDuration * fps;

    // Calculate opacity based on frame
    const opacity = interpolate(
        frame,
        [0, fadeInDuration, showFrames - fadeOutDuration, showFrames],
        [0, 1, 1, 0],
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        }
    );

    // Add a slight upward animation
    const translateY = interpolate(
        frame,
        [0, fadeInDuration],
        [10, 0],
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.out(Easing.ease),
        }
    );

    return (
        <div
            style={{
                position: 'absolute',
                top: '30%', // Center vertically
                left: 0,
                right: 0,
                transform: `translateY(${translateY - 50}px)`, // Adjust for animation while keeping centered
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                opacity,
            }}
        >
            <div
                style={{
                    color: 'white',
                    fontSize: 36,
                    fontFamily,
                    fontWeight: 800, // Extra bold for TikTok style
                    textAlign: 'center',
                    padding: '0 20px',
                    textShadow: `-2px -2px 0 #000, 
                                 2px -2px 0 #000, 
                                 -2px 2px 0 #000, 
                                 2px 2px 0 #000,
                                 0px 3px 6px rgba(0,0,0,0.8)`, // Text border/shadow for visibility
                    maxWidth: '90%',
                    lineHeight: 1.2,
                    letterSpacing: '0.5px',
                }}
            >
                {text}
            </div>
        </div>
    );
};

// Image Transition component
const ImageTransition = ({ src, duration }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();
    const totalFrames = duration * fps;
    const [imgError, setImgError] = useState(false);
    const [handle] = useState(() => delayRender());
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        if (loaded || imgError) {
            continueRender(handle);
        }

        // Timeout fallback
        const timeout = setTimeout(() => {
            if (!loaded && !imgError) {
                setImgError(true);
                continueRender(handle);
            }
        }, 5000);

        return () => clearTimeout(timeout);
    }, [loaded, imgError, handle]);

    // Zoom effect
    const scale = interpolate(
        frame,
        [0, totalFrames],
        [1, 1.05],
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        }
    );

    // Fade in effect
    const opacity = interpolate(
        frame,
        [0, fps * 0.5],
        [0, 1],
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        }
    );

    // If image failed to load, show a fallback
    if (imgError) {
        return (
            <div style={{
                width: '100%',
                height: '100%',
                position: 'absolute',
                overflow: 'hidden',
                backgroundColor: '#2a2a2a',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                color: 'white',
                fontSize: 24,
                opacity
            }}>
                <div style={{ textAlign: 'center', padding: 20 }}>
                    <div style={{ fontSize: 40, marginBottom: 20 }}>📷</div>
                    Image Unavailable
                </div>
            </div>
        );
    }

    return (
        <div style={{
            width: '100%',
            height: '100%',
            position: 'absolute',
            overflow: 'hidden',
        }}>
            <Img
                src={src}
                style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `scale(${scale})`,
                    opacity,
                }}
                onLoad={() => setLoaded(true)}
                onError={() => setImgError(true)}
            />
        </div>
    );
};

// Main Slideshow Composition
export const SlideshowComposition = ({ slideshow = {}, explicitDurationInFrames }) => {
    const { fps, durationInFrames } = useVideoConfig();
    const [isAvatarEnabled, setIsAvatarEnabled] = useState(true);
    const [handle] = useState(() => delayRender());
    const [isReady, setIsReady] = useState(false);

    // Handle potentially undefined slideshow prop
    const safeSlideshow = {
        scenes: [],
        title: "",
        audioUrl: "",
        avatarUrl: "",
        ...slideshow
    };

    // Calculate total duration from scenes
    const lastScene = safeSlideshow.scenes.length > 0 ?
        safeSlideshow.scenes[safeSlideshow.scenes.length - 1] : null;

    const totalDuration = lastScene ?
        lastScene.startTime + lastScene.duration : 30; // Default to 30s

    console.log("Video config duration:", durationInFrames, "frames");
    console.log("Total calculated duration:", totalDuration, "seconds", Math.ceil(totalDuration * fps), "frames");
    console.log("Explicit duration passed in:", explicitDurationInFrames);

    // Use effect to validate and prepare the slideshow data
    useEffect(() => {
        try {
            // Validate slideshow data
            if (!safeSlideshow.scenes || safeSlideshow.scenes.length === 0) {
                console.warn('Slideshow has no scenes, using defaults');
            }

            // Mark as ready after validation
            setIsReady(true);
            continueRender(handle);
        } catch (error) {
            console.error('Error preparing slideshow:', error);
            setIsReady(true); // Continue even with errors
            continueRender(handle);
        }

        // Simple error boundary for the avatar
        const handleError = (error) => {
            console.error('Composition error:', error);
            setIsAvatarEnabled(false);
        };

        window.addEventListener('error', handleError);
        return () => window.removeEventListener('error', handleError);
    }, [safeSlideshow, handle]);

    // Don't render until ready
    if (!isReady) {
        return <AbsoluteFill style={{ backgroundColor: 'black' }} />;
    }

    return (
        <AbsoluteFill style={{ backgroundColor: 'black' }}>
            {/* Audio track if avatar is disabled or not available */}
            {(!isAvatarEnabled || !safeSlideshow.avatarUrl) && safeSlideshow.audioUrl && (
                <Audio
                    src={safeSlideshow.audioUrl}
                    volume={1.0}
                />
            )}

            {/* Scene Sequences */}
            {safeSlideshow.scenes && safeSlideshow.scenes.map((scene, index) => {
                const startFrame = Math.floor(scene.startTime * fps);
                const duration = scene.duration;
                const sceneDurationInFrames = Math.ceil(duration * fps);

                return (
                    <Sequence from={startFrame} durationInFrames={sceneDurationInFrames} key={index}>
                        {/* Background Image */}
                        <ImageTransition
                            src={scene.imageUrl}
                            duration={duration}
                        />

                        {/* Caption */}
                        <Caption
                            text={scene.caption}
                            showDuration={duration}
                        />
                    </Sequence>
                );
            })}

            {/* Avatar (if available and enabled) */}
            {isAvatarEnabled && safeSlideshow.avatarUrl && (
                <ChromaKeyAvatar
                    src={safeSlideshow.avatarUrl}
                    position="bottomLeft"
                />
            )}
        </AbsoluteFill>
    );
};
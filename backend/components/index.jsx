import React from 'react';
import {
    AbsoluteFill,
    Sequence,
    spring,
    useCurrentFrame,
    useVideoConfig,
    Audio,
    Easing,
    interpolate
} from 'remotion';

// TikTok style caption component
const TikTokCaption = ({ text, startFrame, duration }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();

    // Calculate relative frame within this caption's sequence
    const relativeFrame = frame - startFrame;

    // Animation timing
    const entranceDuration = fps * 0.5; // 0.5 seconds for entrance
    const exitDuration = fps * 0.5; // 0.5 seconds for exit
    const stayDuration = duration - entranceDuration - exitDuration;

    // Split text into words for animation
    const words = text.split(' ');

    return (
        <div
            style={{
                position: 'absolute',
                bottom: 120,
                left: 20,
                right: 20,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'flex-start',
                alignItems: 'flex-start',
            }}
        >
            {words.map((word, i) => {
                // Each word appears with a slight delay
                const wordDelay = Math.min(i * 3, 30);
                const wordEntranceProgress = spring({
                    frame: relativeFrame - wordDelay,
                    fps,
                    config: {
                        damping: 12,
                        stiffness: 150,
                    },
                });

                // Exit animation
                const exitStart = entranceDuration + stayDuration;
                const exitProgress = interpolate(
                    relativeFrame,
                    [exitStart, duration],
                    [1, 0],
                    {
                        extrapolateLeft: 'clamp',
                        extrapolateRight: 'clamp',
                        easing: Easing.cubic,
                    }
                );

                // Combine entrance and exit animations
                const opacity = relativeFrame < exitStart
                    ? wordEntranceProgress
                    : exitProgress;

                // Slight vertical animation for entrance
                const translateY = relativeFrame < exitStart
                    ? interpolate(wordEntranceProgress, [0, 1], [20, 0])
                    : interpolate(exitProgress, [0, 1], [20, 0]);

                return (
                    <div
                        key={i}
                        style={{
                            opacity,
                            transform: `translateY(${translateY}px)`,
                            backgroundColor: 'black',
                            padding: '4px 8px',
                            marginRight: 4,
                            marginBottom: 4,
                            borderRadius: 4,
                            fontFamily: 'Inter, system-ui, sans-serif',
                            fontWeight: 700,
                            fontSize: 32,
                            color: 'white',
                            textShadow: '0 1px 2px rgba(0, 0, 0, 0.5)',
                            display: 'inline-block',
                        }}
                    >
                        {word}
                    </div>
                );
            })}
        </div>
    );
};

// Main composition component
export const DynamicSlides = ({ slides, slideCount }) => {
    const { fps, durationInFrames, width, height } = useVideoConfig();
    const frame = useCurrentFrame();

    // Duration per slide in frames
    const slideDuration = Math.floor(durationInFrames / slideCount);

    // Helper to determine if a slide is active
    const isSlideActive = (index) => {
        const slideStart = index * slideDuration;
        const slideEnd = slideStart + slideDuration;
        return frame >= slideStart && frame < slideEnd;
    };

    // Helper to get current slide index
    const getCurrentSlideIndex = () => {
        return Math.floor(frame / slideDuration);
    };

    // Transition animation
    const getTransition = (index) => {
        const slideStart = index * slideDuration;
        const slideProgressRaw = (frame - slideStart) / slideDuration;
        const slideProgress = Math.max(0, Math.min(1, slideProgressRaw));

        // Zoom transition effect
        const scale = interpolate(
            slideProgress,
            [0, 1],
            [1, 1.1],
            {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
            }
        );

        return { scale };
    };

    return (
        <AbsoluteFill style={{ backgroundColor: 'black' }}>
            {slides.map((slide, i) => {
                if (!isSlideActive(i) && i !== getCurrentSlideIndex() - 1) return null;

                const { scale } = getTransition(i);
                const currentProgress = (frame - i * slideDuration) / slideDuration;
                const opacity = i === getCurrentSlideIndex() ? 1 : 1 - currentProgress;

                return (
                    <Sequence key={i} from={i * slideDuration} durationInFrames={slideDuration}>
                        <AbsoluteFill style={{ opacity }}>
                            {/* Image with zoom effect */}
                            <div style={{
                                width: '100%',
                                height: '100%',
                                overflow: 'hidden',
                                position: 'relative'
                            }}>
                                <img
                                    src={slide.imageUrl}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        transform: `scale(${scale})`,
                                    }}
                                    alt={`Slide ${i + 1}`}
                                />

                                {/* Overlay gradient for better text visibility */}
                                <div
                                    style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 0,
                                        right: 0,
                                        height: '40%',
                                        background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.7) 100%)',
                                    }}
                                />

                                {/* TikTok style caption */}
                                <TikTokCaption
                                    text={slide.caption}
                                    startFrame={i * slideDuration + fps * 0.5} // Start after 0.5 seconds
                                    duration={slideDuration - fps * 1} // End 1 second before slide ends
                                />
                            </div>
                        </AbsoluteFill>
                    </Sequence>
                );
            })}
        </AbsoluteFill>
    );
};
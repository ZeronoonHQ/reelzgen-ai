// src/remotion/Video.jsx - Define compositions
import React from 'react';
import { Composition } from 'remotion';
import { SlideshowComposition } from './SlideshowComposition';
import sampleSlideshow from './sampleSlideshow';
import { UGCVideo } from './UGCVideo';
import { Main } from '../src/pages/VideoEditor/RemotionMain.tsx';
import { BrollVoiceover } from './BrollVoiceover.jsx';
// Calculate maximum duration from the slideshow
const calculateMaxDuration = (slideshowData) => {
    if (!slideshowData.scenes || slideshowData.scenes.length === 0) {
        return 900; // Default 30 seconds at 30fps
    }

    const lastScene = slideshowData.scenes[slideshowData.scenes.length - 1];
    const totalDuration = lastScene.startTime + lastScene.duration;
    return Math.ceil(totalDuration * 30); // Convert to frames at 30fps
};

// This defines your video configuration
export const RemotionVideo = () => {
    // Calculate a duration that's much longer than we expect any slideshow to be
    // This ensures our Lambda rendering can override it
    const maxDuration = Math.max(900, calculateMaxDuration(sampleSlideshow) + 300); // Add 10 seconds buffer

    return (
        <>
            <Composition
                id="SlideshowComposition"
                component={SlideshowComposition}
                durationInFrames={maxDuration}
                fps={30}
                width={720}
                height={1280}
                defaultProps={{
                    slideshow: sampleSlideshow
                }}
            />

            <Composition
                id="UGCVideo"
                component={UGCVideo}
                durationInFrames={150}
                fps={30}
                width={1080}
                height={1920}
                defaultProps={{
                    hookText: "POV: You're the best",
                    avatarVideoUrl: "https://cdn.pixabay.com/video/2023/10/20/185787-876545918_tiny.mp4", // sample clip for Studio preview
                        textPosition: "top"
                }}
            />

            <Composition
                id="VideoEditor"
                component={Main}
                durationInFrames={600}
                fps={30}
                width={1080}
                height={1920}
                defaultProps={{
                    tracks: [],
                }}
            />

            <Composition
                id="broll"
                component={BrollVoiceover}
                durationInFrames={900}  // Default of 30 seconds
                fps={30}
                width={1080}
                height={1920}
                defaultProps={{
                    broll: {
                        videoUrl: "https://videos.pexels.com/video-files/31056843/13272645_360_640_60fps.mp4",
                        audioUrl: "https://cdn.pixabay.com/download/audio/2025/03/19/audio_56ae1dae5f.mp3?filename=gorila-315977.mp3",
                        script: "Default script text",
                        title: "Default Title",
                        showCaption: false
                    }
                }}
            />


        </>
    );
};
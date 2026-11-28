// src/remotion/ChromaKeyAvatar.jsx
import React, { useCallback, useRef } from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, OffthreadVideo, AbsoluteFill } from 'remotion';

const ChromaKeyAvatar = ({ src, position = 'bottomRight' }) => {
    const frame = useCurrentFrame();
    const { fps, width } = useVideoConfig();
    const canvasRef = useRef(null);

    // Avatar size based on video dimensions
    const avatarWidth = 896;
    const avatarHeight = 594;

    // Position settings - FIXED to ensure avatar is fully visible
    const positions = {
        bottomRight: { right: 20, bottom: 450 },
        bottomLeft: { left: 20, bottom: 450 }, // Changed from {left: 0, bottom: 250}
        topRight: { right: 20, top: 20 },
        topLeft: { left: 20, top: 20 },

    };

    const basePos = positions[position] || positions.bottomLeft;

    const pos = {
        ...basePos,
    };

    // Apply offsets based on which edge is being used
    if ('left' in basePos) {
        pos.left = `calc(${typeof basePos.left === 'string' ? basePos.left : basePos.left + 'px'} + ${-325}px)`;
    } else if ('right' in basePos) {
        pos.right = `calc(${typeof basePos.right === 'string' ? basePos.right : basePos.right + 'px'} - ${-325}px)`;
    }

    // Define green screen color and threshold
    const targetGreen = { r: 0, g: 255, b: 0 };
    const threshold = 150; // Adjust for more or less aggressive chroma key

    // Helper function to calculate color distance
    const colorDistance = (r1, g1, b1, r2, g2, b2) => {
        return Math.sqrt(
            Math.pow(r1 - r2, 2) +
            Math.pow(g1 - g2, 2) +
            Math.pow(b1 - b2, 2)
        );
    };

    // Fade in animation
    const opacity = interpolate(
        frame,
        [0, fps * 0.5],
        [0, 1],
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        }
    );

    // Process video frames for chroma key
    const onVideoFrame = useCallback((videoFrame) => {
        if (!canvasRef.current) return;

        const context = canvasRef.current.getContext('2d', { willReadFrequently: true });
        if (!context) return;

        // Draw video frame to canvas
        context.drawImage(videoFrame, 0, 0, canvasRef.current.width, canvasRef.current.height);

        // Get image data
        const imageData = context.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);
        const data = imageData.data;

        // Process pixels
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];

            // Method 1: Simple color distance approach
            const dist = colorDistance(r, g, b, targetGreen.r, targetGreen.g, targetGreen.b);
            if (dist < threshold) {
                data[i + 3] = 0; // Make fully transparent
            }
        }

        // Put processed image data back to canvas
        context.putImageData(imageData, 0, 0);
    }, [threshold]);

    // If no source, don't render
    if (!src) {
        return null;
    }

    return (
        <div
            style={{
                position: 'absolute',
                width: avatarWidth,
                height: avatarHeight,
                ...pos,
                opacity,
            }}
        >
        <AbsoluteFill>
            {/* Hidden video element for processing */}
            <OffthreadVideo
                src={src}
                muted={false}
                style={{opacity: 0}}
                onVideoFrame={onVideoFrame}
            />

            {/* Canvas for processed frames */}
            <canvas
                ref={canvasRef}
                width={avatarWidth}
                height={avatarHeight}
                style={{ width: '100%', height: '100%' }}
            />
        </AbsoluteFill>
        </div>
    );
};

export default ChromaKeyAvatar;
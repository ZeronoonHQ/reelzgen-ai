import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig, Sequence, Video, OffthreadVideo, delayRender, continueRender } from 'remotion';
import { useState, useEffect } from 'react';

// This component renders the text overlay with TikTok style - NO ANIMATION
const TextOverlay = ({ text, position }) => {
    // Calculate position based on the prop
    let positionStyles = {};

    if (position === 'top') {
        positionStyles = { top: '6rem' };
    } else if (position === 'middle') {
        positionStyles = { top: '50%', transform: 'translateY(-50%)' };
    } else { // bottom
        positionStyles = { bottom: '10rem' };
    }

    return (
        <div
            style={{
                position: 'absolute',
                left: 0,
                right: 0,
                ...positionStyles,
                padding: '0 2rem',
                textAlign: 'center',
                opacity: 1, // No fade animation
            }}
        >
            <p
                style={{
                    fontSize: '6rem', // Increased from 3.5rem for even more impact
                    fontFamily: "'Poppins', sans-serif",
                    fontWeight: 800, // Extra Bold
                    color: 'white',
                    textShadow: '2px 2px 4px rgba(0,0,0,0.8), -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 1px 1px 3px rgba(0,0,0,0.9)',
                    letterSpacing: '-0.05em', // -50 tracking (in CSS em units)
                    WebkitTextStroke: '1px black', // Additional border for better visibility
                }}
            >
                {text}
            </p>
        </div>
    );
};

// Main component for the UGC video
export const UGCVideo = ({ hookText, avatarVideoUrl, textPosition }) => {
    // Import Poppins font
    useEffect(() => {
        // Create link element for Google Fonts
        const link = document.createElement('link');
        link.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@800&display=swap';
        link.rel = 'stylesheet';
        document.head.appendChild(link);

        return () => {
            // Clean up
            document.head.removeChild(link);
        };
    }, []);

    // Create a handle for the video loading
    const [handle] = useState(() => delayRender("Loading <OffthreadVideo> duration"));

    // Use effect to clear the delayRender handle once component mounts
    useEffect(() => {
        // Timeout as a safety mechanism to prevent infinite waiting
        const timeoutId = setTimeout(() => {
            continueRender(handle);
            console.log('Video loading timed out, continuing render anyway');
        }, 25000); // Set a timeout slightly less than Remotion's 30s default

        return () => clearTimeout(timeoutId);
    }, [handle]);

    const onVideoLoaded = () => {
        // Clear the delayRender once the video loads
        continueRender(handle);
        console.log('Video loaded successfully');
    };

    return (
        <AbsoluteFill style={{ backgroundColor: 'black' }}>
            {/* Background video */}
            <AbsoluteFill>
                <OffthreadVideo
                    src={avatarVideoUrl}
                    style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                    }}
                    muted
                    onLoad={onVideoLoaded}
                />
            </AbsoluteFill>

            {/* Text overlay - NO SEQUENCE to avoid delay */}
            <TextOverlay text={hookText} position={textPosition} />
        </AbsoluteFill>
    );
};
import React, { useState, useEffect, useRef } from 'react';
import { DEMO_MEDIA_URL, SUPABASE_PUBLIC_STORAGE_URL } from '@/config';

const SmoothVideoCarousel = () => {
    const [scrollPosition, setScrollPosition] = useState(0);
    const [autoplayEnabled, setAutoplayEnabled] = useState(true);
    const carouselRef = useRef(null);
    const contentRef = useRef(null);

    // Sample video data (using your original data structure)
    const videoData = [
        {
            id: 1,
            src: `${SUPABASE_PUBLIC_STORAGE_URL}/mybucket//Results%20(1).mp4`,
            poster: "https://images.unsplash.com/photo-1688597168861-b2d5f521cca6?q=80&w=3387&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Person showcasing product in a UGC style video"
        },
        {
            id: 2,
            src: `${DEMO_MEDIA_URL}/renders/4kmsj7ep8d/out.mp4`,
            poster: "https://images.unsplash.com/photo-1688597168861-b2d5f521cca6?q=80&w=3387&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Person demonstrating product benefits"
        },
        {
            id: 3,
            src: `${SUPABASE_PUBLIC_STORAGE_URL}/mybucket//Results%20(2).mp4`,
            poster: "https://images.unsplash.com/photo-1688597168861-b2d5f521cca6?q=80&w=3387&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Product review in mobile portrait format"
        },
        {
            id: 4,
            src: `${DEMO_MEDIA_URL}/renders/17kbd7ob1b/out.mp4`,
            poster: "https://images.unsplash.com/photo-1688597168861-b2d5f521cca6?q=80&w=3387&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Influencer style product promotion"
        },
        {
            id: 5,
            src: `${DEMO_MEDIA_URL}/renders/0eakkd19wd/slideshow-e7637f50-b9db-4097-b18e-c89219207a96.mp4`,
            poster: "https://images.unsplash.com/photo-1688597168861-b2d5f521cca6?q=80&w=3387&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "UGC style beauty product demonstration"
        }
    ];

    // Use only 5 videos as requested
    const allVideos = [...videoData, ...videoData]; // Duplicate for infinite scroll effect

    // Set up auto-scrolling with improved performance
    useEffect(() => {
        let animationFrameId;
        let lastTime = 0;
        let currentPosition = scrollPosition;

        const animate = (time) => {
            if (lastTime !== 0 && autoplayEnabled && contentRef.current && carouselRef.current) {
                const timeDelta = time - lastTime;
                // Increase scroll speed by adjusting this multiplier (from 0.05 to 0.12)
                const scrollSpeed = 0.12;

                // Calculate new scroll position with improved performance using direct variable
                currentPosition += timeDelta * scrollSpeed;

                // Reset position if we've scrolled through all original videos
                if (currentPosition >= contentRef.current.scrollWidth / 2) {
                    currentPosition = 0;
                }

                // Apply the scroll position using transform for better performance
                contentRef.current.style.transform = `translateX(-${currentPosition}px)`;

                // Only update React state occasionally to reduce re-renders
                if (Math.abs(currentPosition - scrollPosition) > 50) {
                    setScrollPosition(currentPosition);
                }
            }
            lastTime = time;
            animationFrameId = requestAnimationFrame(animate);
        };

        animationFrameId = requestAnimationFrame(animate);

        return () => {
            cancelAnimationFrame(animationFrameId);
            // Update state one last time when cleaning up
            if (Math.abs(currentPosition - scrollPosition) > 5) {
                setScrollPosition(currentPosition);
            }
        };
    }, [autoplayEnabled]); // Remove scrollPosition dependency to prevent unnecessary re-renders

    // Handle manual interaction with improved performance
    const handleInteraction = () => {
        setAutoplayEnabled(false);

        // Get current transform position
        const transformValue = contentRef.current?.style.transform || '';
        const currentX = parseFloat(transformValue.replace('translateX(-', '').replace('px)', '')) || 0;

        // Update state with current position to ensure smooth resumption
        setScrollPosition(currentX);

        // Resume autoplay after less time (3 seconds instead of 5)
        setTimeout(() => {
            setAutoplayEnabled(true);
        }, 3000);
    };

    // Preload all videos and play them
    useEffect(() => {
        const videoElements = document.querySelectorAll('.carousel-video');
        videoElements.forEach((video) => {
            video.load();
            // Play videos with a slight delay between each to reduce initial load
            setTimeout(() => {
                video.play().catch(e => console.log("Autoplay prevented:", e));
            }, Math.random() * 1000);
        });
    }, []);

    return (
        <div className="w-full overflow-hidden">
            <div
                ref={carouselRef}
                className="w-full overflow-x-hidden relative"
                onMouseDown={handleInteraction}
                onTouchStart={handleInteraction}
                style={{ willChange: 'transform' }} // Optimize for GPU acceleration
            >
                <div
                    ref={contentRef}
                    className="flex"
                    style={{
                        transform: 'translateX(0px)',
                        willChange: 'transform', // Hint to browser for better performance
                        transition: autoplayEnabled ? 'none' : 'transform 0.2s ease-out' // Only use transitions for manual scrolling
                    }}
                >
                    {allVideos.map((video, index) => (
                        <div
                            key={`${video.id}-${index}`}
                            className="flex-shrink-0 w-80 mx-3 rounded-xl overflow-hidden" // Increased width from w-64 to w-80
                        >
                            <div className="relative pb-[177%] h-0"> {/* Keeping the original aspect ratio */}
                                <video
                                    className="carousel-video absolute inset-0 w-full h-full object-cover"
                                    muted
                                    loop
                                    playsInline
                                    preload="metadata" // Changed from auto to metadata for better initial load performance
                                    poster={video.poster}
                                >
                                    <source src={video.src} type="video/mp4" />
                                    Your browser does not support the video tag.
                                </video>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default SmoothVideoCarousel;
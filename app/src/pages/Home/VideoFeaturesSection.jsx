'use client'

import { useState, useEffect, useRef } from 'react'
import { Play } from 'lucide-react'
import { DEMO_MEDIA_URL, SUPABASE_PUBLIC_STORAGE_URL } from '@/config';

export default function VideoFeaturesSection() {
    const [activeVideo, setActiveVideo] = useState(null)
    const videoRefs = useRef({})

    const videoFeatures = [
        {
            id: 'talking-avatar',
            title: 'AI Talking Avatar',
            description: 'Create personalized talking avatar videos with natural movements and expressions for engaging content.',
            videoSrc: `${SUPABASE_PUBLIC_STORAGE_URL}/actors/Videos/IMG_0547%20(online-video-cutter.com).mp4`, // Replace with actual avatar video URL
            duration: '0:35'
        },
        {
            id: 'product-actor-ugc',
            title: 'Product Actor Video',
            description: 'Create videos of AI models holding and showcasing your product with natural speech and movements.',
            videoSrc: `${SUPABASE_PUBLIC_STORAGE_URL}/mybucket//Results%20(1).mp4`,
            duration: '0:10'
        },
        {
            id: 'viral-hook-ugc',
            title: 'Viral Hook Video',
            description: 'Attention-grabbing videos that hook viewers in the first 3 seconds and drive product interest.',
            videoSrc: `${DEMO_MEDIA_URL}/renders/4kmsj7ep8d/out.mp4`,
            duration: '0:05'
        },
        {
            id: 'narrated-slide-ugc',
            title: 'Narrated Slideshow',
            description: 'Voice-over videos with dynamic slide transitions perfect for educational and explainer content.',
            videoSrc: `${DEMO_MEDIA_URL}/renders/0eakkd19wd/slideshow-e7637f50-b9db-4097-b18e-c89219207a96.mp4`,
            duration: '0:48'
        }
    ]

    // Initialize videos on mount
    useEffect(() => {
        videoFeatures.forEach(feature => {
            if (videoRefs.current[feature.id]) {
                videoRefs.current[feature.id].muted = true
                videoRefs.current[feature.id].loop = true
                videoRefs.current[feature.id].play().catch(e => console.log("Autoplay prevented:", e))
            }
        })
    }, [])

    // Handle video play
    const handlePlayVideo = (id) => {
        setActiveVideo(id === activeVideo ? null : id)

        // Pause all videos
        videoFeatures.forEach(feature => {
            if (videoRefs.current[feature.id]) {
                videoRefs.current[feature.id].pause()
            }
        })

        // Play the selected video
        if (id !== activeVideo && videoRefs.current[id]) {
            videoRefs.current[id].play().catch(e => console.log("Play failed:", e))
        }
    }

    return (
        <div className="bg-white py-24 sm:py-32">
            <div className="mx-auto max-w-7xl px-6 lg:px-8">
                <div className="mx-auto max-w-2xl text-center">
                    <h2 className="text-5xl font-semibold tracking-tight text-gray-900">
                        Our <span className="text-blue-400">features</span>
                    </h2>
                    <p className="mt-6 text-lg leading-8 text-gray-600">
                        ReelzGen seamlessly integrates advanced AI technology with a personalized approach,
                        empowering you to elevate your brand with ease.
                    </p>
                </div>

                <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
                    {videoFeatures.map((feature) => (
                        <div key={feature.id} className="relative overflow-hidden rounded-2xl bg-gray-100">
                            <div className="aspect-[9/16] w-full overflow-hidden rounded-t-2xl">
                                <div className="relative h-full w-full">
                                    <video
                                        ref={el => videoRefs.current[feature.id] = el}
                                        className="h-full w-full object-cover"
                                        src={feature.videoSrc}
                                        playsInline
                                        muted
                                        loop
                                        autoPlay
                                    />

                                    {/* Play button overlay */}
                                    <div
                                        className={`absolute inset-0 flex items-center justify-center bg-black/20 transition-opacity cursor-pointer ${activeVideo === feature.id ? 'opacity-0' : 'opacity-100'}`}
                                        onClick={() => handlePlayVideo(feature.id)}
                                    >
                                        <div
                                            className="rounded-full bg-blue-600/80 p-4 shadow-lg transition-transform hover:scale-110">
                                            <Play className="h-8 w-8 text-white" fill="white"/>
                                        </div>
                                    </div>

                                    {/* Video controls */}
                                    <div
                                        className="absolute bottom-0 left-0 right-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent p-4">
                                        <div className="flex items-center">
                                            <button
                                                className="rounded-full bg-white/20 p-1"
                                                onClick={() => handlePlayVideo(feature.id)}
                                            >
                                                {activeVideo === feature.id ? (
                                                    <svg xmlns="http://www.w3.org/2000/svg"
                                                         className="h-5 w-5 text-white" viewBox="0 0 20 20"
                                                         fill="currentColor">
                                                        <path fillRule="evenodd"
                                                              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z"
                                                              clipRule="evenodd"/>
                                                    </svg>
                                                ) : (
                                                    <svg xmlns="http://www.w3.org/2000/svg"
                                                         className="h-5 w-5 text-white" viewBox="0 0 20 20"
                                                         fill="currentColor">
                                                        <path fillRule="evenodd"
                                                              d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                                                              clipRule="evenodd"/>
                                                    </svg>
                                                )}
                                            </button>
                                            <div className="ml-2 text-sm text-white">{feature.duration}</div>
                                        </div>
                                        <div className="flex space-x-2">
                                            <button className="rounded-full bg-white/20 p-1">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white"
                                                     fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                                          d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15.536a5 5 0 01-.707-7.07m-2.829 9.9a9 9 0 010-12.729"/>
                                                </svg>
                                            </button>
                                            <button className="rounded-full bg-white/20 p-1">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white"
                                                     fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                                          d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5"/>
                                                </svg>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Video info */}
                            <div className="p-6">
                                <h3 className="text-xl font-semibold text-gray-900">{feature.title}</h3>
                                <p className="mt-2 text-base text-gray-600">{feature.description}</p>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-16 flex justify-center">
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <a
                            href="https://cal.com/reelzgen/reelzgen-demo"
                            className="rounded-md bg-indigo-600 px-8 py-4 text-base font-semibold text-white shadow-lg hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-all duration-200"
                        >
                            Book a Free Demo
                        </a>

                        <a
                            href="#pricing"
                            className="rounded-md bg-white px-8 py-4 text-base font-semibold text-indigo-600 shadow-md ring-1 ring-inset ring-indigo-600 hover:bg-gray-50 transition-all duration-200"
                        >
                            Get Instant Access
                        </a>
                    </div>
                </div>

            </div>
        </div>
    )
}
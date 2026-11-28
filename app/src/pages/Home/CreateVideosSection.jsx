'use client'

import { useState } from 'react'
import { SparklesIcon } from '@heroicons/react/24/outline'
import { SUPABASE_PUBLIC_STORAGE_URL } from '@/config';

export default function CreateVideosSection() {
    const [activeTab, setActiveTab] = useState(1)

    const steps = [
        {
            id: 1,
            number: '1',
            title: 'Write your script',
            description: 'Enter or automatically generate a script that aligns with your brand\'s message to personalize your AI-generated video.',
            icon: 'pencil',
            gradient: 'from-purple-400 to-blue-400'
        },
        {
            id: 2,
            number: '2',
            title: 'Pick an avatar',
            description: 'Select from over 100 unique AI avatars to represent your brand\'s style and give a visual identity to your video.',
            icon: 'user',
            gradient: 'from-blue-400 to-indigo-400'
        },
        {
            id: 3,
            number: '3',
            title: 'Generate your video',
            description: 'Combine the selected avatar and script to quickly produce a high-quality, personalized video for your brand in minutes.',
            icon: 'video',
            gradient: 'from-indigo-400 to-purple-400'
        }
    ]

    // Sample avatar data
    const avatars = [
        { id: 1, name: 'Sarah', imageUrl: 'https://mighty.tools/mockmind-api/content/human/125.jpg' },
        { id: 2, name: 'Liam', imageUrl: 'https://mighty.tools/mockmind-api/content/human/97.jpg' },
        { id: 3, name: 'Ellie', imageUrl: 'https://mighty.tools/mockmind-api/content/human/128.jpg', selected: true },
        { id: 4, name: 'James', imageUrl: 'https://mighty.tools/mockmind-api/content/human/92.jpg' },
        { id: 5, name: 'Noah', imageUrl: 'https://mighty.tools/mockmind-api/content/human/122.jpg' }
    ]

    return (
        <div className="bg-white py-24 sm:py-32">
            <div className="mx-auto max-w-7xl px-6 lg:px-8">
                <div className="mx-auto max-w-2xl text-center">
                    <h2 className="text-5xl font-semibold tracking-tight text-gray-900">
                        Create <span className="text-indigo-500">AI</span> <span
                        className="text-blue-400">UGC</span> videos in minutes
                    </h2>
                    <p className="mt-6 text-lg leading-8 text-gray-600">
                        ReelzGen seamlessly integrates advanced AI technology with a personalized approach,
                        empowering you to elevate your e-commerce brand with ease.
                    </p>
                </div>

                <div className="mt-16 grid grid-cols-1 gap-y-10 gap-x-8 lg:grid-cols-3">
                    {steps.map((step, index) => (
                        <div
                            key={step.id}
                            className={`rounded-2xl p-8 cursor-pointer transition-all hover:bg-gray-100 ${index === activeTab ? 'bg-gray-50 ring-1 ring-inset ring-gray-200' : ''}`}
                            onClick={() => setActiveTab(index)}
                        >
                            <div className="flex items-center">
                                <div
                                    className={`flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-r ${step.gradient}`}>
                                    <span className="text-white font-semibold">{step.number}</span>
                                </div>
                                <h3 className="ml-4 text-xl font-semibold text-gray-900">{step.title}</h3>
                            </div>
                            <p className="mt-4 text-base text-gray-600">{step.description}</p>
                        </div>
                    ))}
                </div>

                <div className="mt-12 grid grid-cols-1 gap-y-10 lg:grid-cols-2 lg:gap-x-8">
                    {/* Left Panel - Changes based on active tab */}
                    <div className="bg-gray-50 rounded-2xl p-6">
                        {activeTab === 0 && (
                            <div>
                                <h4 className="text-lg font-medium text-gray-900 mb-4">Script</h4>
                                <div className="bg-white rounded-lg p-4 border border-gray-200">
                                    <textarea
                                        className="w-full h-32 resize-none focus:outline-none text-gray-700 placeholder-gray-400"
                                        placeholder="Type your script here"
                                    ></textarea>
                                    <button className="mt-4 inline-flex items-center text-sm text-indigo-600">
                                        <SparklesIcon className="h-4 w-4 mr-1"/>
                                        Generate with AI
                                    </button>
                                </div>
                            </div>
                        )}

                        {activeTab === 1 && (
                            <div>
                                <h4 className="text-lg font-medium text-gray-900 mb-4">Choose your avatar</h4>
                                <div className="flex space-x-4 overflow-x-auto pb-4">
                                    {avatars.map((avatar) => (
                                        <div key={avatar.id} className="flex flex-col items-center">
                                            <div
                                                className={`relative w-24 h-32 rounded-lg overflow-hidden ${avatar.selected ? 'ring-2 ring-indigo-500' : ''}`}>
                                                <img
                                                    src={avatar.imageUrl}
                                                    alt={`Avatar ${avatar.name}`}
                                                    className="w-full h-full object-cover"
                                                />
                                                {avatar.selected && (
                                                    <div
                                                        className="absolute bottom-2 right-2 bg-indigo-500 rounded-full p-1">
                                                        <svg xmlns="http://www.w3.org/2000/svg"
                                                             className="h-4 w-4 text-white" viewBox="0 0 20 20"
                                                             fill="currentColor">
                                                            <path fillRule="evenodd"
                                                                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                                  clipRule="evenodd"/>
                                                        </svg>
                                                    </div>
                                                )}
                                            </div>
                                            <span className="mt-2 text-sm text-gray-700">{avatar.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {activeTab === 2 && (
                            <div>
                                <h4 className="text-lg font-medium text-gray-900 mb-4">Processing your video</h4>
                                <div className="flex flex-col items-center justify-center h-64">
                                    <div
                                        className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
                                    <p className="mt-4 text-gray-700">Generating your personalized video...</p>
                                    <p className="mt-2 text-sm text-gray-500">This usually takes less than a minute</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right Panel - Preview */}
                    <div className="bg-gray-50 rounded-2xl p-6 flex items-center justify-center">
                        <div className="w-64"> {/* Fixed width */}
                            {/* Phone frame with proper aspect ratio */}
                            <div className="bg-black rounded-3xl overflow-hidden border-8 border-black shadow-xl">
                                {/* Mobile phone aspect ratio (9:16) */}
                                <div className="relative" style={{paddingBottom: '177.78%'}}>
                                    {/* Background image */}
                                    <img
                                        src={`${SUPABASE_PUBLIC_STORAGE_URL}/mybucket//Untitled%20design%20(74).png`}
                                        alt="Video preview"
                                        className="absolute inset-0 w-full h-full object-cover"
                                    />

                                    {/* Play button overlay - only shown when not in processing state */}
                                    {activeTab !== 2 && (
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <div className="rounded-full bg-white/20 p-3"> {/* Smaller play button */}
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white"
                                                     fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                                          d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"/>
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                                          d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                                                </svg>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Improved and larger Get Started button */}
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
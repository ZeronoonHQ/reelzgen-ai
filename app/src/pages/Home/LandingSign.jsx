'use client'

import { useState, useEffect, useRef } from 'react'
import { Dialog, DialogPanel } from '@headlessui/react'
import {
    Bars3Icon,
    XMarkIcon,
    PhotoIcon,
    SparklesIcon,
    PlayIcon,
    ShareIcon,
    CheckIcon,
    QuestionMarkCircleIcon,
    UsersIcon,
    ChartBarIcon,
    CubeIcon,
    ShoppingCartIcon,
    PencilIcon,
    FilmIcon,
    StarIcon,
    ClockIcon,
    CreditCardIcon
} from '@heroicons/react/24/outline'

import SmoothVideoCarousel from '../../components/SmoothVideoCarousel.jsx'
import CreateVideosSection from './CreateVideosSection.jsx'
import VideoFeaturesSection from './VideoFeaturesSection.jsx'
import PricingSection from './PricingSection.jsx'

import {
    CloudArrowUpIcon as CloudArrowUpIconSolid,
    LockClosedIcon as LockClosedIconSolid,
    ServerIcon as ServerIconSolid
} from '@heroicons/react/24/solid'

function classNames(...classes) {
    return classes.filter(Boolean).join(' ')
}

const navigation = [
    { name: 'ReelzGen', href: '#' },
    { name: 'Features', href: '#features' },
    { name: 'Use Cases', href: '#use-cases' },
    { name: 'Pricing', href: '#pricing' },
    { name: 'FAQ', href: '#faq' },
]

// Sample video data for the carousel
const videoData = [
    {
        id: 1,
        src: 'https://videos.pexels.com/video-files/31387499/13392977_360_640_60fps.mp4',
        poster: 'https://images.unsplash.com/photo-1742766246349-16e16c7c80ab?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwyfHx8ZW58MHx8fHx8',
        alt: 'Person showcasing product in a UGC style video'
    },
    {
        id: 2,
        src: 'https://videos.pexels.com/video-files/31387499/13392977_360_640_60fps.mp4',
        poster: 'https://images.unsplash.com/photo-1742766246349-16e16c7c80ab?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwyfHx8ZW58MHx8fHx8',
        alt: 'Person demonstrating product benefits'
    },
    {
        id: 3,
        src: 'https://videos.pexels.com/video-files/31387499/13392977_360_640_60fps.mp4',
        poster: 'https://images.unsplash.com/photo-1742766246349-16e16c7c80ab?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwyfHx8ZW58MHx8fHx8',
        alt: 'Product review in mobile portrait format'
    },
    {
        id: 4,
        src: 'https://videos.pexels.com/video-files/31387499/13392977_360_640_60fps.mp4',
        poster: 'https://images.unsplash.com/photo-1742766246349-16e16c7c80ab?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwyfHx8ZW58MHx8fHx8',
        alt: 'Influencer style product promotion'
    },
    {
        id: 5,
        src: 'https://videos.pexels.com/video-files/31387499/13392977_360_640_60fps.mp4',
        poster: 'https://images.unsplash.com/photo-1742766246349-16e16c7c80ab?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxmZWF0dXJlZC1waG90b3MtZmVlZHwyfHx8ZW58MHx8fHx8',
        alt: 'UGC style beauty product demonstration'
    }
]

// Create duplicate videos for infinite scroll effect
const infiniteVideos = [...videoData, ...videoData];

// Video types data
const videoTypes = [
    {
        id: 1,
        title: 'Product Showcase',
        description: 'Highlight your product features and benefits in a visually appealing way',
        icon: ShoppingCartIcon,
    },
    {
        id: 2,
        title: 'Testimonial Reels',
        description: 'Share authentic customer stories to build trust and credibility',
        icon: UsersIcon,
    },
    {
        id: 3,
        title: 'Tutorial & How-To',
        description: 'Educate your audience with step-by-step instructions and tips',
        icon: PencilIcon,
    },
    {
        id: 4,
        title: 'Brand Story',
        description: 'Share your brand\'s journey, mission, and values to connect emotionally',
        icon: FilmIcon,
    },
    {
        id: 5,
        title: 'UGC-Style Content',
        description: 'Create authentic, user-generated style content that feels relatable',
        icon: StarIcon,
    },
    {
        id: 6,
        title: 'Promotional Reels',
        description: 'Announce sales, special offers, and limited-time promotions',
        icon: CreditCardIcon,
    },
]

// Use cases data
const useCases = [
    {
        id: 1,
        title: 'E-commerce',
        description: 'Boost product sales with engaging video content that showcases features and benefits',
        icon: ShoppingCartIcon,
    },
    {
        id: 2,
        title: 'Service Businesses',
        description: 'Explain your services and demonstrate outcomes with professional videos',
        icon: CubeIcon,
    },
    {
        id: 3,
        title: 'Content Creators',
        description: 'Scale your content production and maintain consistent posting schedules',
        icon: PlayIcon,
    },
    {
        id: 4,
        title: 'Marketing Agencies',
        description: 'Deliver more value to clients with high-quality video assets at scale',
        icon: ChartBarIcon,
    },
]

// FAQ data
const faqs = [
    {
        question: "How does ReelzGen's AI create videos?",
        answer: "ReelzGen uses advanced AI algorithms to analyze your input (images, text, branding) and automatically creates professional-quality videos optimized for your brand. Our technology handles transitions, timing, effects, and can even suggest captions and music that align with your brand voice.",
    },
    {
        question: "Do I need video editing experience to use ReelzGen?",
        answer: "Not at all! ReelzGen is designed for users of all skill levels. Our intuitive interface and AI-powered features make professional video creation accessible to everyone, from beginners to experienced marketers.",
    },
    {
        question: "Can I customize the videos ReelzGen creates for me?",
        answer: "Absolutely! While ReelzGen creates an initial professional video automatically, you have full control to customize elements like transitions, text overlays, music, timing, and effects through our user-friendly editor.",
    },
    {
        question: "How much time does it take to create a video with ReelzGen?",
        answer: "Most videos can be created in under 5 minutes, from upload to export. Our AI does the heavy lifting, so you can focus on strategy and content planning rather than technical editing.",
    },
    {
        question: "What file formats does ReelzGen support?",
        answer: "ReelzGen supports all major image formats (JPG, PNG, WEBP) and video formats (MP4, MOV). You can export your finished videos in high-quality formats optimized for all major social media platforms.",
    },
    {
        question: "Is there a limit to how many videos I can create?",
        answer: "Each subscription plan includes a specific number of video exports per month. Check our pricing section for details on each plan's limits and features.",
    },
];


// Why ReelzGen reasons
const whyReelzGen = [
    {
        id: 1,
        title: 'Save Hours of Editing Time',
        description: 'Create professional videos in minutes instead of hours with our AI-powered editor',
        icon: ClockIcon,
    },
    {
        id: 2,
        title: 'No Technical Skills Required',
        description: 'Our intuitive platform makes professional video creation accessible to everyone',
        icon: SparklesIcon,
    },
    {
        id: 3,
        title: 'Optimized for Conversion',
        description: 'Videos designed to drive engagement, clicks, and sales based on platform-specific data',
        icon: ChartBarIcon,
    },
    {
        id: 4,
        title: 'Brand Consistency',
        description: 'Maintain consistent brand voice and style across all your video content',
        icon: StarIcon,
    },
]

export default function LandingReelzGen() {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const [autoplayEnabled, setAutoplayEnabled] = useState(true)
    const [scrollPosition, setScrollPosition] = useState(0)
    const carouselRef = useRef(null)
    const contentRef = useRef(null)
    const videoRefs = useRef([])

    // Set up automatic carousel scrolling
    useEffect(() => {
        let animationFrameId;
        let lastTime = 0;

        const animate = (time) => {
            if (lastTime !== 0) {
                const timeDelta = time - lastTime;
                if (autoplayEnabled && contentRef.current && carouselRef.current) {
                    // Calculate new scroll position (adjust speed as needed)
                    const newPosition = scrollPosition + (timeDelta * 0.05);

                    // Reset position if we've scrolled through all original videos
                    if (newPosition >= contentRef.current.scrollWidth / 2) {
                        setScrollPosition(0);
                    } else {
                        setScrollPosition(newPosition);
                    }

                    // Apply the scroll position
                    carouselRef.current.scrollLeft = newPosition;
                }
            }
            lastTime = time;
            animationFrameId = requestAnimationFrame(animate);
        };

        animationFrameId = requestAnimationFrame(animate);

        return () => {
            cancelAnimationFrame(animationFrameId);
        };
    }, [scrollPosition, autoplayEnabled]);

    // Handle manual interaction with the carousel
    const handleInteraction = () => {
        setAutoplayEnabled(false);

        // Resume autoplay after some time
        setTimeout(() => {
            setAutoplayEnabled(true);
            // Sync scroll position with current scroll position of carousel
            if (carouselRef.current) {
                setScrollPosition(carouselRef.current.scrollLeft);
            }
        }, 5000);
    };

    // Initialize videos to play
    useEffect(() => {
        const videoElements = document.querySelectorAll('.carousel-video');
        videoElements.forEach((video, index) => {
            // Save reference to the video element
            videoRefs.current[index] = video;
            video.load();

            // Play videos with a slight delay between each
            setTimeout(() => {
                video.play().catch(e => console.log("Autoplay prevented:", e));
            }, Math.random() * 1000);
        });
    }, []);

    return (
        <div className="bg-white">
            {/* Navigation Bar */}
            <header className="absolute inset-x-0 top-0 z-50">
                <nav aria-label="Global" className="flex items-center justify-between p-6 lg:px-8">
                    <div className="flex lg:flex-1">
                        <a href="#" className="-m-1.5 p-1.5">
                            <span className="sr-only">ReelzGen</span>
                            <img
                                alt="ReelzGen Logo"
                                src="/logo.svg"
                                className="h-8 w-auto"
                            />
                        </a>
                    </div>


                    <div className="flex lg:hidden">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            className="-m-2.5 inline-flex items-center justify-center rounded-md p-2.5 text-gray-700"
                        >
                            <span className="sr-only">Open main menu</span>
                            <Bars3Icon aria-hidden="true" className="size-6"/>
                        </button>
                    </div>
                    <div className="hidden lg:flex lg:gap-x-12">
                        {navigation.map((item) => (
                            <a key={item.name} href={item.href} className="text-sm font-semibold text-gray-900 hover:text-indigo-600 transition-colors">
                                {item.name}
                            </a>
                        ))}
                    </div>
                    <div className="hidden lg:flex lg:flex-1 lg:justify-end">
                        <a href="/dashboard" className="text-sm font-semibold text-gray-900 hover:text-indigo-600 transition-colors">
                            Login <span aria-hidden="true">&rarr;</span>
                        </a>
                    </div>
                </nav>
                <Dialog open={mobileMenuOpen} onClose={setMobileMenuOpen} className="lg:hidden">
                    <div className="fixed inset-0 z-50"/>
                    <DialogPanel
                        className="fixed inset-y-0 right-0 z-50 w-full overflow-y-auto bg-white px-6 py-6 sm:max-w-sm sm:ring-1 sm:ring-gray-900/10">
                        <div className="flex items-center justify-between">
                            <a href="#" className="-m-1.5 p-1.5">
                                <span className="sr-only">ReelzGen</span>
                                <img
                                    alt="ReelzGen Logo"
                                    src="/images/reelzgen-logo.png"
                                    className="h-8 w-auto"
                                />
                            </a>
                            <button
                                type="button"
                                onClick={() => setMobileMenuOpen(false)}
                                className="-m-2.5 rounded-md p-2.5 text-gray-700"
                            >
                                <span className="sr-only">Close menu</span>
                                <XMarkIcon aria-hidden="true" className="size-6"/>
                            </button>
                        </div>
                        <div className="mt-6 flow-root">
                            <div className="-my-6 divide-y divide-gray-500/10">
                                <div className="space-y-2 py-6">
                                    {navigation.map((item) => (
                                        <a
                                            key={item.name}
                                            href={item.href}
                                            className="-mx-3 block rounded-lg px-3 py-2 text-base font-semibold leading-7 text-gray-900 hover:bg-gray-50"
                                            onClick={() => setMobileMenuOpen(false)}
                                        >
                                            {item.name}
                                        </a>
                                    ))}
                                </div>
                                <div className="py-6">
                                    <a
                                        href="/dashboard"
                                        className="-mx-3 block rounded-lg px-3 py-2.5 text-base font-semibold leading-7 text-gray-900 hover:bg-gray-50"
                                    >
                                        Login
                                    </a>
                                </div>
                            </div>
                        </div>
                    </DialogPanel>
                </Dialog>
            </header>


            {/* Hero Section with Video Carousel */}
            <div className="relative isolate px-6 pt-14 lg:px-8">
                <div
                    aria-hidden="true"
                    className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80"
                >
                    <div
                        style={{
                            clipPath:
                                'polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)',
                        }}
                        className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-[#ff80b5] to-[#9089fc] opacity-30 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"
                    />
                </div>
                <div className="mx-auto max-w-7xl py-32 ">
                    <div className="text-center">
                        <h1 className="text-balance text-5xl font-semibold tracking-tight text-gray-900 sm:text-7xl">
                            Generate Real Content. <span className="text-indigo-600">See Real Results.</span>
                        </h1>
                        <p className="mt-6 text-lg leading-8 text-gray-600">
                            A smarter way for modern brands to create quality, on-brand videos that connect and convert
                            — fast.
                        </p>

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
            </div>

            <SmoothVideoCarousel/>

            <CreateVideosSection/>

            <div id="video-features"></div>

            <VideoFeaturesSection/>

            {/* Why ReelzGen Section */}
            <div id="why-reelzgen" className="py-24 sm:py-32 bg-gray-50">
                <div className="mx-auto max-w-7xl px-6 lg:px-8">
                    <div className="mx-auto max-w-2xl lg:text-center">
                        <h2 className="text-base font-semibold text-indigo-600">Why Choose ReelzGen</h2>
                        <p className="mt-2 text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
                            Video Creation Reimagined
                        </p>
                        <p className="mt-6 text-lg text-gray-600">
                            Stop struggling with complex video editors or paying for expensive services. ReelzGen's AI-powered platform makes professional video creation simple, fast, and affordable.
                        </p>
                    </div>
                    <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-none">
                        <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-16 lg:max-w-none lg:grid-cols-4">
                            {whyReelzGen.map((item) => (
                                <div key={item.id} className="flex flex-col">
                                    <dt className="flex items-center gap-x-3 text-base font-semibold text-gray-900">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600">
                                            <item.icon className="h-6 w-6 text-white" aria-hidden="true" />
                                        </div>
                                        {item.title}
                                    </dt>
                                    <dd className="mt-4 flex flex-auto flex-col text-base text-gray-600">
                                        <p className="flex-auto">{item.description}</p>
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>
            </div>

            {/* Video Types Section */}
            <div id="video-types" className="bg-gray-50 py-24 sm:py-32">
                <div className="mx-auto max-w-7xl px-6 lg:px-8">
                    <div className="mx-auto max-w-2xl lg:text-center">
                        <h2 className="text-base font-semibold text-indigo-600">Video Types</h2>
                        <p className="mt-2 text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
                            Create Any Type of Video
                        </p>
                        <p className="mt-6 text-lg text-gray-600">
                            ReelzGen helps you create a wide variety of video formats to meet all your marketing needs.
                        </p>
                    </div>
                    <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-4xl">
                        <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-10 lg:max-w-none lg:grid-cols-3 lg:gap-y-16">
                            {videoTypes.map((type) => (
                                <div key={type.id} className="relative pl-16">
                                    <dt className="text-base font-semibold text-gray-900">
                                        <div className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600">
                                            <type.icon className="h-6 w-6 text-white" aria-hidden="true" />
                                        </div>
                                        {type.title}
                                    </dt>
                                    <dd className="mt-2 text-base text-gray-600">{type.description}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>
            </div>

            {/* Use Cases Section */}
            <div id="use-cases" className="bg-white py-24 sm:py-32">
                <div className="mx-auto max-w-7xl px-6 lg:px-8">
                    <div className="mx-auto max-w-2xl lg:text-center">
                        <h2 className="text-base font-semibold text-indigo-600">Use Cases</h2>
                        <p className="mt-2 text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
                            Perfect For Every Business
                        </p>
                        <p className="mt-6 text-lg text-gray-600">
                            See how different businesses and creators leverage ReelzGen to drive results.
                        </p>
                    </div>
                    <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-4xl">
                        <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-10 lg:max-w-none lg:grid-cols-2 lg:gap-y-16">
                            {useCases.map((useCase) => (
                                <div key={useCase.id} className="relative pl-16">
                                    <dt className="text-base font-semibold text-gray-900">
                                        <div
                                            className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600">
                                            <useCase.icon className="h-6 w-6 text-white" aria-hidden="true"/>
                                        </div>
                                        {useCase.title}
                                    </dt>
                                    <dd className="mt-2 text-base text-gray-600">{useCase.description}</dd>
                                </div>
                            ))}
                        </dl>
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
            </div>

            {/* Testimonials/Social Proof Section */}
            <div className="bg-gray-50 py-24 sm:py-32">
                <div className="mx-auto max-w-7xl px-6 lg:px-8">
                    <div className="mx-auto max-w-xl text-center">
                        <h2 className="text-base font-semibold leading-7 text-indigo-600">Testimonials</h2>
                        <p className="mt-2 text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
                            Loved by Content Creators
                        </p>
                    </div>
                    <div className="mx-auto mt-16 flow-root max-w-2xl sm:mt-20 lg:mx-0 lg:max-w-none">
                        <div className="-mt-8 sm:-mx-4 sm:columns-2 sm:text-[0] lg:columns-3">
                            <div className="pt-8 sm:inline-block sm:w-full sm:px-4">
                                <figure
                                    className="rounded-2xl bg-white p-8 text-sm leading-6 shadow-lg ring-1 ring-gray-900/5">
                                    <blockquote className="text-gray-900">
                                        <p>"ReelzGen has completely transformed our social media strategy. We're
                                            creating 3x more content in half the time, and our engagement is up 45%
                                            since we started using it."</p>
                                    </blockquote>
                                    <figcaption className="mt-6 flex items-center gap-x-4">
                                        <div>
                                            <div className="font-semibold text-gray-900">Sarah J.</div>
                                            <div className="text-gray-600">Marketing Director, Beauty Brand</div>
                                        </div>
                                    </figcaption>
                                </figure>
                            </div>
                            <div className="pt-8 sm:inline-block sm:w-full sm:px-4">
                                <figure className="rounded-2xl bg-white p-8 text-sm leading-6 shadow-lg ring-1 ring-gray-900/5">
                                    <blockquote className="text-gray-900">
                                        <p>"As a solo entrepreneur, I never had time to create professional video content. ReelzGen helps me create weeks of content in just one afternoon. It's been a game-changer for my business."</p>
                                    </blockquote>
                                    <figcaption className="mt-6 flex items-center gap-x-4">
                                        <div>
                                            <div className="font-semibold text-gray-900">Michael T.</div>
                                            <div className="text-gray-600">E-commerce Store Owner</div>
                                        </div>
                                    </figcaption>
                                </figure>
                            </div>
                            <div className="pt-8 sm:inline-block sm:w-full sm:px-4">
                                <figure className="rounded-2xl bg-white p-8 text-sm leading-6 shadow-lg ring-1 ring-gray-900/5">
                                    <blockquote className="text-gray-900">
                                        <p>"We've been able to deliver 60% more video content to our clients without increasing our team size. ReelzGen has become an essential part of our agency toolkit."</p>
                                    </blockquote>
                                    <figcaption className="mt-6 flex items-center gap-x-4">
                                        <div>
                                            <div className="font-semibold text-gray-900">Rachel D.</div>
                                            <div className="text-gray-600">Digital Agency Founder</div>
                                        </div>
                                    </figcaption>
                                </figure>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* FAQ Section */}
            <div id="faq" className="bg-white py-24 sm:py-32">
                <div className="mx-auto max-w-7xl px-6 lg:px-8">
                    <div className="mx-auto max-w-4xl divide-y divide-gray-900/10">
                        <h2 className="text-4xl font-semibold leading-10 tracking-tight text-gray-900 text-center">Frequently asked questions</h2>
                        <dl className="mt-10 space-y-6 divide-y divide-gray-900/10">
                            {faqs.map((faq, index) => (
                                <div key={index} className="pt-6">
                                    <dt>
                                        <div className="flex items-start">
                                            <div className="flex h-7 items-center">
                                                <QuestionMarkCircleIcon className="h-6 w-6 text-indigo-600" aria-hidden="true" />
                                            </div>
                                            <p className="ml-3 text-lg font-semibold leading-7 text-gray-900">{faq.question}</p>
                                        </div>
                                    </dt>
                                    <dd className="mt-2 ml-9 text-base leading-7 text-gray-600">{faq.answer}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>
            </div>

            {/*<div id="demo" className="bg-indigo-600">*/}
            {/*    <div className="px-6 py-24 sm:px-6 sm:py-32 lg:px-8">*/}
            {/*        <div className="mx-auto max-w-2xl text-center">*/}
            {/*            <h2 className="text-4xl font-semibold tracking-tight text-white">*/}
            {/*                Ready to supercharge your content creation?*/}
            {/*            </h2>*/}
            {/*            <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-indigo-100">*/}
            {/*                Join thousands of brands creating engaging videos that drive real business results.*/}
            {/*            </p>*/}
            {/*            <div className="mt-10 flex items-center justify-center gap-x-6">*/}
            {/*                <a*/}
            {/*                    href="#pricing"*/}
            {/*                    className="rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-indigo-600 shadow-sm hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"*/}
            {/*                >*/}
            {/*                    Get Started*/}
            {/*                </a>*/}
            {/*                <a href="https://cal.com/reelzgen/reelzgen-demo" className="text-sm font-semibold leading-6 text-white">*/}
            {/*                    Schedule Demo <span aria-hidden="true">→</span>*/}
            {/*                </a>*/}
            {/*            </div>*/}
            {/*        </div>*/}
            {/*    </div>*/}
            {/*</div>*/}

            {/* Pricing Section */}
            <PricingSection />

            {/* Footer Section */}
            <footer className="bg-gray-50 border-t border-gray-200">
                <div className="mx-auto max-w-7xl px-6 py-12 md:flex md:items-center md:justify-between lg:px-8">
                    <div className="flex justify-center space-x-6 md:order-2">
                        <a href="/terms-of-service" className="text-gray-600 hover:text-gray-900">
                            Terms of Service
                        </a>
                        <a href="/privacy-policy" className="text-gray-600 hover:text-gray-900">
                            Privacy Policy
                        </a>
                        <a href="mailto:team@reelzgen.com" className="text-gray-600 hover:text-gray-900">
                            Contact Us
                        </a>
                    </div>
                    <div className="mt-8 md:order-1 md:mt-0">
                        <p className="text-center text-xs leading-5 text-gray-500">
                            &copy; {new Date().getFullYear()} ReelzGen. All rights reserved.
                        </p>
                    </div>
                </div>
            </footer>
        </div>
    )
}
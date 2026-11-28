import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box as MBox } from "@mui/joy";
import { ArrowLeft, Home, Edit, Video, ChevronRight } from 'lucide-react';
import Sidebar from '../../src/components/Sidebar';

const EditorSelectionPage = () => {
    const navigate = useNavigate();

    // Navigation functions
    const goToAdvancedEditor = () => {
        navigate('/advanced-editor');
    };

    const goToVideoJoiner = () => {
        navigate('/simplevideo');
    };

    return (
        <MBox sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>
            {/* Sidebar */}
            <MBox
                sx={{
                    display: {xs: "none", sm: "block"},
                    width: "auto",
                }}
            >
                <Sidebar/>
            </MBox>

            <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
                <main className="flex-1 flex flex-col w-full h-full overflow-y-auto">
                    <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
                        {/* Breadcrumb navigation */}
                        <div className="flex items-center">
                            <nav className="pl-0" aria-label="breadcrumbs">
                                <ol className="flex items-center text-sm">
                                    <li>
                                        <a href="/dashboard" aria-label="Home" className="text-gray-500 hover:text-gray-700">
                                            <Home size={16} />
                                        </a>
                                    </li>
                                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                    <li>
                                        <a href="/dashboard" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                                            AI Studio
                                        </a>
                                    </li>
                                    <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                    <li><span className="text-gray-800 text-xs font-medium">Video Editors</span></li>
                                </ol>
                            </nav>
                        </div>

                        <div>
                            <a href="/dashboard" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                <ArrowLeft size={16} className="mr-1" />
                                Back to dashboard
                            </a>
                        </div>

                        {/* Page Header */}
                        <div className="mb-4">
                            <h1 className="text-3xl font-bold text-gray-800 bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">Choose Your Editor</h1>
                            <p className="text-gray-600 mt-1">Select the perfect tool for your video needs</p>
                        </div>

                        {/* Main content - Editor selection cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {/* Advanced Editor Card */}
                            <div
                                className="bg-white rounded-2xl shadow-lg overflow-hidden transition-all duration-300 hover:shadow-xl hover:translate-y-[-8px] cursor-pointer"
                                onClick={goToAdvancedEditor}
                            >
                                <div className="h-56 bg-gradient-to-br from-indigo-500 to-indigo-700 relative">
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <Edit size={64} className="text-white/70" />
                                    </div>
                                    <div className="absolute top-4 right-4 bg-white/90 text-indigo-600 px-3 py-1 rounded-full text-sm font-semibold">
                                        Advanced
                                    </div>
                                </div>

                                <div className="p-6">
                                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Advanced Editor</h2>
                                    <p className="text-gray-600 mb-6">
                                        Full-featured video editor with complete creative control. Perfect for complex projects and professional results.
                                    </p>
                                    <button
                                        onClick={goToAdvancedEditor}
                                        className="w-full py-3 px-4 rounded-lg text-center text-white font-medium bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 transition-all shadow-md hover:shadow-lg"
                                    >
                                        Open Advanced Editor
                                    </button>
                                </div>
                            </div>

                            {/* Portrait Video Joiner Card */}
                            <div
                                className="bg-white rounded-2xl shadow-lg overflow-hidden transition-all duration-300 hover:shadow-xl hover:translate-y-[-8px] cursor-pointer"
                                onClick={goToVideoJoiner}
                            >
                                <div className="h-56 bg-gradient-to-br from-purple-500 to-purple-700 relative">
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="flex items-center gap-2">
                                            <div className="w-12 h-24 bg-white/20 rounded-lg"></div>
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                                            </svg>
                                            <div className="w-12 h-24 bg-white/20 rounded-lg"></div>
                                        </div>
                                    </div>
                                    <div className="absolute top-4 right-4 bg-white/90 text-purple-600 px-3 py-1 rounded-full text-sm font-semibold">
                                        Quick & Easy
                                    </div>
                                </div>

                                <div className="p-6">
                                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Portrait Video Joiner</h2>
                                    <p className="text-gray-600 mb-6">
                                        Simply join two portrait videos together with optional transitions. Fast, easy, and perfect for social media.
                                    </p>
                                    <button
                                        onClick={goToVideoJoiner}
                                        className="w-full py-3 px-4 rounded-lg text-center text-white font-medium bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 transition-all shadow-md hover:shadow-lg"
                                    >
                                        Open Portrait Video Joiner
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </MBox>
    );
};

export default EditorSelectionPage;
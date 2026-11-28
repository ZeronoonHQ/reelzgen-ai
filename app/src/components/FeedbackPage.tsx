import React, { useState } from 'react';
import supabase from '../../utils/supabase.ts'
import CssBaseline from "@mui/joy/CssBaseline";
import {Box} from "@mui/joy";
import Sidebar from "./Sidebar.tsx";
import {CssVarsProvider} from "@mui/joy/styles";
import Header from "./Header.tsx";


const FeedbackPage: React.FC = () => {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('Bug');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        // Insert feedback into Supabase
        const { error } = await supabase.from('feedback').insert([
            {
                title,
                description,
                category,
                // user_id: supabase.auth.user()?.id,
            },
        ]);

        if (error) {
            console.error('Error submitting feedback:', error.message);
            setMessage('An error occurred while submitting your feedback.');
        } else {
            setMessage('Thank you for your feedback!');
            // Reset form fields
            setTitle('');
            setDescription('');
            setCategory('Bug');
        }

        setLoading(false);
    };

    return (
        <CssVarsProvider disableTransitionOnChange>
            <CssBaseline />
            <Box sx={{ display: "flex", minHeight: "100dvh", backgroundColor: "#F5FAFF" }}>
                <Box
                    sx={{
                        display: { xs: 'none', sm: 'block' }, // Hide on extra small screens
                        width: 'auto', // Keep width dynamic for larger screens
                    }}
                >
            <Box
                    sx={{
                        display: { xs: 'none', sm: 'block' }, // Hide on extra small screens
                        width: 'auto', // Keep width dynamic for larger screens
                    }}
                >
                  <Sidebar />
                </Box>
                </Box>


                <Box sx={{flex: 1, display: "flex", flexDirection: "column", minWidth: 0}}>


                    <div>
                        <Header />

                        <header className="bg-white shadow">
                            <div className="max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                                <h1 className="text-3xl font-bold tracking-tight text-gray-900">Feedback</h1>
                            </div>
                        </header>


                        <div
                            className="min-h-screen flex items-center justify-center"
                            style={{backgroundColor: '#F5FAFF'}}
                        >


                            <div
                                className="bg-white shadow-md rounded px-8 pt-6 pb-8 mb-4"
                                style={{maxWidth: '600px', width: '100%'}}
                            >

                                <h1 className="text-2xl font-bold mb-6" style={{color: '#333333'}}>
                                    Submit Feedback or Report a Bug
                                </h1>
                                {message && (
                                    <p
                                        className={`mb-4 ${
                                            message.includes('Thank you') ? 'text-green-600' : 'text-red-600'
                                        }`}
                                    >
                                        {message}
                                    </p>
                                )}
                                <form onSubmit={handleSubmit}>
                                    {/* Title Field */}
                                    <div className="mb-4">
                                        <label className="block text-gray-700 text-sm font-bold mb-2" htmlFor="title">
                                            Title<span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            id="title"
                                            type="text"
                                            required
                                            value={title}
                                            onChange={(e) => setTitle(e.target.value)}
                                            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                                            placeholder="Enter the title"
                                        />
                                    </div>

                                    {/* Category Field */}
                                    <div className="mb-4">
                                        <label className="block text-gray-700 text-sm font-bold mb-2"
                                               htmlFor="category">
                                            Category<span className="text-red-500">*</span>
                                        </label>
                                        <select
                                            id="category"
                                            required
                                            value={category}
                                            onChange={(e) => setCategory(e.target.value)}
                                            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                                        >
                                            <option value="Bug">Bug</option>
                                            <option value="Feedback">Feedback</option>
                                            <option value="Feature Request">Feature Request</option>
                                        </select>
                                    </div>

                                    {/* Description Field */}
                                    <div className="mb-6">
                                        <label className="block text-gray-700 text-sm font-bold mb-2"
                                               htmlFor="description">
                                            Description<span className="text-red-500">*</span>
                                        </label>
                                        <textarea
                                            id="description"
                                            required
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                                            placeholder="Describe your feedback or the bug in detail"
                                            rows={5}
                                        />
                                    </div>

                                    {/* Submit Button */}
                                    <div className="flex items-center justify-between">
                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className={`${
                                                loading ? 'bg-gray-300' : 'bg-gray-500 hover:bg-gray-700'
                                            } text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline`}
                                        >
                                            {loading ? 'Submitting...' : 'Submit'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                </Box>
            </Box>
        </CssVarsProvider>
);
};

export default FeedbackPage;
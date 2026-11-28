import React, { useEffect, useState } from 'react';
import supabase from '../../utils/supabase.ts'
import { Button, Box, Snackbar, Alert } from '@mui/joy';
import Header from './Header.tsx';
import CssBaseline from "@mui/joy/CssBaseline";
import Sidebar from "./Sidebar.tsx";
import {CssVarsProvider} from "@mui/joy/styles";

type Item = {
    id: number;
    title: string;
    content: string;
    deleted_at: string | null;
};

const TrashList: React.FC = () => {
    const [items, setItems] = useState<Item[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [view, setView] = useState<'video'>('video'); // Toggle view
    const [snackbarOpen, setSnackbarOpen] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState('');

    useEffect(() => {
        fetchTrashedItems();
    }, ['videos']);

    const fetchTrashedItems = async () => {
        setLoading(true);

        const { data, error } = await supabase
            .from('videos')
            .select('*')
            .not('deleted_at', 'is', null);

        if (error) {
            console.error(`Error fetching trashed videos`, error.message);
        } else {
            setItems(data || []);
        }
        setLoading(false);
    };

    const handleRestore = async (id: number) => {
        try {
            const tableName = 'videos';
            const { error } = await supabase
                .from(tableName)
                .update({ deleted_at: null })
                .eq('id', id);

            if (error) {
                console.error(`Error restoring ${view.slice(0, -1)}:`, error.message);
                return;
            }

            setItems((prevItems) => prevItems.filter((item) => item.id !== id));
        } catch (error) {
            console.error(`Error restoring ${view.slice(0, -1)}:`, error);
        }
    };

    const handlePermanentDelete = async (id: number) => {
        try {
            const tableName = 'videos';
            const { error } = await supabase.from(tableName).delete().eq('id', id);

            if (error) {
                console.error(`Error deleting ${view.slice(0, -1)} permanently:`, error.message);
                return;
            }

            setItems((prevItems) => prevItems.filter((item) => item.id !== id));
        } catch (error) {
            console.error(`Error deleting ${view.slice(0, -1)} permanently:`, error);
        }
    };

    const handleClearAll = async () => {
        try {
            const tableName = 'videos';
            const { error } = await supabase
                .from(tableName)
                .delete()
                .not('deleted_at', 'is', null);

            if (error) {
                console.error(`Error clearing all trashed ${view}:`, error.message);
                return;
            }

            setItems([]); // Clear the local state
            setSnackbarMessage(`All trashed ${view} have been cleared.`);
            setSnackbarOpen(true); // Open snackbar
        } catch (error) {
            console.error(`Error clearing all trashed ${view}:`, error);
        }
    };

    const handleSnackbarClose = () => {
        setSnackbarOpen(false);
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


                <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <div>
            <Header />

            <header className="bg-white shadow">
                <div className="max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Trash</h1>
                </div>
            </header>

            {/* Toggle Switch */}
            <Box className="flex items-center justify-center py-9">
                <button
                    className={`relative flex items-center justify-center w-36 h-12 px-4  border ${
                        view === 'video' ? 'bg-gray-700 text-white' : 'bg-gray-200'
                    } transition-all duration-300`}
                    onClick={() => setView('video')}
                >
                    Videos
                </button>
                
            </Box>

            {/* Clear All Button */}
            <Box className="flex justify-center mb-4">
                <Button
                    variant="soft"
                    color="danger"
                    onClick={handleClearAll}
                    className="w-auto"
                >
                    Clear All Videos
                </Button>
            </Box>

            <div className="video-list">
                {loading ? (
                    <p>Loading trashed videos...</p>
                ) : items.length > 0 ? (
                    items.map((item) => (
                        <div key={item.id} className="note-box">
                            <h2 className="note-box-title">{item.title}</h2>
                            {/* Render HTML content */}
                            <div
                                className="note-box-content"
                                dangerouslySetInnerHTML={{ __html: item.content }}
                            />
                            <Box className="flex flex-col gap-2 mt-4">
                                <Button
                                    variant="soft"
                                    color="primary"
                                    onClick={() => handleRestore(item.id)}
                                    className="w-full"
                                >
                                    Restore
                                </Button>
                                <Button
                                    variant="soft"
                                    color="danger"
                                    onClick={() => handlePermanentDelete(item.id)}
                                    className="w-full"
                                >
                                    Delete Permanently
                                </Button>
                            </Box>
                        </div>
                    ))
                ) : (
                    <p>No trashed videos found.</p>
                )}
            </div>

            {/* Snackbar */}
            <Snackbar
                open={snackbarOpen}
                autoHideDuration={3000}
                onClose={handleSnackbarClose}
            >
                <Alert
                    sx={{ width: '100%' }}
                >
                    {snackbarMessage}
                </Alert>
            </Snackbar>
        </div>
                </Box>
            </Box>
        </CssVarsProvider>
    );
};

export default TrashList;
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from "react-router-dom";
import { Box as MBox } from "@mui/joy";
import { Play, FolderPlus, Upload, Grid, List, ChevronRight, ArrowLeft, Home, Trash2, MoreVertical, Folder, FileVideo, FileImage, File, AlertCircle, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import Sidebar from '../components/Sidebar';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { API_URL } from '@/config';

// Logger utility
const logger = {
    info: (message, data) => {
        console.log(`[ASSETS PAGE INFO] ${message}`, data || '');
    },
    warn: (message, data) => {
        console.warn(`[ASSETS PAGE WARNING] ${message}`, data || '');
    },
    error: (message, error) => {
        console.error(`[ASSETS PAGE ERROR] ${message}`, error || '');
    },
    debug: (message, data) => {
        console.debug(`[ASSETS PAGE DEBUG] ${message}`, data || '');
    }
};

const BrandAssetsPage = () => {
    const router = useNavigate();
    const [userId, setUserId] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [view, setView] = useState('grid'); // 'grid' or 'list'
    const [createFolderOpen, setCreateFolderOpen] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [selectedFolder, setSelectedFolder] = useState(null);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [isUploading, setIsUploading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedItems, setSelectedItems] = useState([]);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [currentPath, setCurrentPath] = useState([]);
    const fileInputRef = useRef(null);

    // Assets state
    const [folders, setFolders] = useState([]);
    const [files, setFiles] = useState([]);
    const [predefinedFolders, setPredefinedFolders] = useState([
        { id: 'broll', name: 'Broll', type: 'system', count: 0 },
        { id: 'logos', name: 'Logos', type: 'system', count: 0 },
        { id: 'product-images', name: 'Product Images', type: 'system', count: 0 },
        { id: 'audio', name: 'Audio', type: 'system', count: 0 },
        { id: 'thumbnails', name: 'Thumbnails', type: 'system', count: 0 }
    ]);

    // Fetch user authentication
    useEffect(() => {
        logger.info('Fetching user authentication data');
        const fetchUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    logger.info('User authenticated successfully', { userId: user.id });
                    setUserId(user.id);
                } else {
                    logger.error("No authenticated user found");
                    toast.error("Authentication required. Please log in again.");
                    router('/login');
                }
            } catch (error) {
                logger.error("Error fetching user authentication", error);
                toast.error("Failed to retrieve user information");
            }
        };

        fetchUser();
    }, [router]);

    // Fetch folders and files when userId or currentPath changes
    useEffect(() => {
        if (!userId) return;

        const fetchAssets = async () => {
            setIsLoading(true);
            try {
                // Get current folder id (last item in path or null for root)
                const currentFolderId = currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null;

                // Fetch user-created folders in current directory
                const { data: folderData, error: folderError } = await supabase
                    .from('asset_folders')
                    .select('*')
                    .eq('user_id', userId)
                    .eq('parent_folder_id', currentFolderId);

                if (folderError) throw folderError;

                // Fetch files in current directory
                const { data: fileData, error: fileError } = await supabase
                    .from('assets')
                    .select('*')
                    .eq('user_id', userId)
                    .eq('folder_id', currentFolderId);

                if (fileError) throw fileError;

                // If we're at root, include predefined folders
                if (!currentFolderId) {
                    // Get file counts for predefined folders
                    const updatedPredefinedFolders = await Promise.all(
                        predefinedFolders.map(async (folder) => {
                            const { count, error } = await supabase
                                .from('assets')
                                .select('*', { count: 'exact', head: true })
                                .eq('user_id', userId)
                                .eq('category', folder.id);

                            return {
                                ...folder,
                                count: error ? 0 : count
                            };
                        })
                    );

                    setPredefinedFolders(updatedPredefinedFolders);
                    setFolders(folderData || []);
                } else {
                    setFolders(folderData || []);
                }

                setFiles(fileData || []);
            } catch (error) {
                logger.error('Error fetching assets', error);
                toast.error('Failed to load assets');
            } finally {
                setIsLoading(false);
            }
        };

        fetchAssets();
    }, [userId, currentPath, predefinedFolders]);

    const navigateToFolder = (folder) => {
        if (folder.type === 'system') {
            // For predefined folders, filter by category but don't change path
            setSelectedFolder(folder);
            fetchAssetsByCategory(folder.id);
        } else {
            // For user-created folders, navigate into them
            setCurrentPath([...currentPath, folder]);
            setSelectedFolder(null);
        }
    };

    const fetchAssetsByCategory = async (category) => {
        setIsLoading(true);
        try {
            const { data, error } = await supabase
                .from('assets')
                .select('*')
                .eq('user_id', userId)
                .eq('category', category);

            if (error) throw error;

            setFiles(data || []);
            setFolders([]);
        } catch (error) {
            logger.error('Error fetching category assets', error);
            toast.error('Failed to load category assets');
        } finally {
            setIsLoading(false);
        }
    };

    const navigateUp = () => {
        if (selectedFolder) {
            // If we're in a category view, go back to root
            setSelectedFolder(null);
            setCurrentPath([]);
        } else if (currentPath.length > 0) {
            // If we're in a folder, go up one level
            setCurrentPath(currentPath.slice(0, -1));
        }
    };

    const navigateToBreadcrumb = (index) => {
        setCurrentPath(currentPath.slice(0, index + 1));
    };

    const handleCreateFolder = async () => {
        if (!newFolderName.trim()) {
            toast.error('Please enter a folder name');
            return;
        }

        try {
            const parentFolderId = currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null;

            const { data, error } = await supabase
                .from('asset_folders')
                .insert([
                    {
                        name: newFolderName.trim(),
                        user_id: userId,
                        parent_folder_id: parentFolderId,
                        created_at: new Date()
                    }
                ])
                .select();

            if (error) throw error;

            setFolders([...folders, data[0]]);
            toast.success('Folder created successfully');
            setCreateFolderOpen(false);
            setNewFolderName('');
        } catch (error) {
            logger.error('Error creating folder', error);
            toast.error('Failed to create folder');
        }
    };

    const handleFileSelect = (e) => {
        if (e.target.files) {
            const filesArray = Array.from(e.target.files);
            setSelectedFiles(filesArray);
        }
    };

    const handleUpload = async () => {
        if (selectedFiles.length === 0) {
            toast.error('Please select files to upload');
            return;
        }

        setIsUploading(true);
        setUploadProgress(0);

        try {
            for (let i = 0; i < selectedFiles.length; i++) {
                const file = selectedFiles[i];
                const progress = Math.round(((i + 0.5) / selectedFiles.length) * 100);
                setUploadProgress(progress);

                // First upload to API endpoint
                const formData = new FormData();
                formData.append('file', file);

                const response = await fetch(`${API_URL}/upload`, {
                    method: 'POST',
                    body: formData
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Upload failed');
                }

                const uploadResult = await response.json();

                // Determine file type
                let fileType = 'other';
                if (file.type.startsWith('image/')) fileType = 'image';
                if (file.type.startsWith('video/')) fileType = 'video';
                if (file.type.startsWith('audio/')) fileType = 'audio';

                // Determine category (if in a predefined folder)
                let category = null;
                if (selectedFolder && selectedFolder.type === 'system') {
                    category = selectedFolder.id;
                }

                // Then store the metadata in Supabase
                const { data, error } = await supabase
                    .from('assets')
                    .insert([
                        {
                            name: file.name,
                            url: uploadResult.url,
                            s3_key: uploadResult.key,
                            type: fileType,
                            size: file.size,
                            user_id: userId,
                            folder_id: currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null,
                            category: category,
                            created_at: new Date()
                        }
                    ])
                    .select();

                if (error) throw error;

                // Update files state
                setFiles(prevFiles => [...prevFiles, data[0]]);
            }

            toast.success(`Successfully uploaded ${selectedFiles.length} file(s)`);
            setUploadProgress(100);
            setUploadDialogOpen(false);
            setSelectedFiles([]);
            setTimeout(() => {
                setIsUploading(false);
                setUploadProgress(0);
            }, 1000);
        } catch (error) {
            logger.error('Error uploading files', error);
            toast.error(`Upload failed: ${error.message}`);
            setIsUploading(false);
        }
    };

    const handleDeleteSelected = async () => {
        try {
            if (selectedItems.length === 0) return;

            const filesToDelete = selectedItems.filter(item => item.type !== 'folder');
            const foldersToDelete = selectedItems.filter(item => item.type === 'folder');

            // Delete files from Supabase
            if (filesToDelete.length > 0) {
                const { error: deleteError } = await supabase
                    .from('assets')
                    .delete()
                    .in('id', filesToDelete.map(file => file.id));

                if (deleteError) throw deleteError;

                // Update files state
                setFiles(files.filter(file => !filesToDelete.some(f => f.id === file.id)));
            }

            // Delete folders from Supabase
            if (foldersToDelete.length > 0) {
                const { error: folderDeleteError } = await supabase
                    .from('asset_folders')
                    .delete()
                    .in('id', foldersToDelete.map(folder => folder.id));

                if (folderDeleteError) throw folderDeleteError;

                // Update folders state
                setFolders(folders.filter(folder => !foldersToDelete.some(f => f.id === folder.id)));
            }

            toast.success(`Deleted ${selectedItems.length} item(s)`);
            setSelectedItems([]);
            setConfirmDeleteOpen(false);
        } catch (error) {
            logger.error('Error deleting items', error);
            toast.error('Failed to delete items');
        }
    };

    const toggleItemSelection = (item) => {
        if (selectedItems.some(selected => selected.id === item.id && selected.type === item.type)) {
            setSelectedItems(selectedItems.filter(selected => !(selected.id === item.id && selected.type === item.type)));
        } else {
            setSelectedItems([...selectedItems, item]);
        }
    };

    const filteredFolders = folders.filter(folder =>
        folder.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredFiles = files.filter(file =>
        file.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredPredefinedFolders = currentPath.length === 0 && !selectedFolder ?
        predefinedFolders.filter(folder =>
            folder.name.toLowerCase().includes(searchQuery.toLowerCase())
        ) : [];

    const FileIcon = ({ type }) => {
        switch (type) {
            case 'video':
                return <FileVideo size={20} className="text-blue-500" />;
            case 'image':
                return <FileImage size={20} className="text-green-500" />;
            default:
                return <File size={20} className="text-gray-500" />;
        }
    };

    const formatFileSize = (bytes) => {
        if (bytes < 1024) return bytes + ' B';
        else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
        else if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
        else return (bytes / 1073741824).toFixed(1) + ' GB';
    };

    const getFilePreview = (file) => {
        if (file.type === 'image') {
            return (
                <div className="relative w-full h-28 bg-gray-100 rounded overflow-hidden">
                    <img src={file.url} alt={file.name} className="w-full h-full object-cover" />
                </div>
            );
        } else if (file.type === 'video') {
            return (
                <div className="relative w-full h-28 bg-gray-100 rounded overflow-hidden">
                    <video src={file.url} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-10 h-10 bg-black bg-opacity-50 rounded-full flex items-center justify-center">
                            <Play size={16} className="text-white" />
                        </div>
                    </div>
                </div>
            );
        } else {
            return (
                <div className="w-full h-28 bg-gray-100 rounded flex items-center justify-center">
                    <FileIcon type={file.type} size={32} />
                </div>
            );
        }
    };

    return (
        <MBox sx={{display: "flex", minHeight: "100vh", backgroundColor: "#F5FAFF"}}>
            {/* Sidebar: Visible only on small and larger screens */}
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
                    <div className="flex flex-col gap-4 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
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
                                    <li><span className="text-gray-800 text-xs font-medium">Brand Assets</span></li>

                                    {/* Dynamic breadcrumbs based on currentPath */}
                                    {currentPath.map((folder, index) => (
                                        <React.Fragment key={folder.id}>
                                            <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                            <li>
                                                <button
                                                    onClick={() => navigateToBreadcrumb(index)}
                                                    className="text-gray-800 text-xs font-medium hover:text-purple-600"
                                                >
                                                    {folder.name}
                                                </button>
                                            </li>
                                        </React.Fragment>
                                    ))}

                                    {/* Show selected folder in breadcrumbs if applicable */}
                                    {selectedFolder && (
                                        <>
                                            <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                                            <li><span className="text-purple-600 text-xs font-medium">{selectedFolder.name}</span></li>
                                        </>
                                    )}
                                </ol>
                            </nav>
                        </div>

                        {(currentPath.length > 0 || selectedFolder) && (
                            <div>
                                <button
                                    onClick={navigateUp}
                                    className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800"
                                >
                                    <ArrowLeft size={16} className="mr-1" />
                                    Back to {currentPath.length > 1 ? currentPath[currentPath.length - 2].name : 'All Assets'}
                                </button>
                            </div>
                        )}

                        {/* Page Header */}
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="text-2xl font-bold">
                                    {selectedFolder ? selectedFolder.name :
                                        currentPath.length > 0 ? currentPath[currentPath.length - 1].name :
                                            'Brand Assets'}
                                </h1>
                                <p className="text-gray-600 mt-1">
                                    {selectedFolder ? `Category: ${selectedFolder.name}` :
                                        currentPath.length > 0 ? 'Folder contents' :
                                            'Upload and manage your brand assets'}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {/* View toggle */}
                                <div className="flex items-center border rounded-lg overflow-hidden">
                                    <button
                                        className={`p-2 ${view === 'grid' ? 'bg-purple-100 text-purple-700' : 'bg-white text-gray-600'}`}
                                        onClick={() => setView('grid')}
                                    >
                                        <Grid size={16} />
                                    </button>
                                    <button
                                        className={`p-2 ${view === 'list' ? 'bg-purple-100 text-purple-700' : 'bg-white text-gray-600'}`}
                                        onClick={() => setView('list')}
                                    >
                                        <List size={16} />
                                    </button>
                                </div>

                                {/* Create folder button */}
                                <Button
                                    variant="outline"
                                    onClick={() => setCreateFolderOpen(true)}
                                    className="flex items-center gap-1"
                                >
                                    <FolderPlus size={16} /> New Folder
                                </Button>

                                {/* Upload button */}
                                <Button
                                    onClick={() => setUploadDialogOpen(true)}
                                    className="flex items-center gap-1"
                                >
                                    <Upload size={16} /> Upload Files
                                </Button>
                            </div>
                        </div>

                        {/* Search and bulk actions */}
                        <div className="flex items-center justify-between">
                            <div className="relative w-full max-w-md">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                                <Input
                                    placeholder="Search assets..."
                                    className="pl-10"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>

                            {selectedItems.length > 0 && (
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-600">{selectedItems.length} selected</span>
                                    <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() => setConfirmDeleteOpen(true)}
                                        className="flex items-center gap-1"
                                    >
                                        <Trash2 size={14} /> Delete
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Main content */}
                        {isLoading ? (
                            <div className="flex justify-center items-center h-64">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-700"></div>
                            </div>
                        ) : (
                            <>
                                {/* Empty state */}
                                {filteredFolders.length === 0 && filteredFiles.length === 0 && filteredPredefinedFolders.length === 0 && (
                                    <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-gray-300 rounded-lg p-6">
                                        <div className="bg-gray-100 p-4 rounded-full mb-4">
                                            <AlertCircle size={24} className="text-gray-500" />
                                        </div>
                                        <h3 className="text-lg font-medium text-gray-700 mb-1">No assets found</h3>
                                        <p className="text-gray-500 text-center max-w-md mb-4">
                                            {searchQuery ?
                                                `No assets matching "${searchQuery}"` :
                                                "Upload files or create folders to organize your brand assets"}
                                        </p>
                                        <div className="flex gap-3">
                                            <Button
                                                variant="outline"
                                                onClick={() => setCreateFolderOpen(true)}
                                                className="flex items-center gap-1"
                                            >
                                                <FolderPlus size={16} /> New Folder
                                            </Button>
                                            <Button
                                                onClick={() => setUploadDialogOpen(true)}
                                                className="flex items-center gap-1"
                                            >
                                                <Upload size={16} /> Upload Files
                                            </Button>
                                        </div>
                                    </div>
                                )}

                                {/* Grid view */}
                                {view === 'grid' && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                        {/* Predefined folders (only at root) */}
                                        {currentPath.length === 0 && !selectedFolder && filteredPredefinedFolders.map(folder => (
                                            <div key={folder.id} className="relative group">
                                                <Card
                                                    className="cursor-pointer hover:shadow-md transition-all duration-300"
                                                    onClick={() => navigateToFolder(folder)}
                                                >
                                                    <CardContent className="p-4">
                                                        <div className="flex flex-col items-center text-center">
                                                            <div className="w-20 h-20 bg-purple-100 rounded-lg flex items-center justify-center mb-3">
                                                                <Folder size={40} className="text-purple-500" />
                                                            </div>
                                                            <h3 className="font-medium text-gray-800 mb-1">{folder.name}</h3>
                                                            <p className="text-xs text-gray-500">{folder.count} items</p>
                                                        </div>
                                                    </CardContent>
                                                </Card>

                                                {/* Selection checkbox */}
                                                <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    {/* System folders can't be selected/deleted */}
                                                </div>
                                            </div>
                                        ))}

                                        {/* User folders */}
                                        {filteredFolders.map(folder => (
                                            <div key={folder.id} className="relative group">
                                                <Card
                                                    className={`cursor-pointer hover:shadow-md transition-all duration-300 ${
                                                        selectedItems.some(item => item.id === folder.id && item.type === 'folder')
                                                            ? 'ring-2 ring-purple-500'
                                                            : ''
                                                    }`}
                                                    onClick={() => navigateToFolder(folder)}
                                                >
                                                    <CardContent className="p-4">
                                                        <div className="flex flex-col items-center text-center">
                                                            <div className="w-20 h-20 bg-blue-100 rounded-lg flex items-center justify-center mb-3">
                                                                <Folder size={40} className="text-blue-500" />
                                                            </div>
                                                            <h3 className="font-medium text-gray-800 mb-1">{folder.name}</h3>
                                                            <p className="text-xs text-gray-500">User folder</p>
                                                        </div>
                                                    </CardContent>
                                                </Card>

                                                {/* Selection checkbox */}
                                                <div
                                                    className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        toggleItemSelection({...folder, type: 'folder'});
                                                    }}
                                                >
                                                    <Checkbox
                                                        checked={selectedItems.some(item => item.id === folder.id && item.type === 'folder')}
                                                    />
                                                </div>
                                            </div>
                                        ))}

                                        {/* Files */}
                                        {filteredFiles.map(file => (
                                            <div key={file.id} className="relative group">
                                                <Card
                                                    className={`cursor-pointer hover:shadow-md transition-all duration-300 ${
                                                        selectedItems.some(item => item.id === file.id && item.type !== 'folder')
                                                            ? 'ring-2 ring-purple-500'
                                                            : ''
                                                    }`}
                                                >
                                                    <CardContent className="p-4">
                                                        <div className="flex flex-col">
                                                            {getFilePreview(file)}
                                                            <h3 className="font-medium text-gray-800 mt-2 text-sm truncate" title={file.name}>
                                                                {file.name}
                                                            </h3>
                                                            <div className="flex items-center justify-between mt-1">
                                                                <span className="text-xs text-gray-500 flex items-center gap-1">
                                                                    <FileIcon type={file.type} />
                                                                    {formatFileSize(file.size)}
                                                                </span>
                                                                <span className="text-xs text-gray-500">{new Date(file.created_at).toLocaleDateString()}</span>
                                                            </div>
                                                        </div>
                                                    </CardContent>
                                                </Card>

                                                    {/* File actions */}
                                                    <div
                                                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                                                    <MoreVertical size={14} />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuItem
                                                                    onClick={() => window.open(file.url, '_blank')}
                                                                >
                                                                    View
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    onClick={() => {
                                                                        const a = document.createElement('a');
                                                                        a.href = file.url;
                                                                        a.download = file.name;
                                                                        a.click();
                                                                    }}
                                                                >
                                                                    Download
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    className="text-red-600"
                                                                    onClick={() => {
                                                                        toggleItemSelection(file);
                                                                        setConfirmDeleteOpen(true);
                                                                    }}
                                                                >
                                                                    Delete
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>

                                                    {/* Selection checkbox */}
                                                    <div
                                                        className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            toggleItemSelection(file);
                                                        }}
                                                    >
                                                        <Checkbox
                                                            checked={selectedItems.some(item => item.id === file.id && item.type !== 'folder')}
                                                        />
                                                    </div>
                                            </div>
                                            ))}
                                    </div>
                                )}

                                {/* List view */}
                                {view === 'list' && (
                                    <Card>
                                        <div className="overflow-hidden">
                                            <table className="w-full table-auto border-collapse">
                                                <thead className="bg-gray-50 border-b border-gray-200">
                                                <tr>
                                                    <th className="w-10 px-4 py-3 text-left">
                                                        {(filteredFolders.length > 0 || filteredFiles.length > 0 || filteredPredefinedFolders.length > 0) && (
                                                            <Checkbox
                                                                checked={
                                                                    selectedItems.length > 0 &&
                                                                    selectedItems.length === (filteredFolders.length + filteredFiles.length)
                                                                }
                                                                onCheckedChange={(checked) => {
                                                                    if (checked) {
                                                                        const allSelectableItems = [
                                                                            ...filteredFolders.map(folder => ({...folder, type: 'folder'})),
                                                                            ...filteredFiles
                                                                        ];
                                                                        setSelectedItems(allSelectableItems);
                                                                    } else {
                                                                        setSelectedItems([]);
                                                                    }
                                                                }}
                                                            />
                                                        )}
                                                    </th>
                                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Size</th>
                                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Modified</th>
                                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"></th>
                                                </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200">
                                                {/* Predefined folders */}
                                                {currentPath.length === 0 && !selectedFolder && filteredPredefinedFolders.map(folder => (
                                                    <tr key={folder.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => navigateToFolder(folder)}>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            {/* System folders can't be selected/deleted */}
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <div className="flex items-center">
                                                                <Folder size={18} className="mr-2 text-purple-500" />
                                                                <div className="text-sm font-medium text-gray-900">{folder.name}</div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">System Folder</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">{folder.count} items</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">-</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <div className="flex justify-end">
                                                                <ChevronRight size={18} className="text-gray-400" />
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}

                                                {/* User folders */}
                                                {filteredFolders.map(folder => (
                                                    <tr
                                                        key={folder.id}
                                                        className={`hover:bg-gray-50 cursor-pointer ${
                                                            selectedItems.some(item => item.id === folder.id && item.type === 'folder') ? 'bg-purple-50' : ''
                                                        }`}
                                                        onClick={() => navigateToFolder(folder)}
                                                    >
                                                        <td className="px-4 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                            <Checkbox
                                                                checked={selectedItems.some(item => item.id === folder.id && item.type === 'folder')}
                                                                onCheckedChange={(checked) => {
                                                                    toggleItemSelection({...folder, type: 'folder'});
                                                                }}
                                                            />
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <div className="flex items-center">
                                                                <Folder size={18} className="mr-2 text-blue-500" />
                                                                <div className="text-sm font-medium text-gray-900">{folder.name}</div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">Folder</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">-</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">{new Date(folder.created_at).toLocaleDateString()}</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <div className="flex justify-end">
                                                                <ChevronRight size={18} className="text-gray-400" />
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}

                                                {/* Files */}
                                                {filteredFiles.map(file => (
                                                    <tr
                                                        key={file.id}
                                                        className={`hover:bg-gray-50 cursor-pointer ${
                                                            selectedItems.some(item => item.id === file.id && item.type !== 'folder') ? 'bg-purple-50' : ''
                                                        }`}
                                                        onClick={() => window.open(file.url, '_blank')}
                                                    >
                                                        <td className="px-4 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                            <Checkbox
                                                                checked={selectedItems.some(item => item.id === file.id && item.type !== 'folder')}
                                                                onCheckedChange={() => {
                                                                    toggleItemSelection(file);
                                                                }}
                                                            />
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <div className="flex items-center">
                                                                <FileIcon type={file.type} />
                                                                <div className="text-sm font-medium text-gray-900 ml-2">{file.name}</div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">{file.type.charAt(0).toUpperCase() + file.type.slice(1)}</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">{formatFileSize(file.size)}</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="text-sm text-gray-500">{new Date(file.created_at).toLocaleDateString()}</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                            <div className="flex justify-end">
                                                                <DropdownMenu>
                                                                    <DropdownMenuTrigger asChild>
                                                                        <Button variant="ghost" size="icon" className="h-8 w-8">
                                                                            <MoreVertical size={14} />
                                                                        </Button>
                                                                    </DropdownMenuTrigger>
                                                                    <DropdownMenuContent align="end">
                                                                        <DropdownMenuItem
                                                                            onClick={() => window.open(file.url, '_blank')}
                                                                        >
                                                                            View
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuItem
                                                                            onClick={() => {
                                                                                const a = document.createElement('a');
                                                                                a.href = file.url;
                                                                                a.download = file.name;
                                                                                a.click();
                                                                            }}
                                                                        >
                                                                            Download
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuItem
                                                                            className="text-red-600"
                                                                            onClick={() => {
                                                                                toggleItemSelection(file);
                                                                                setConfirmDeleteOpen(true);
                                                                            }}
                                                                        >
                                                                            Delete
                                                                        </DropdownMenuItem>
                                                                    </DropdownMenuContent>
                                                                </DropdownMenu>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}

                                                {/* Empty state */}
                                                {filteredFolders.length === 0 && filteredFiles.length === 0 && filteredPredefinedFolders.length === 0 && (
                                                    <tr>
                                                        <td colSpan={6} className="px-4 py-10 text-center">
                                                            <p className="text-gray-500">No items found</p>
                                                        </td>
                                                    </tr>
                                                )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </Card>
                                )}
                            </>
                        )}

                        {/* Create folder dialog */}
                        <Dialog open={createFolderOpen} onOpenChange={setCreateFolderOpen}>
                            <DialogContent className="sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle>Create New Folder</DialogTitle>
                                    <DialogDescription>
                                        Enter a name for your new folder.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="name" className="text-right">
                                            Name
                                        </Label>
                                        <Input
                                            id="name"
                                            value={newFolderName}
                                            onChange={(e) => setNewFolderName(e.target.value)}
                                            className="col-span-3"
                                            placeholder="My Folder"
                                            autoFocus
                                        />
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setCreateFolderOpen(false)}>Cancel</Button>
                                    <Button type="submit" onClick={handleCreateFolder}>Create Folder</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>

                        {/* Upload files dialog */}
                        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
                            <DialogContent className="sm:max-w-lg">
                                <DialogHeader>
                                    <DialogTitle>Upload Files</DialogTitle>
                                    <DialogDescription>
                                        Upload files to {selectedFolder ? selectedFolder.name : currentPath.length > 0 ? currentPath[currentPath.length - 1].name : 'Brand Assets'}
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="flex flex-col gap-4">
                                        {!selectedFiles.length && (
                                            <div
                                                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer"
                                                onClick={() => fileInputRef.current?.click()}
                                            >
                                                <div className="flex flex-col items-center justify-center gap-2">
                                                    <div className="bg-purple-100 p-3 rounded-full">
                                                        <Upload size={20} className="text-purple-600" />
                                                    </div>
                                                    <h3 className="text-lg font-medium">Drag and drop or click to upload</h3>
                                                    <p className="text-sm text-gray-500">
                                                        Upload files up to 100MB
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        <input
                                            type="file"
                                            multiple
                                            className="hidden"
                                            ref={fileInputRef}
                                            onChange={handleFileSelect}
                                            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                                        />

                                        {selectedFiles.length > 0 && (
                                            <div className="border rounded-lg divide-y">
                                                <div className="p-3 bg-gray-50 flex justify-between items-center">
                                                    <span className="text-sm font-medium">{selectedFiles.length} files selected</span>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setSelectedFiles([]);
                                                            if (fileInputRef.current) fileInputRef.current.value = '';
                                                        }}
                                                    >
                                                        Clear
                                                    </Button>
                                                </div>
                                                <div className="max-h-60 overflow-y-auto">
                                                    {selectedFiles.map((file, index) => (
                                                        <div key={index} className="p-3 flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <FileIcon type={file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'other'} />
                                                                <div>
                                                                    <p className="text-sm font-medium truncate max-w-xs">{file.name}</p>
                                                                    <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                                                                </div>
                                                            </div>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-7 w-7"
                                                                onClick={() => {
                                                                    setSelectedFiles(selectedFiles.filter((_, i) => i !== index));
                                                                }}
                                                            >
                                                                <Trash2 size={14} className="text-gray-500" />
                                                            </Button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {isUploading && (
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-sm">
                                                    <span>Uploading...</span>
                                                    <span>{uploadProgress}%</span>
                                                </div>
                                                <Progress value={uploadProgress} />
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button
                                        variant="outline"
                                        onClick={() => {
                                            setUploadDialogOpen(false);
                                            setSelectedFiles([]);
                                            if (fileInputRef.current) fileInputRef.current.value = '';
                                        }}
                                        disabled={isUploading}
                                    >
                                        Cancel
                                    </Button>
                                    {selectedFiles.length === 0 ? (
                                        <Button onClick={() => fileInputRef.current?.click()}>
                                            Select Files
                                        </Button>
                                    ) : (
                                        <Button type="submit" onClick={handleUpload} disabled={isUploading || selectedFiles.length === 0}>
                                            {isUploading ? 'Uploading...' : 'Upload'}
                                        </Button>
                                    )}
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>

                        {/* Confirm delete dialog */}
                        <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
                            <DialogContent className="sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle>Delete {selectedItems.length} item{selectedItems.length !== 1 ? 's' : ''}?</DialogTitle>
                                    <DialogDescription>
                                        This action cannot be undone. This will permanently delete the selected
                                        {selectedItems.length === 1 ? ' item' : ` ${selectedItems.length} items`}
                                        and any associated data.
                                    </DialogDescription>
                                </DialogHeader>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>Cancel</Button>
                                    <Button variant="destructive" onClick={handleDeleteSelected}>Delete</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </main>
            </div>
        </MBox>
);
};

export default BrandAssetsPage;
import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from '@/components/ui/button';
import { Input } from "@/components/ui/input";
import {
    Grid, List, Search, FileVideo, Upload, Folder, X,
    ChevronLeft, ChevronRight, MoreVertical, Play
} from 'lucide-react';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";

const AssetSelector = ({
                           isOpen,
                           onClose,
                           onSelectAsset,
                           userId,
                           allowedTypes = ['video'] // Array of allowed types: 'video', 'image', 'audio'
                       }) => {
    const [assets, setAssets] = useState([]);
    const [folders, setFolders] = useState([]);
    const [predefinedFolders, setPredefinedFolders] = useState([
        { id: 'broll', name: 'Broll', type: 'system', count: 0 },
        { id: 'videos', name: 'Videos', type: 'system', count: 0 }
    ]);
    const [currentPath, setCurrentPath] = useState([]);
    const [selectedFolder, setSelectedFolder] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [view, setView] = useState('grid');
    const [hoveredAsset, setHoveredAsset] = useState(null);
    const [playingPreview, setPlayingPreview] = useState(null);
    const videoRefs = useRef({});

    // Fetch assets when folder changes
    useEffect(() => {
        if (!userId || !isOpen) return;

        const fetchAssets = async () => {
            setIsLoading(true);
            try {
                // Get current folder id (last item in path or null for root)
                const currentFolderId = currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null;

                // If we're in a predefined folder, fetch by category
                if (selectedFolder && selectedFolder.type === 'system') {
                    const { data, error } = await supabase
                        .from('assets')
                        .select('*')
                        .eq('user_id', userId)
                        .eq('category', selectedFolder.id)
                        .in('type', allowedTypes);

                    if (error) throw error;
                    setAssets(data || []);
                    setFolders([]);
                } else {
                    // Fetch folders in current directory
                    const { data: folderData, error: folderError } = await supabase
                        .from('asset_folders')
                        .select('*')
                        .eq('user_id', userId)
                        .eq('parent_folder_id', currentFolderId);

                    if (folderError) throw folderError;

                    // Fetch files in current directory with allowed types
                    const { data: fileData, error: fileError } = await supabase
                        .from('assets')
                        .select('*')
                        .eq('user_id', userId)
                        .eq('folder_id', currentFolderId)
                        .in('type', allowedTypes);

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
                                    .eq('category', folder.id)
                                    .in('type', allowedTypes);

                                return {
                                    ...folder,
                                    count: error ? 0 : count
                                };
                            })
                        );

                        setPredefinedFolders(updatedPredefinedFolders.filter(folder => folder.count > 0));
                    }

                    setFolders(folderData || []);
                    setAssets(fileData || []);
                }
            } catch (error) {
                console.error('Error fetching assets', error);
                toast.error('Failed to load assets');
            } finally {
                setIsLoading(false);
            }
        };

        fetchAssets();
    }, [userId, currentPath, selectedFolder, isOpen, allowedTypes]);

    // Handle navigation to a folder
    const navigateToFolder = (folder) => {
        if (folder.type === 'system') {
            // For predefined folders, we just set the filter
            setSelectedFolder(folder);
            setPlayingPreview(null);
        } else {
            // For user folders, we navigate to them
            setCurrentPath([...currentPath, folder]);
            setSelectedFolder(null);
            setPlayingPreview(null);
        }
    };

    // Handle navigation up a level
    const navigateUp = () => {
        if (selectedFolder) {
            // If we're in a predefined folder, go back to root
            setSelectedFolder(null);
        } else if (currentPath.length > 0) {
            // If we're in a user folder, go up one level
            setCurrentPath(currentPath.slice(0, -1));
        }
        setPlayingPreview(null);
    };

    // Handle asset selection
    const handleAssetSelect = (asset) => {
        onSelectAsset(asset);
        onClose();
    };

    // Filter assets and folders based on search query
    const filteredAssets = assets.filter(asset =>
        asset.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredFolders = folders.filter(folder =>
        folder.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredPredefinedFolders = currentPath.length === 0 && !selectedFolder ?
        predefinedFolders.filter(folder =>
            folder.name.toLowerCase().includes(searchQuery.toLowerCase())
        ) : [];

    // Handle video preview play/pause
    const toggleVideoPreview = (assetId) => {
        // If already playing, pause it
        if (playingPreview === assetId) {
            videoRefs.current[assetId].pause();
            setPlayingPreview(null);
            return;
        }

        // If another video is playing, pause it first
        if (playingPreview && videoRefs.current[playingPreview]) {
            videoRefs.current[playingPreview].pause();
        }

        // Play the new video
        videoRefs.current[assetId].play();
        setPlayingPreview(assetId);
    };

    // Format file size
    const formatFileSize = (bytes) => {
        if (bytes < 1024) return bytes + ' B';
        else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
        else if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
        else return (bytes / 1073741824).toFixed(1) + ' GB';
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-4xl p-0 overflow-hidden">
                <DialogHeader className="p-4 border-b">
                    <div className="flex justify-between items-center">
                        <DialogTitle className="text-xl">Select Asset</DialogTitle>
                        <Button variant="ghost" size="icon" onClick={onClose}>
                            <X size={18} />
                        </Button>
                    </div>
                </DialogHeader>

                <div className="max-h-[70vh] overflow-y-auto p-4">
                    {/* Top Bar - Navigation, Search, View Toggle */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                        {/* Navigation */}
                        <div className="flex items-center">
                            {(currentPath.length > 0 || selectedFolder) && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={navigateUp}
                                    className="mr-2"
                                >
                                    <ChevronLeft size={18} />
                                </Button>
                            )}

                            <div className="flex items-center overflow-x-auto max-w-[200px] sm:max-w-md scrollbar-hide">
                                <Button
                                    variant="ghost"
                                    className={`rounded-lg text-sm px-2 py-1 ${currentPath.length === 0 && !selectedFolder ? 'bg-purple-100 text-purple-700' : 'text-gray-700'}`}
                                    onClick={() => {
                                        setCurrentPath([]);
                                        setSelectedFolder(null);
                                    }}
                                >
                                    All Assets
                                </Button>

                                {currentPath.map((folder, index) => (
                                    <div key={folder.id} className="flex items-center">
                                        <ChevronRight size={14} className="text-gray-400 mx-1" />
                                        <Button
                                            variant="ghost"
                                            className={`rounded-lg text-sm px-2 py-1 ${index === currentPath.length - 1 ? 'bg-purple-100 text-purple-700' : 'text-gray-700'}`}
                                            onClick={() => setCurrentPath(currentPath.slice(0, index + 1))}
                                        >
                                            {folder.name}
                                        </Button>
                                    </div>
                                ))}

                                {selectedFolder && (
                                    <div className="flex items-center">
                                        <ChevronRight size={14} className="text-gray-400 mx-1" />
                                        <span className="bg-purple-100 text-purple-700 rounded-lg text-sm px-2 py-1">
                      {selectedFolder.name}
                    </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center w-full sm:w-auto gap-2">
                            {/* Search */}
                            <div className="relative flex-grow">
                                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                                <Input
                                    placeholder="Search assets..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-8 h-9 w-full"
                                />
                            </div>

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
                        </div>
                    </div>

                    {/* Loading state */}
                    {isLoading ? (
                        <div className="flex justify-center items-center h-48">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-700"></div>
                        </div>
                    ) : (
                        <>
                            {/* No results message */}
                            {filteredFolders.length === 0 && filteredAssets.length === 0 && filteredPredefinedFolders.length === 0 && (
                                <div className="flex flex-col items-center justify-center h-48 text-center">
                                    <FileVideo size={40} className="text-gray-300 mb-3" />
                                    <p className="text-gray-700 font-medium">No assets found</p>
                                    <p className="text-gray-500 text-sm mt-1">
                                        {searchQuery ? `No results for "${searchQuery}"` : "Upload videos in the Brand Assets section"}
                                    </p>
                                </div>
                            )}

                            {/* Grid View */}
                            {view === 'grid' && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                    {/* Predefined folders */}
                                    {currentPath.length === 0 && !selectedFolder && filteredPredefinedFolders.map(folder => (
                                        <div
                                            key={folder.id}
                                            className="bg-white border border-gray-200 rounded-lg p-4 cursor-pointer hover:border-purple-400 hover:shadow-sm transition-all"
                                            onClick={() => navigateToFolder(folder)}
                                        >
                                            <div className="flex flex-col items-center">
                                                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-2">
                                                    <Folder size={24} className="text-purple-600" />
                                                </div>
                                                <h4 className="font-medium text-gray-900 text-sm">{folder.name}</h4>
                                                <p className="text-xs text-gray-500">{folder.count} items</p>
                                            </div>
                                        </div>
                                    ))}

                                    {/* User folders */}
                                    {filteredFolders.map(folder => (
                                        <div
                                            key={folder.id}
                                            className="bg-white border border-gray-200 rounded-lg p-4 cursor-pointer hover:border-purple-400 hover:shadow-sm transition-all"
                                            onClick={() => navigateToFolder(folder)}
                                        >
                                            <div className="flex flex-col items-center">
                                                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-2">
                                                    <Folder size={24} className="text-blue-600" />
                                                </div>
                                                <h4 className="font-medium text-gray-900 text-sm">{folder.name}</h4>
                                                <p className="text-xs text-gray-500">Folder</p>
                                            </div>
                                        </div>
                                    ))}

                                    {/* Assets */}
                                    {filteredAssets.map(asset => (
                                        <div
                                            key={asset.id}
                                            className="relative bg-white border border-gray-200 rounded-lg overflow-hidden cursor-pointer hover:border-purple-400 hover:shadow-sm transition-all group"
                                            onClick={() => handleAssetSelect(asset)}
                                            onMouseEnter={() => setHoveredAsset(asset.id)}
                                            onMouseLeave={() => setHoveredAsset(null)}
                                        >
                                            {/* Preview */}
                                            <div className="aspect-video bg-gray-100 relative">
                                                {asset.type === 'video' && (
                                                    <>
                                                        <video
                                                            src={asset.url}
                                                            className="w-full h-full object-cover"
                                                            ref={el => videoRefs.current[asset.id] = el}
                                                            onEnded={() => setPlayingPreview(null)}
                                                        />
                                                        {/* Play button overlay */}
                                                        <div
                                                            className={`absolute inset-0 flex items-center justify-center bg-black bg-opacity-30 transition-opacity ${
                                                                playingPreview === asset.id ? 'opacity-0' : 'opacity-100'
                                                            }`}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                toggleVideoPreview(asset.id);
                                                            }}
                                                        >
                                                            <div className="w-10 h-10 bg-black bg-opacity-50 rounded-full flex items-center justify-center">
                                                                <Play size={16} className="text-white" />
                                                            </div>
                                                        </div>
                                                    </>
                                                )}
                                                {asset.type === 'image' && (
                                                    <img
                                                        src={asset.url}
                                                        alt={asset.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                )}
                                            </div>

                                            {/* Info */}
                                            <div className="p-2">
                                                <h4 className="font-medium text-gray-900 text-sm truncate" title={asset.name}>
                                                    {asset.name}
                                                </h4>
                                                <div className="flex items-center justify-between mt-1">
                                                    <span className="text-xs text-gray-500">{formatFileSize(asset.size)}</span>
                                                    <span className="text-xs text-gray-500">{asset.type}</span>
                                                </div>
                                            </div>

                                            {/* Hover overlay */}
                                            {hoveredAsset === asset.id && (
                                                <div className="absolute inset-0 bg-purple-700 bg-opacity-20 flex items-center justify-center">
                                                    <Button
                                                        className="bg-purple-700 text-white hover:bg-purple-800"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleAssetSelect(asset);
                                                        }}
                                                    >
                                                        Select
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* List View */}
                            {view === 'list' && (
                                <div className="border border-gray-200 rounded-lg overflow-hidden">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Size</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Modified</th>
                                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
                                        </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                        {/* Predefined folders */}
                                        {currentPath.length === 0 && !selectedFolder && filteredPredefinedFolders.map(folder => (
                                            <tr
                                                key={folder.id}
                                                className="hover:bg-gray-50 cursor-pointer"
                                                onClick={() => navigateToFolder(folder)}
                                            >
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <Folder size={18} className="text-purple-500 mr-2" />
                                                        <span className="text-sm font-medium text-gray-900">{folder.name}</span>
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
                                                <td className="px-4 py-3 whitespace-nowrap text-right">
                                                    <ChevronRight size={16} className="text-gray-400 inline" />
                                                </td>
                                            </tr>
                                        ))}

                                        {/* User folders */}
                                        {filteredFolders.map(folder => (
                                            <tr
                                                key={folder.id}
                                                className="hover:bg-gray-50 cursor-pointer"
                                                onClick={() => navigateToFolder(folder)}
                                            >
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <Folder size={18} className="text-blue-500 mr-2" />
                                                        <span className="text-sm font-medium text-gray-900">{folder.name}</span>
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
                                                <td className="px-4 py-3 whitespace-nowrap text-right">
                                                    <ChevronRight size={16} className="text-gray-400 inline" />
                                                </td>
                                            </tr>
                                        ))}

                                        {/* Assets */}
                                        {filteredAssets.map(asset => (
                                            <tr
                                                key={asset.id}
                                                className="hover:bg-gray-50 cursor-pointer"
                                                onClick={() => handleAssetSelect(asset)}
                                            >
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <FileVideo size={18} className="text-blue-500 mr-2" />
                                                        <span className="text-sm font-medium text-gray-900">{asset.name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span className="text-sm text-gray-500">{asset.type.charAt(0).toUpperCase() + asset.type.slice(1)}</span>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span className="text-sm text-gray-500">{formatFileSize(asset.size)}</span>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span className="text-sm text-gray-500">{new Date(asset.created_at).toLocaleDateString()}</span>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="text-purple-600 hover:text-purple-800 hover:bg-purple-50"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleAssetSelect(asset);
                                                        }}
                                                    >
                                                        Select
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}

                                        {/* Empty state */}
                                        {filteredFolders.length === 0 && filteredAssets.length === 0 && filteredPredefinedFolders.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                                                    No assets found
                                                </td>
                                            </tr>
                                        )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </>
                    )}
                </div>

                <DialogFooter className="p-4 border-t">
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default AssetSelector;
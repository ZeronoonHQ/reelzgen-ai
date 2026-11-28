import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Upload, X } from 'lucide-react';
import { toast } from "sonner";
import supabase from "../../utils/supabase.js";

const ModelUploadDialog = ({ isOpen, onClose, onUploadComplete }) => {
    const [modelName, setModelName] = useState('');
    const [modelFile, setModelFile] = useState(null);
    const [thumbnail, setThumbnail] = useState(null);
    const [description, setDescription] = useState('');
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef(null);
    const thumbnailInputRef = useRef(null);

    useEffect(() => {
        // Check if user is authenticated on component mount
        const checkAuth = async () => {
            const { data, error } = await supabase.auth.getSession();
            if (error || !data.session) {
                toast.error('You must be logged in to upload models');
                onClose();
            }
        };

        checkAuth();
    }, [onClose]);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setModelFile(file);
        }
    };

    const handleThumbnailChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            // Preview thumbnail
            const reader = new FileReader();
            reader.onload = (e) => {
                setThumbnail({
                    file: file,
                    preview: e.target.result
                });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!modelName.trim() || !modelFile) {
            toast.error('Please provide a model name and file');
            return;
        }

        setUploading(true);

        try {
            // Get current authenticated user
            const { data: userData, error: userError } = await supabase.auth.getUser();

            if (userError) throw userError;

            const user_id = userData.user?.id;

            if (!user_id) {
                throw new Error('User not authenticated');
            }

            // Upload model file to storage with proper RLS
            const modelFileName = `models/${Date.now()}-${modelFile.name.replace(/\s+/g, '_')}`;
            const { data: modelUploadData, error: modelUploadError } = await supabase.storage
                .from('ai-assets')
                .upload(modelFileName, modelFile, {
                    cacheControl: '3600',
                    upsert: false
                });

            if (modelUploadError) {
                console.error('Model upload error:', modelUploadError);
                throw modelUploadError;
            }

            // Upload thumbnail if provided
            let thumbnailUrl = null;
            if (thumbnail) {
                const thumbnailFileName = `thumbnails/${Date.now()}-${thumbnail.file.name.replace(/\s+/g, '_')}`;
                const { data: thumbnailUploadData, error: thumbnailUploadError } = await supabase.storage
                    .from('ai-assets')
                    .upload(thumbnailFileName, thumbnail.file, {
                        cacheControl: '3600',
                        upsert: false
                    });

                if (thumbnailUploadError) {
                    console.error('Thumbnail upload error:', thumbnailUploadError);
                    throw thumbnailUploadError;
                }

                const { data: thumbnailData } = supabase.storage
                    .from('ai-assets')
                    .getPublicUrl(thumbnailFileName);

                thumbnailUrl = thumbnailData.publicUrl;
            }

            // Get public URL for model
            const { data: modelData } = supabase.storage
                .from('ai-assets')
                .getPublicUrl(modelFileName);

            // Insert record in database with user_id
            const { error: insertError } = await supabase
                .from('ai_models')
                .insert({
                    prompt: modelName,
                    description: description,
                    image_url: modelData.publicUrl,
                    thumbnail_url: thumbnailUrl,
                    status: 'completed', // Uploaded models are immediately available
                    created_at: new Date().toISOString(),
                    type: 'uploaded',
                    user_id: user_id // Add the user_id to comply with RLS policies
                });

            if (insertError) throw insertError;

            toast.success('Model uploaded successfully');
            onUploadComplete();
            handleCloseDialog();
        } catch (error) {
            console.error('Error uploading model:', error);
            toast.error('Failed to upload model');
        } finally {
            setUploading(false);
        }
    };

    const handleCloseDialog = () => {
        // Reset form
        setModelName('');
        setModelFile(null);
        setThumbnail(null);
        setDescription('');
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={handleCloseDialog}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>Upload AI Model</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    <div className="grid w-full items-center gap-1.5">
                        <Label htmlFor="modelName">Model Name</Label>
                        <Input
                            id="modelName"
                            value={modelName}
                            onChange={(e) => setModelName(e.target.value)}
                            placeholder="Enter model name"
                            required
                        />
                    </div>

                    <div className="grid w-full items-center gap-1.5">
                        <Label htmlFor="description">Description (Optional)</Label>
                        <Input
                            id="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Add a description for your model"
                        />
                    </div>

                    <div className="grid w-full items-center gap-1.5">
                        <Label>Model File</Label>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => fileInputRef.current.click()}
                            >
                                Choose File
                            </Button>
                            <Input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileChange}
                                className="hidden"
                                accept=".png, .jpg, .jpeg"
                            />
                            <span className="text-sm text-gray-500 flex-1 truncate">
                {modelFile ? modelFile.name : 'No file selected'}
              </span>
                            {modelFile && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setModelFile(null)}
                                >
                                    <X size={16} />
                                </Button>
                            )}
                        </div>
                        <p className="text-xs text-gray-500">
                            Supported formats: .png, .jpg, .jpeg
                        </p>
                    </div>

                    <div className="grid w-full items-center gap-1.5">
                        <Label>Thumbnail (Optional)</Label>
                        {thumbnail ? (
                            <div className="relative w-32 h-32 border rounded overflow-hidden">
                                <img
                                    src={thumbnail.preview}
                                    alt="Thumbnail preview"
                                    className="object-cover w-full h-full"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="absolute top-1 right-1 bg-white/80 rounded-full w-6 h-6"
                                    onClick={() => setThumbnail(null)}
                                >
                                    <X size={14} />
                                </Button>
                            </div>
                        ) : (
                            <div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => thumbnailInputRef.current.click()}
                                    className="h-32 w-32 flex flex-col"
                                >
                                    <Upload size={24} className="mb-2" />
                                    <span className="text-xs">Upload</span>
                                </Button>
                                <Input
                                    type="file"
                                    ref={thumbnailInputRef}
                                    onChange={handleThumbnailChange}
                                    className="hidden"
                                    accept="image/*"
                                />
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleCloseDialog} disabled={uploading}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={uploading}>
                            {uploading ? 'Uploading...' : 'Upload Model'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default ModelUploadDialog;
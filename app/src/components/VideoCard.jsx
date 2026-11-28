import React from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Trash2 } from 'lucide-react';

const VideoCard = ({ video, onDelete }) => {
    return (
        <div className="border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm hover:shadow-md transition-shadow duration-200">
            <div className="relative">
                <video
                    src={video.video_url}
                    className="w-full aspect-video object-cover"
                    controls
                    poster={video.avatars?.image_url}
                />

                <button
                    className="absolute top-2 right-2 p-1.5 bg-white/80 hover:bg-white rounded-full text-red-500 hover:text-red-600"
                    onClick={(e) => {
                        e.stopPropagation();
                        onDelete();
                    }}
                    aria-label="Delete video"
                >
                    <Trash2 size={18} />
                </button>
            </div>

            <div className="p-4">
                <div className="flex items-center gap-3 mb-2">
                    {video.avatars?.image_url && (
                        <img
                            src={video.avatars.image_url}
                            alt="Avatar"
                            className="w-8 h-8 rounded-full object-cover"
                        />
                    )}
                    <h3 className="font-medium truncate">
                        {video.avatars?.name || 'Avatar Video'}
                    </h3>
                </div>

                {video.prompt && (
                    <p className="text-sm text-gray-600 line-clamp-2 mb-2">
                        {video.prompt}
                    </p>
                )}

                <p className="text-xs text-gray-500">
                    Created {formatDistanceToNow(new Date(video.created_at), { addSuffix: true })}
                </p>
            </div>
        </div>
    );
};

export default VideoCard;
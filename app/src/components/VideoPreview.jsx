import React from 'react';

const VideoPreview = ({ url }) => {
    return (
        <div className="border border-gray-200 rounded-lg overflow-hidden">
            <video
                src={url}
                controls
                autoPlay
                loop
                className="w-full"
            />
        </div>
    );
};

export default VideoPreview;
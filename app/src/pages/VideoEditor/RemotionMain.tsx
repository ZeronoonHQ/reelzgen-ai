import React from 'react';
import { AbsoluteFill, Sequence, Audio, useCurrentFrame, OffthreadVideo } from 'remotion';
import { Track, Item, VideoItem, TextItem, AudioItem, ImageItem, SolidItem } from './types';

// Component to render a video item - MODIFIED to use OffthreadVideo
const VideoItemComponent: React.FC<{ item: VideoItem }> = ({ item }) => {
    return (
        <AbsoluteFill>
            <OffthreadVideo
                src={item.src}
                style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                }}
                muted={false}
                // muted={!item.volume || item.volume <= 0}
            />

            {item.volume && item.volume > 0 && (
                <Audio
                    src={item.src}
                    volume={item.volume}
                />
            )}
        </AbsoluteFill>
    );
};

// Component to render a text item
const TextItemComponent: React.FC<{ item: TextItem }> = ({ item }) => {
    const position = item.position || { x: 0.5, y: 0.5 }; // Center by default

    return (
        <AbsoluteFill
            style={{
                justifyContent: 'center',
                alignItems: 'center',
                display: 'flex',
            }}
        >
            <div
                style={{
                    position: 'absolute',
                    left: `${position.x * 100}%`,
                    top: `${position.y * 100}%`,
                    transform: 'translate(-50%, -50%)',
                    color: item.color,
                    fontSize: item.fontSize || 32,
                    fontFamily: item.fontFamily || 'Arial, sans-serif',
                    textAlign: item.align || 'center',
                    textShadow: '0 2px 4px rgba(0, 0, 0, 0.5)',
                    padding: '10px',
                    maxWidth: '80%',
                    width: 'auto',
                }}
            >
                {item.text}
            </div>
        </AbsoluteFill>
    );
};

// Component to render an audio item
const AudioItemComponent: React.FC<{ item: AudioItem }> = ({ item }) => {
    return (
        <Audio
            src={item.src}
            volume={item.volume}
        />
    );
};

// Component to render an image item
const ImageItemComponent: React.FC<{ item: ImageItem }> = ({ item }) => {
    const scale = item.scale || 1;
    const rotation = item.rotation || 0;
    const position = item.position || { x: 0.5, y: 0.5 }; // Center by default

    return (
        <AbsoluteFill
            style={{
                justifyContent: 'center',
                alignItems: 'center',
            }}
        >
            <img
                src={item.src}
                style={{
                    position: 'absolute',
                    left: `${position.x * 100}%`,
                    top: `${position.y * 100}%`,
                    transform: `translate(-50%, -50%) scale(${scale}) rotate(${rotation}deg)`,
                    maxWidth: '100%',
                    maxHeight: '100%',
                }}
                alt=""
            />
        </AbsoluteFill>
    );
};

// Component to render a solid color item
const SolidItemComponent: React.FC<{ item: SolidItem }> = ({ item }) => {
    return (
        <AbsoluteFill
            style={{
                backgroundColor: item.color,
            }}
        />
    );
};

// Component to render any item based on its type
const ItemComponent: React.FC<{ item: Item }> = ({ item }) => {
    switch (item.type) {
        case 'video':
            return <VideoItemComponent item={item as VideoItem} />;
        case 'text':
            return <TextItemComponent item={item as TextItem} />;
        case 'audio':
            return <AudioItemComponent item={item as AudioItem} />;
        case 'image':
            return <ImageItemComponent item={item as ImageItem} />;
        case 'solid':
            return <SolidItemComponent item={item as SolidItem} />;
        default:
            return null;
    }
};

// Component to render a track with all its items
const TrackComponent: React.FC<{ track: Track }> = ({ track }) => {
    return (
        <>
            {track.items.map((item) => (
                <Sequence
                    key={item.id}
                    from={item.from}
                    durationInFrames={item.durationInFrames}
                >
                    <ItemComponent item={item} />
                </Sequence>
            ))}
        </>
    );
};

// Main component that renders all tracks
export const Main = (props: { tracks?: Track[] }) => {
    const currentFrame = useCurrentFrame();
    // Use an empty array as default if tracks is undefined
    const tracks = props.tracks || [];

    return (
        <AbsoluteFill>
            {/* Render tracks in reverse order so the first track appears on top */}
            {[...tracks].reverse().map((track) => (
                <TrackComponent key={track.id} track={track} />
            ))}
        </AbsoluteFill>
    );
};
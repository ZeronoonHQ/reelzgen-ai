import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Player } from '@remotion/player';
import { Main } from './RemotionMain';
import { Box as MBox } from "@mui/joy";
import Sidebar from '../../components/Sidebar';
import { Track, Item, VideoItem, TextItem, AudioItem, ImageItem } from './types';
import { MediaBrowser } from './MediaBrowser.tsx';
import { renderApi } from './api/index.ts';
import { Camera, Layers, Type, Music, Image as ImageIcon, Save, Upload, ZoomIn, ZoomOut, Play, Pause } from 'lucide-react';
import './VideoEditor.css';

// Constants for timeline display
const FRAME_WIDTH = 10; // Width of one frame in pixels
const TRACK_HEIGHT = 70; // Height of one track in pixels
const TIMELINE_MIN_WIDTH = 3000; // Minimum width of timeline in pixels

export const VideoEditor: React.FC = () => {
    // Export functionality states
    const [exporting, setExporting] = useState(false);
    const [renderProgress, setRenderProgress] = useState(0);
    const [exportedVideoUrl, setExportedVideoUrl] = useState('');
    const [renderId, setRenderId] = useState<string | null>(null);

    // State for tracks
    const [tracks, setTracks] = useState<Track[]>([
        { id: '1', name: 'Video Track', type: 'video', items: [] },
        { id: '2', name: 'Text Track', type: 'text', items: [] },
        { id: '3', name: 'Audio Track', type: 'audio', items: [] },
        { id: '4', name: 'Image Track', type: 'image', items: [] },
    ]);

    // Player state
    const [playing, setPlaying] = useState(false);
    const [currentFrame, setCurrentFrame] = useState(0);
    const [durationInFrames, setDurationInFrames] = useState(600); // 20 seconds at 30fps
    const [fps] = useState(30);

    // Timeline interaction state
    const [zoom, setZoom] = useState(1);
    const [draggingItem, setDraggingItem] = useState<{ trackIndex: number; itemIndex: number } | null>(null);
    const [resizingItem, setResizingItem] = useState<{ trackIndex: number; itemIndex: number; edge: 'start' | 'end' } | null>(null);
    const [dragOffset, setDragOffset] = useState(0);
    const timelineRef = useRef<HTMLDivElement>(null);
    const [scrollPosition, setScrollPosition] = useState(0);

    // Selected item state
    const [selectedItem, setSelectedItem] = useState<{ trackIndex: number; itemIndex: number } | null>(null);

    // UI state
    const [sidebarTab, setSidebarTab] = useState<'properties' | 'media'>('properties');

    // Calculate player props based on tracks
    const inputProps = {
        tracks,
    };

    // Poll for render progress
    useEffect(() => {
        if (!renderId || !exporting) return;

        const progressInterval = setInterval(async () => {
            try {
                const progress = await renderApi.checkProgress(renderId);

                let newProgress = parseInt(progress.progress * 100)

                setRenderProgress(newProgress);

                if (progress.status === 'completed') {
                    clearInterval(progressInterval);
                    setExporting(false);
                    setRenderId(null);

                    if (progress.outputUrl) {
                        setExportedVideoUrl(progress.outputUrl);
                        alert('Export complete! Your video is ready for download.');
                    }
                } else if (progress.status === 'failed') {
                    clearInterval(progressInterval);
                    setExporting(false);
                    setRenderId(null);
                    alert(`Export failed: ${progress.error?.[0] || 'Unknown error'}`);
                }
            } catch (error) {
                console.error('Error checking progress:', error);
            }
        }, 2000);

        return () => clearInterval(progressInterval);
    }, [renderId, exporting]);

    // Handle timeline scrolling
    const handleTimelineScroll = (e: React.UIEvent<HTMLDivElement>) => {
        setScrollPosition(e.currentTarget.scrollLeft);
    };

    // Convert frames to pixels based on zoom
    const framesToPixels = (frames: number) => {
        return frames * FRAME_WIDTH * zoom;
    };

    // Convert pixels to frames based on zoom
    const pixelsToFrames = (pixels: number) => {
        return Math.round(pixels / (FRAME_WIDTH * zoom));
    };

    // Handle export (now communicates with backend)
    const handleExport = useCallback(async () => {
        try {
            setExporting(true);
            setRenderProgress(0);

            // Start the rendering process on the backend
            const result = await renderApi.startRender(tracks);

            // Store the render ID for progress polling
            setRenderId(result.renderId);

        } catch (error) {
            console.error('Export failed:', error);
            setExporting(false);
            setRenderProgress(0);
            alert(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }, [tracks]);

    // Handle media selection from the MediaBrowser
    const handleSelectMedia = (url: string, type: 'video' | 'audio' | 'image') => {
        // If an item is selected, update its source
        if (selectedItem && tracks[selectedItem.trackIndex].type === type) {
            updateSelectedItem({ src: url });
            return;
        }

        // Otherwise add a new item to the appropriate track
        const trackIndex = tracks.findIndex(track => track.type === type);
        if (trackIndex !== -1) {
            addItem(trackIndex, type, { src: url });
        }
    };

    // Add a new item to a track with optional initial properties
    const addItem = (trackIndex: number, itemType: string, initialProps: Partial<Item> = {}) => {
        const newTracks = [...tracks];
        const defaultFrom = currentFrame;
        const defaultDuration = 90; // 3 seconds at 30fps

        let newItem: Item;
        const id = `item-${Date.now()}`;

        switch (itemType) {
            case 'video':
                newItem = {
                    id,
                    type: 'video',
                    from: defaultFrom,
                    durationInFrames: defaultDuration,
                    src: '',
                    name: 'New Video',
                    ...initialProps,
                } as VideoItem;
                break;
            case 'text':
                newItem = {
                    id,
                    type: 'text',
                    from: defaultFrom,
                    durationInFrames: defaultDuration,
                    text: 'New Text',
                    color: '#ffffff',
                    fontSize: 32,
                    name: 'New Text',
                    ...initialProps,
                } as TextItem;
                break;
            case 'audio':
                newItem = {
                    id,
                    type: 'audio',
                    from: defaultFrom,
                    durationInFrames: defaultDuration,
                    src: '',
                    volume: 1,
                    name: 'New Audio',
                    ...initialProps,
                } as AudioItem;
                break;
            case 'image':
                newItem = {
                    id,
                    type: 'image',
                    from: defaultFrom,
                    durationInFrames: defaultDuration,
                    src: '',
                    name: 'New Image',
                    ...initialProps,
                } as ImageItem;
                break;
            default:
                return;
        }

        newTracks[trackIndex].items.push(newItem);
        setTracks(newTracks);
        // Select the newly added item
        setSelectedItem({
            trackIndex,
            itemIndex: newTracks[trackIndex].items.length - 1
        });
    };

    // Remove selected item
    const removeSelectedItem = () => {
        if (!selectedItem) return;

        const newTracks = [...tracks];
        newTracks[selectedItem.trackIndex].items.splice(selectedItem.itemIndex, 1);
        setTracks(newTracks);
        setSelectedItem(null);
    };

    // Start dragging an item
    const startDraggingItem = (trackIndex: number, itemIndex: number, e: React.MouseEvent) => {
        e.preventDefault();
        const item = tracks[trackIndex].items[itemIndex];
        const timelineRect = timelineRef.current?.getBoundingClientRect();

        if (!timelineRect) return;

        const itemStartInPixels = framesToPixels(item.from);
        const clickOffsetInPixels = e.clientX - timelineRect.left - itemStartInPixels + scrollPosition;

        setDraggingItem({ trackIndex, itemIndex });
        setDragOffset(clickOffsetInPixels);
        setSelectedItem({ trackIndex, itemIndex });
    };

    // Start resizing an item
    const startResizingItem = (trackIndex: number, itemIndex: number, edge: 'start' | 'end', e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setResizingItem({ trackIndex, itemIndex, edge });
        setSelectedItem({ trackIndex, itemIndex });
    };

    // Handle mouse move for dragging/resizing
    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (!timelineRef.current) return;

        const timelineRect = timelineRef.current.getBoundingClientRect();
        const mousePositionInTimeline = e.clientX - timelineRect.left + scrollPosition;

        // Handle dragging
        if (draggingItem) {
            const newTracks = [...tracks];
            const framePosition = pixelsToFrames(mousePositionInTimeline - dragOffset);
            const item = newTracks[draggingItem.trackIndex].items[draggingItem.itemIndex];

            // Ensure item doesn't go below frame 0
            item.from = Math.max(0, framePosition);

            setTracks(newTracks);
        }

        // Handle resizing
        if (resizingItem) {
            const newTracks = [...tracks];
            const item = newTracks[resizingItem.trackIndex].items[resizingItem.itemIndex];
            const mouseFrame = pixelsToFrames(mousePositionInTimeline);

            if (resizingItem.edge === 'start') {
                const originalEnd = item.from + item.durationInFrames;
                const newStart = Math.min(Math.max(0, mouseFrame), originalEnd - 1);

                item.durationInFrames = originalEnd - newStart;
                item.from = newStart;
            } else {
                const newDuration = Math.max(1, mouseFrame - item.from);
                item.durationInFrames = newDuration;
            }

            setTracks(newTracks);
        }
    }, [draggingItem, resizingItem, tracks, dragOffset, scrollPosition, pixelsToFrames]);

    // Handle mouse up to end dragging/resizing
    const handleMouseUp = useCallback(() => {
        setDraggingItem(null);
        setResizingItem(null);
    }, []);

    // Set up and clean up event listeners
    useEffect(() => {
        if (draggingItem || resizingItem) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [draggingItem, resizingItem, handleMouseMove, handleMouseUp]);

    // Add a new track
    const addTrack = (type: 'video' | 'text' | 'audio' | 'image') => {
        const newTrack: Track = {
            id: `track-${Date.now()}`,
            name: `${type.charAt(0).toUpperCase() + type.slice(1)} Track ${tracks.length + 1}`,
            type,
            items: []
        };

        setTracks([...tracks, newTrack]);
    };

    // Handle seeking in the timeline
    const handleTimelineClick = (e: React.MouseEvent) => {
        if (!timelineRef.current || draggingItem || resizingItem) return;

        const timelineRect = timelineRef.current.getBoundingClientRect();
        const clickX = e.clientX - timelineRect.left + scrollPosition;
        const newFrame = pixelsToFrames(clickX);

        setCurrentFrame(Math.max(0, newFrame));
    };

    // Update current frame during playback
    const handleFrameChange = (frame: number) => {
        setCurrentFrame(frame);
    };

    // Calculate the maximum duration of all items across all tracks
    useEffect(() => {
        let maxFrame = 0;
        tracks.forEach(track => {
            track.items.forEach(item => {
                const itemEndFrame = item.from + item.durationInFrames;
                maxFrame = Math.max(maxFrame, itemEndFrame);
            });
        });

        // Add some padding and ensure minimum duration
        setDurationInFrames(Math.max(600, maxFrame + 120)); // Add 4 second padding
    }, [tracks]);

    // Update selected item properties
    const updateSelectedItem = (properties: Partial<Item>) => {
        if (!selectedItem) return;

        const newTracks = [...tracks];
        const item = newTracks[selectedItem.trackIndex].items[selectedItem.itemIndex];

        // Update the properties
        Object.assign(item, properties);

        setTracks(newTracks);
    };

    // Save project to JSON file
    const saveProject = () => {
        const projectData = {
            tracks,
            durationInFrames,
        };

        const json = JSON.stringify(projectData);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `reelzgen-project-${Date.now()}.json`;
        a.click();

        URL.revokeObjectURL(url);
    };

    // Load project from JSON file
    const loadProject = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const projectData = JSON.parse(e.target?.result as string);
                setTracks(projectData.tracks);
                setDurationInFrames(projectData.durationInFrames);
            } catch (error) {
                console.error('Failed to load project:', error);
                alert('Failed to load project. The file might be corrupted.');
            }
        };

        reader.readAsText(file);
    };

    // Render the timeline ruler with frame numbers
    const renderTimelineRuler = () => {
        const rulerItems = [];
        const frameCount = durationInFrames;
        const majorTickInterval = 30; // One second at 30fps

        for (let i = 0; i <= frameCount; i += 5) {
            const isMajorTick = i % majorTickInterval === 0;
            const position = framesToPixels(i);

            rulerItems.push(
                <div
                    key={`tick-${i}`}
                    className={`timeline-tick ${isMajorTick ? 'major' : 'minor'}`}
                    style={{ left: `${position}px` }}
                >
                    {isMajorTick && <span className="tick-label">{Math.floor(i / fps)}s</span>}
                </div>
            );
        }

        return (
            <div className="timeline-ruler">
                {rulerItems}
            </div>
        );
    };

    // Render timeline items
    const renderTimelineItems = () => {
        return tracks.map((track, trackIndex) => (
            <div
                key={track.id}
                className={`timeline-track ${track.type}-track`}
                style={{ height: `${TRACK_HEIGHT}px` }}
            >
                <div className="track-header">
                    <span className="track-name">{track.name}</span>
                    <button onClick={() => addItem(trackIndex, track.type)} className="add-item-btn">
                        Add {track.type}
                    </button>
                </div>
                <div className="track-content">
                    {track.items.map((item, itemIndex) => {
                        const isSelected = selectedItem?.trackIndex === trackIndex && selectedItem?.itemIndex === itemIndex;

                        return (
                            <div
                                key={item.id}
                                className={`timeline-item ${item.type}-item ${isSelected ? 'selected' : ''}`}
                                style={{
                                    left: `${framesToPixels(item.from)}px`,
                                    width: `${framesToPixels(item.durationInFrames)}px`
                                }}
                                onMouseDown={(e) => startDraggingItem(trackIndex, itemIndex, e)}
                            >
                                <div
                                    className="resize-handle left"
                                    onMouseDown={(e) => startResizingItem(trackIndex, itemIndex, 'start', e)}
                                />
                                <div className="item-content">
                                    <span className="item-name">{item.name || `${item.type} ${itemIndex + 1}`}</span>
                                </div>
                                <div
                                    className="resize-handle right"
                                    onMouseDown={(e) => startResizingItem(trackIndex, itemIndex, 'end', e)}
                                />
                            </div>
                        );
                    })}
                </div>
            </div>
        ));
    };

    // Render the playhead
    const renderPlayhead = () => {
        return (
            <div
                className="playhead"
                style={{ left: `${framesToPixels(currentFrame)}px` }}
            />
        );
    };

    // Render the property panel for the selected item
    const renderPropertyPanel = () => {
        if (!selectedItem) return <div className="property-panel empty">Select an item to edit properties</div>;

        const item = tracks[selectedItem.trackIndex].items[selectedItem.itemIndex];

        return (
            <div className="property-panel">
                <h3>Properties: {item.name || `${item.type} Item`}</h3>

                <div className="property-group">
                    <label>
                        Name:
                        <input
                            type="text"
                            value={item.name || ''}
                            onChange={(e) => updateSelectedItem({ name: e.target.value })}
                        />
                    </label>

                    <div className="property-row">
                        <label>
                            Start Frame:
                            <input
                                type="number"
                                value={item.from}
                                onChange={(e) => updateSelectedItem({ from: parseInt(e.target.value) || 0 })}
                                min="0"
                            />
                        </label>

                        <label>
                            Duration (frames):
                            <input
                                type="number"
                                value={item.durationInFrames}
                                onChange={(e) => updateSelectedItem({ durationInFrames: parseInt(e.target.value) || 1 })}
                                min="1"
                            />
                        </label>
                    </div>
                </div>

                {/* Type-specific properties */}
                {item.type === 'video' && (
                    <div className="property-group">
                        <label>
                            Video Source:
                            <input
                                type="text"
                                value={(item as VideoItem).src}
                                onChange={(e) => updateSelectedItem({ src: e.target.value })}
                                placeholder="Enter video URL or select file"
                            />
                        </label>
                        <button className="browse-btn" onClick={() => setSidebarTab('media')}>
                            Browse Media Library
                        </button>
                    </div>
                )}

                {item.type === 'text' && (
                    <div className="property-group">
                        <label>
                            Text Content:
                            <textarea
                                value={(item as TextItem).text}
                                onChange={(e) => updateSelectedItem({ text: e.target.value })}
                                rows={3}
                            />
                        </label>

                        <div className="property-row">
                            <label>
                                Color:
                                <input
                                    type="color"
                                    value={(item as TextItem).color}
                                    onChange={(e) => updateSelectedItem({ color: e.target.value })}
                                />
                            </label>

                            <label>
                                Font Size:
                                <input
                                    type="number"
                                    value={(item as TextItem).fontSize || 32}
                                    onChange={(e) => updateSelectedItem({ fontSize: parseInt(e.target.value) || 32 })}
                                    min="8"
                                    max="200"
                                />
                            </label>
                        </div>
                    </div>
                )}

                {item.type === 'audio' && (
                    <div className="property-group">
                        <label>
                            Audio Source:
                            <input
                                type="text"
                                value={(item as AudioItem).src}
                                onChange={(e) => updateSelectedItem({ src: e.target.value })}
                                placeholder="Enter audio URL or select file"
                            />
                        </label>
                        <button className="browse-btn" onClick={() => setSidebarTab('media')}>
                            Browse Media Library
                        </button>

                        <label>
                            Volume:
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.01"
                                value={(item as AudioItem).volume || 1}
                                onChange={(e) => updateSelectedItem({ volume: parseFloat(e.target.value) })}
                            />
                            <span>{Math.round(((item as AudioItem).volume || 1) * 100)}%</span>
                        </label>
                    </div>
                )}

                {item.type === 'image' && (
                    <div className="property-group">
                        <label>
                            Image Source:
                            <input
                                type="text"
                                value={(item as ImageItem).src}
                                onChange={(e) => updateSelectedItem({ src: e.target.value })}
                                placeholder="Enter image URL or select file"
                            />
                        </label>
                        <button className="browse-btn" onClick={() => setSidebarTab('media')}>
                            Browse Media Library
                        </button>
                    </div>
                )}

                <div className="property-actions">
                    <button onClick={removeSelectedItem} className="remove-btn">Remove Item</button>
                </div>
            </div>
        );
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

            {/* Main Content Area */}
            <div className="video-editor-content">
                <div className="video-editor">
                    <div className="player-container">
                        <Player
                            component={Main}
                            durationInFrames={durationInFrames}
                            fps={fps}
                            compositionWidth={1080}
                            compositionHeight={1920}
                            style={{ width: '100%', height: '100%' }}
                            inputProps={inputProps}
                            currentFrame={currentFrame}
                            playing={playing}
                            onFrameChange={handleFrameChange}
                        />
                        <div className="player-controls">
                            <button onClick={() => setPlaying(!playing)}>
                                {playing ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Play</>}
                            </button>
                            <span className="time-display">
                                {Math.floor(currentFrame / fps)}s {currentFrame % fps}f / {Math.floor(durationInFrames / fps)}s
                            </span>
                            <div className="export-controls">
                                <button
                                    onClick={handleExport}
                                    disabled={exporting}
                                    className="export-button"
                                >
                                    {exporting ? `Exporting (${renderProgress}%)` : 'Export Video'}
                                </button>
                                {exportedVideoUrl && (
                                    <a
                                        href={exportedVideoUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="download-link"
                                    >
                                        Download Video
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="timeline-container">
                        <div className="timeline-toolbar">
                            <div className="track-buttons">
                                <button onClick={() => addTrack('video')}><Camera size={14} /> Add Video Track</button>
                                <button onClick={() => addTrack('text')}><Type size={14} /> Add Text Track</button>
                                <button onClick={() => addTrack('audio')}><Music size={14} /> Add Audio Track</button>
                                <button onClick={() => addTrack('image')}><ImageIcon size={14} /> Add Image Track</button>
                            </div>
                            <div className="project-controls">
                                <button onClick={saveProject}><Save size={14} /> Save</button>
                                <label className="load-btn">
                                    <Upload size={14} /> Load
                                    <input type="file" accept=".json" onChange={loadProject} hidden />
                                </label>
                            </div>
                            <div className="zoom-controls">
                                <button onClick={() => setZoom(Math.max(0.25, zoom - 0.25))}><ZoomOut size={14} /></button>
                                <span>{Math.round(zoom * 100)}%</span>
                                <button onClick={() => setZoom(zoom + 0.25)}><ZoomIn size={14} /></button>
                            </div>
                        </div>

                        <div
                            className="timeline"
                            ref={timelineRef}
                            onScroll={handleTimelineScroll}
                            onClick={handleTimelineClick}
                        >
                            {renderTimelineRuler()}
                            <div
                                className="timeline-content"
                                style={{ width: `${Math.max(TIMELINE_MIN_WIDTH, framesToPixels(durationInFrames))}px` }}
                            >
                                {renderTimelineItems()}
                                {renderPlayhead()}
                            </div>
                        </div>
                    </div>

                    <div className="editor-sidebar">
                        <div className="sidebar-tabs">
                            <button
                                className={`tab-btn ${sidebarTab === 'properties' ? 'active' : ''}`}
                                onClick={() => setSidebarTab('properties')}
                            >
                                Properties
                            </button>
                            <button
                                className={`tab-btn ${sidebarTab === 'media' ? 'active' : ''}`}
                                onClick={() => setSidebarTab('media')}
                            >
                                Media
                            </button>
                        </div>

                        {sidebarTab === 'properties' ? (
                            renderPropertyPanel()
                        ) : (
                            <MediaBrowser onSelectMedia={handleSelectMedia} />
                        )}
                    </div>
                </div>
            </div>
        </MBox>
    );
};
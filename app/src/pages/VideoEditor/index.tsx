import React from 'react';
import { createRoot } from 'react-dom/client';
import { VideoEditor } from './VideoEditor';
import './VideoEditor.css';

// Check if container exists before creating root
const container = document.getElementById('root');
if (!container) {
    throw new Error("Root element not found");
}

const root = createRoot(container);
root.render(
    <React.StrictMode>
        <VideoEditor />
    </React.StrictMode>
);
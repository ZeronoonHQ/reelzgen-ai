// videoProcessorAdapter.js
import { generateScript, renderWithRemotionLambda, processBrollVoiceover as remotionProcessBroll } from '../services/myRemotionService.js';
import { processBrollVoiceover as ffmpegProcessBroll } from '../services/ffmpegBrollService.js';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Determine which implementation to use
const VIDEO_PROCESSOR = process.env.VIDEO_PROCESSOR || 'ffmpeg'; // Default to ffmpeg

/**
 * Process a broll video by adding a voiceover
 * This adapter will route to the appropriate implementation based on configuration
 */
export async function processBrollVoiceover(taskId, videoUrl, audioUrl, script, title) {
    if (VIDEO_PROCESSOR.toLowerCase() === 'remotion') {
        console.log('[VIDEO PROCESSOR] Using Remotion implementation');
        return remotionProcessBroll(taskId, videoUrl, audioUrl, script, title);
    } else {
        console.log('[VIDEO PROCESSOR] Using FFmpeg implementation');
        return ffmpegProcessBroll(taskId, videoUrl, audioUrl, script, title);
    }
}

// Export other methods from the original service for backward compatibility
export { generateScript, renderWithRemotionLambda };

export default {
    processBrollVoiceover,
    generateScript,
    renderWithRemotionLambda
};
import { bundle } from '@remotion/bundler';
import { getCompositions, renderMedia } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default async function memeRender(req, res) {
    if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

    try {
        const { template, texts } = req.body;

        // Validate input
        if (!template || !template.src) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or missing image source'
            });
        }

        // Create a unique ID for this video
        const videoId = uuidv4();
        const outputDir = path.join(__dirname, '..', 'public', 'videos', videoId);
        fs.mkdirSync(outputDir, { recursive: true });

        // Prepare slides data
        const slides = [{
            imageUrl: template.src,
            texts: texts || [],
            textPositions: template.text_positions || []
        }];

        // Bundle and render
        const bundleLocation = await bundle(path.join(__dirname, 'meme', 'index.jsx'));
        const compositions = await getCompositions(bundleLocation, {
            inputProps: { slides }
        });

        console.log('Available compositions:', compositions.map(c => c.id));

        const composition = compositions.find(c => c.id === 'MemeVideo');
        if (!composition) {
            return res.status(500).json({ error: "Composition not found" });
        }

        const outputFile = path.join(outputDir, 'output.mp4');

        await renderMedia({
            composition,
            serveUrl: bundleLocation,
            codec: 'h264',
            outputLocation: outputFile,
            inputProps: { slides },
            fps: 30,
            width: 1080,
            height: 1920,
            durationInFrames: 30 * 5, // 5 seconds
        });

        return res.status(200).json({
            success: true,
            videoId,
            url: `/videos/${videoId}/output.mp4`
        });

    } catch (error) {
        console.error('Meme video generation error:', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to generate meme video',
            details: error.message
        });
    }
}

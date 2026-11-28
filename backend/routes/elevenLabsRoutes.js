// elevenLabsRoutes.js
import express from 'express';
import axios from 'axios';

const router = express.Router();

/**
 * @api {post} /api/elevenlabs/preview Generate voice preview
 * @apiName GenerateVoicePreview
 * @apiGroup ElevenLabs
 * @apiDescription Generate a voice audio preview using ElevenLabs API
 *
 * @apiParam {String} voiceId ElevenLabs voice ID
 * @apiParam {String} text Text to convert to speech
 * @apiParam {Number} [stability=0.5] Voice stability parameter (0-1)
 * @apiParam {Number} [similarity_boost=0.75] Voice similarity boost parameter (0-1)
 */
router.post('/preview', async (req, res) => {
    try {
        const { voiceId, text, stability = 0.5, similarity_boost = 0.75 } = req.body;

        // Validate required fields
        if (!voiceId || !text) {
            return res.status(400).json({ error: 'Missing required parameters: voiceId and text are required' });
        }

        // Forward request to ElevenLabs API
        const response = await axios.post(
            `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
            {
                text: text,
                model_id: "eleven_monolingual_v1",
                voice_settings: {
                    stability: stability,
                    similarity_boost: similarity_boost
                }
            },
            {
                headers: {
                    'xi-api-key': process.env.ELEVENLABS_API_KEY,
                    'Content-Type': 'application/json',
                    'Accept': 'audio/mpeg'
                },
                responseType: 'arraybuffer'
            }
        );

        // Set appropriate headers for audio file response
        res.set({
            'Content-Type': 'audio/mpeg',
            'Content-Length': response.data.length
        });

        // Send audio data directly to client
        return res.send(response.data);

    } catch (error) {
        console.error('Error generating voice preview:', error);

        // If ElevenLabs returned an error with details
        if (error.response && error.response.data) {
            try {
                // Try to parse error details if they're in JSON format
                const errorData = JSON.parse(error.response.data.toString());
                return res.status(error.response.status).json({
                    error: 'ElevenLabs API error',
                    details: errorData
                });
            } catch (parseError) {
                // If not JSON, return generic error
                return res.status(error.response ? error.response.status : 500)
                    .json({ error: 'Failed to generate voice preview' });
            }
        }

        return res.status(500).json({
            error: 'Failed to generate voice preview',
            message: error.message
        });
    }
});

export default router;
// src/server/api/routes/mediaRoutes.js
import express from 'express';
import multer from 'multer';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();

// __dirname replacement in ES6 modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure S3 client
const s3Client = new S3Client({
    region: 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '../../../uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
        cb(null, `${file.fieldname}-${uniqueSuffix}-${file.originalname}`);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 100 * 1024 * 1024, // 100MB
    }
});

/**
 * Upload a media file to S3
 * POST /api/media/upload
 */
router.post('/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        let mediaType;
        if (req.file.mimetype.startsWith('video/')) {
            mediaType = 'video';
        } else if (req.file.mimetype.startsWith('audio/')) {
            mediaType = 'audio';
        } else if (req.file.mimetype.startsWith('image/')) {
            mediaType = 'image';
        } else {
            return res.status(400).json({ error: 'Unsupported file type' });
        }

        const fileBuffer = fs.readFileSync(req.file.path);
        const key = `media/${Date.now()}-${req.file.originalname.replace(/\s+/g, '-')}`;

        await s3Client.send(new PutObjectCommand({
            Bucket: process.env.REMOTION_BUCKET_NAME,
            Key: key,
            Body: fileBuffer,
            ContentType: req.file.mimetype,
        }));

        const fileUrl = `https://${process.env.REMOTION_BUCKET_NAME}.s3.amazonaws.com/${key}`;
        fs.unlinkSync(req.file.path);

        res.status(200).json({
            url: fileUrl,
            type: mediaType,
            name: req.file.originalname,
            size: req.file.size
        });
    } catch (error) {
        console.error('File upload error:', error);

        if (req.file?.path && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        res.status(500).json({ error: 'Failed to upload file' });
    }
});

/**
 * Get all media files for the user
 * GET /api/media/list
 */
router.get('/list', async (req, res) => {
    try {
        const mediaList = [
            {
                id: '1',
                name: 'Sample Video',
                type: 'video',
                url: 'https://cdn.pixabay.com/video/2024/08/30/228847_tiny.mp4',
                thumbnail: 'https://images.unsplash.com/3/GoWildImages_MtEverest_NEP0555.jpg?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fGV2ZXJlc3R8ZW58MHx8MHx8fDA%3D',
                uploadDate: new Date().toISOString()
            },
            {
                id: '2',
                name: 'Sample Audio',
                type: 'audio',
                url: 'https://cdn.pixabay.com/download/audio/2022/11/11/audio_684ca37dc0.mp3?filename=mountain-path-125573.mp3',
                thumbnail: 'https://images.unsplash.com/photo-1589606835245-f6f6d42198d4?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8bW91bnRhaW4lMjBtdXNpY3xlbnwwfHwwfHx8MA%3D%3D',
                uploadDate: new Date().toISOString()
            },
            {
                id: '3',
                name: 'Sample Image',
                type: 'image',
                url: 'https://images.unsplash.com/photo-1518684079-3c830dcef090?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8ZHViYWl8ZW58MHx8MHx8fDA%3D',
                thumbnail: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8M3x8ZHViYWl8ZW58MHx8MHx8fDA%3D',
                uploadDate: new Date().toISOString()
            }
        ];

        res.status(200).json({ media: mediaList });
    } catch (error) {
        console.error('Media list error:', error);
        res.status(500).json({ error: 'Failed to retrieve media list' });
    }
});

export default router;

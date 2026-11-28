// server/routes/uploadRoutes.js
import express from 'express';
import multer from 'multer';
import AWS from 'aws-sdk';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
import cors from 'cors';


dotenv.config();
const router = express.Router();

// Configure CORS middleware
const corsOptions = {
    origin: [process.env.FRONTEND_URL, 'http://localhost:5173', 'http://localhost:3000'].filter(Boolean),
    methods: ['POST', 'GET', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400 // 24 hours
};

// Apply CORS middleware to this router
router.use(cors(corsOptions));

// Configure AWS S3
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION || 'us-east-1'
});

// Configure multer for memory storage with increased limit
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB limit to match frontend
    }
});

// File upload endpoint
router.post('/', upload.single('file'), async (req, res) => {
    try {
        // Check if file was uploaded
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        // Get the file buffer
        const buffer = req.file.buffer;
        const contentType = req.file.mimetype;



        // Determine the appropriate folder based on file type
        let folder = 'uploads';
        if (contentType.startsWith('video/')) {
            folder = 'videos';
        } else if (contentType.startsWith('image/')) {
            folder = 'images';
        }

        // Generate S3 key with proper folder structure
        const s3Key = `${folder}/${uuidv4()}.${req.file.originalname.split('.').pop()}`;

        // Upload to S3
        const params = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: s3Key,
            Body: buffer,
            ContentType: contentType,
        };

        const uploadResult = await s3.upload(params).promise();

        // Return the file URL
        return res.status(200).json({
            url: uploadResult.Location,
            key: s3Key,
            message: 'File uploaded successfully'
        });
    } catch (error) {
        console.error('Error uploading file to S3:', error);

        // Handle specific errors
        if (error.message.includes('File too large')) {
            return res.status(413).json({
                error: 'File too large',
                message: 'File size exceeds 100MB limit'
            });
        }

        return res.status(500).json({
            error: 'Failed to upload file',
            details: error.message
        });
    }
});

export default router;
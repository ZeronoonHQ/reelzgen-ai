// deploy-remotion.js
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
    deployFunction,
    deploySite,
    getOrCreateBucket
} from '@remotion/lambda';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const region = process.env.AWS_REGION || 'us-east-1';
const siteName = process.env.REMOTION_SITE_NAME || 'reelzgen';
// The Remotion compositions live in the frontend package (app/remotion)
const entryPoint = process.env.REMOTION_ENTRY || path.resolve(__dirname, '../app/remotion/index.js');

async function deploy() {
    console.log('Starting Remotion deployment...');

    try {
        // 1. Deploy Lambda function
        console.log('Deploying Lambda function...');
        const { functionName } = await deployFunction({
            region,
            timeoutInSeconds: 180,
            memorySizeInMb: 2048,
            createCloudWatchLogGroup: true,
        });

        console.log(`Function deployed: ${functionName}`);

        // 2. Create or reuse bucket
        console.log('Setting up S3 bucket...');
        const { bucketName } = await getOrCreateBucket({
            region,
        });

        console.log(`Using bucket: ${bucketName}`);

        // 3. Deploy site
        console.log('Deploying Remotion site...');
        const { serveUrl } = await deploySite({
            bucketName,
            entryPoint,
            region,
            siteName,
        });

        console.log(`Site deployed successfully!`);
        console.log(`Serve URL: ${serveUrl}`);

        // 4. Save configuration
        console.log('Deployment complete. Add these values to your .env file:');
        console.log(`REMOTION_FUNCTION_NAME=${functionName}`);
        console.log(`REMOTION_BUCKET_NAME=${bucketName}`);
        console.log(`REMOTION_SERVE_URL=${serveUrl}`);

    } catch (error) {
        console.error('Deployment failed:', error);
        process.exit(1);
    }
}

// Run deployment
deploy();
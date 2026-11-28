import 'dotenv/config';
import { deploySite } from '@remotion/lambda';

const main = async () => {
    console.log('Deploying site...');

    const { serveUrl } = await deploySite({
        entryPoint: './remotion/index.js',  // Path to your Remotion entry point
        region: process.env.REMOTION_AWS_REGION || 'us-east-1', // AWS region
        siteName: 'reelzgen',                   // Your site name (used in URL)
        bucketName: process.env.REMOTION_BUCKET_NAME // Remotion Lambda bucket (created by scripts/setup-remotion.js)
    });

    console.log('Site deployed successfully!');
    console.log('Serve URL:', serveUrl);
};

main().catch(console.error);

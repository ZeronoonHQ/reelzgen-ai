import 'dotenv/config';
import { deployFunction, getOrCreateBucket } from '@remotion/lambda';

const main = async () => {
    console.log('Deploying Lambda function...');

    // Deploy the function
    const deployment = await deployFunction({
        region: 'us-east-1',             // Your AWS region
        functionName: 'remotion-render-4-0-279-mem2048mb-disk2048mb-300sec',  // Name of the Lambda function
        memorySizeInMb: 2048,            // Memory allocation (min 1024 recommended)
        timeoutInSeconds: 300,           // Function timeout (5 minutes)
        createCloudWatchLogGroup: true,  // Create CloudWatch logs group
    });

    console.log('Function deployed successfully!');
    console.log('Function ARN:', deployment.functionArn);

    // Create or get the S3 bucket for the site
    const bucket = await getOrCreateBucket({
        region: 'us-east-1',
        bucketName: 'remotion-slideshows', // You can customize this
    });

    console.log('Bucket created/retrieved:', bucket);
};

main().catch(console.error);
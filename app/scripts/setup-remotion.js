import dotenv from 'dotenv';
import { deployFunction, getAwsClient } from '@remotion/lambda';
import { customAlphabet } from 'nanoid';
import { S3Client, HeadBucketCommand, CreateBucketCommand } from "@aws-sdk/client-s3";

dotenv.config();

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz', 6);

const REGION = process.env.REMOTION_AWS_REGION || 'us-east-1';
const MEMORY_SIZE = parseInt(process.env.REMOTION_MEMORY_SIZE || '2048', 10);
const TIMEOUT = parseInt(process.env.REMOTION_TIMEOUT || '300', 10);
const FUNCTION_NAME = process.env.REMOTION_FUNCTION_NAME || `remotion-render-${nanoid()}`;
const S3_BUCKET_NAME = process.env.REMOTION_BUCKET_NAME;

async function setupRemotionLambda() {
    console.log('Setting up Remotion Lambda environment...');

    try {
        // 1. Set up AWS credentials
        console.log(`Using AWS region: ${REGION}`);
        const { credentials } = await getAwsClient({ region: REGION, service: 'lambda' });


        // 2. Create S3 client with credentials
        const s3 = new S3Client({
            region: REGION,
            credentials,
        });

        // 3. Deploy Lambda
        console.log(`Deploying Lambda function: ${FUNCTION_NAME}`);
        const deployment = await deployFunction({
            region: REGION,
            memorySizeInMb: MEMORY_SIZE,
            timeoutInSeconds: TIMEOUT,
            functionName: FUNCTION_NAME,
            createCloudWatchLogGroup: true,
        });

        console.log('Lambda function deployed successfully!');
        console.log('Function details:', {
            functionName: deployment.functionName,
            region: deployment.region,
        });

        // 4. Set up S3 bucket if needed
        if (S3_BUCKET_NAME) {
            console.log(`Using S3 bucket: ${S3_BUCKET_NAME}`);

            try {
                await s3.send(new HeadBucketCommand({ Bucket: S3_BUCKET_NAME }));
                console.log("S3 bucket already exists");
            } catch (err) {
                if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
                    console.log("Creating S3 bucket...");
                    await s3.send(
                        new CreateBucketCommand({
                            Bucket: S3_BUCKET_NAME,
                            CreateBucketConfiguration: REGION === "us-east-1" ? undefined : {
                                LocationConstraint: REGION,
                            },
                        })
                    );
                    console.log("S3 bucket created successfully");
                } else {
                    throw err;
                }
            }
        }

        // 5. Output .env setup
        console.log('\nRemember to add these values to your .env file:');
        console.log(`REMOTION_AWS_REGION=${REGION}`);
        console.log(`REMOTION_FUNCTION_NAME=${deployment.functionName}`);
        console.log(`S3_BUCKET_NAME=${S3_BUCKET_NAME}`);

        console.log('\n✅ Setup complete!');
        console.log('You can now run your Remotion renders using the Lambda function.');

    } catch (error) {
        console.error('❌ Error setting up Remotion Lambda:', error);
        process.exit(1);
    }
}

await setupRemotionLambda();

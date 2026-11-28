// remotion.config.mjs
import { Config } from '@remotion/cli/config';
import { enableLambdaInternally } from '@remotion/lambda/client';

Config.setDelayRenderTimeoutInMilliseconds(60000);

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);

// Enable Remotion Lambda
enableLambdaInternally();

// Set render settings for better video quality
Config.setCodec('h264');
Config.setQuality(80);
Config.setImageFormat('jpeg');
Config.setPixelFormat('yuv420p');

// Set webhook configuration if using webhooks
if (process.env.REMOTION_WEBHOOK_URL) {
    Config.Output.setWebhookUrl(process.env.REMOTION_WEBHOOK_URL);
}

// Additional settings for thumbnail generation
Config.Rendering.setConcurrency(4);
Config.Thumbnails.setThumbnailsEnabled(true);
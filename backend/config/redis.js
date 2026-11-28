// Shared Redis connection settings for the Bull queues (API process + worker.js).
// Works with a local Redis (no password, no TLS) or a hosted one such as Upstash (password + TLS).
import dotenv from 'dotenv';

dotenv.config();

export const redisOptions = {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    ...(process.env.REDIS_PASSWORD ? { password: process.env.REDIS_PASSWORD } : {}),
    ...(process.env.REDIS_TLS === 'true' ? { tls: {} } : {}),
};

// server/utils/logger.js
import winston from 'winston';

// Configure the Winston logger
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp({
            format: 'YYYY-MM-DD HH:mm:ss'
        }),
        winston.format.errors({ stack: true }),
        winston.format.splat(),
        winston.format.json()
    ),
    defaultMeta: { service: 'narrated-slideshow-service' },
    transports: [
        // Write to all logs with level 'info' and below to 'combined.log'
        // Write all logs with level 'error' and below to 'error.log'
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
        new winston.transports.File({ filename: 'logs/combined.log' })
    ]
});

// If we're not in production, also log to the console with a simpler format
if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston.transports.Console({
        format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
        )
    }));
}

// Create custom logging functions with tag prefixes
const customLogger = {
    info: (message, data) => {
        logger.info(`[SLIDESHOW INFO] ${message}`, data || {});
    },
    warn: (message, data) => {
        logger.warn(`[SLIDESHOW WARNING] ${message}`, data || {});
    },
    error: (message, error) => {
        logger.error(`[SLIDESHOW ERROR] ${message}`, { error: error?.stack || error || {} });
    },
    debug: (message, data) => {
        logger.debug(`[SLIDESHOW DEBUG] ${message}`, data || {});
    }
};

export default customLogger;
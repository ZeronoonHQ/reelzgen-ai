// services/contentSchedulerInstance.js
import { ContentScheduler } from './contentScheduler.js';
import logger from '../utils/logger.js';

// Create the singleton instance
let instance = null;

export const getContentSchedulerInstance = () => {
    if (!instance) {
        logger.info('Initializing ContentScheduler singleton instance');
        instance = new ContentScheduler();
    }
    return instance;
};
// services/slideshowHelpers.js
import { supabase } from '../config/supabase.js';

/**
 * Clean script for better avatar speaking
 * @param {string} script - Original script
 * @returns {string} Cleaned script
 */
function cleanScriptForAvatar(script) {
    if (!script) {
        return '';
    }

    // Remove any special formatting that might confuse the API
    let cleanedScript = script
        // Remove scene markers
        .replace(/\[Scene \d+:.*?\]/g, '')
        .replace(/\[Visual:.*?\]/g, '')
        .replace(/Narrator: /g, '')
        // Remove extra quotes
        .replace(/"{2,}/g, '"')
        .replace(/"{2,}/g, '"')
        // Normalize spacing
        .replace(/\s+/g, ' ')
        .trim();

    // If script is too long for HeyGen (over 2000 chars), truncate it
    if (cleanedScript.length > 2000) {
        const sentences = cleanedScript.match(/[^.!?]+[.!?]+/g) || [];
        let shortenedScript = '';

        for (const sentence of sentences) {
            if ((shortenedScript.length + sentence.length) < 1950) {
                shortenedScript += sentence + ' ';
            } else {
                break;
            }
        }

        cleanedScript = shortenedScript.trim();
        console.warn('Script was too long and has been truncated', {
            originalLength: script.length,
            truncatedLength: cleanedScript.length
        });
    }

    return cleanedScript;
}

/**
 * Retry a function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {Object} options - Options for retry
 * @returns {Promise<any>} Result of function
 */
async function retryWithBackoff(fn, options = {}) {
    const {
        maxRetries = 3,
        initialDelay = 1000,
        backoffFactor = 2,
        description = 'operation'
    } = options;

    let attempt = 0;
    let lastError = null;

    while (attempt < maxRetries) {
        try {
            return await fn();
        } catch (error) {
            attempt++;
            lastError = error;
            console.warn(`Retry attempt ${attempt} for ${description} failed:`, error.message);

            if (attempt >= maxRetries) {
                break;
            }

            const delay = initialDelay * Math.pow(backoffFactor, attempt - 1);
            console.info(`Waiting ${delay}ms before retry ${attempt + 1}...`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }

    console.error(`All ${maxRetries} retry attempts for ${description} failed`);
    throw lastError;
}

/**
 * Update slideshow metadata
 * @param {string} slideshowId - Slideshow ID
 * @param {Object} metadata - Metadata to update
 */
async function updateSlideshowMetadata(slideshowId, metadata) {
    try {
        await supabase
            .from('narrated_slideshows')
            .update(metadata)
            .eq('id', slideshowId);
    } catch (error) {
        console.error('Error updating slideshow metadata', { slideshowId, error });
    }
}

/**
 * Fetch slideshow with scenes
 * @param {string} slideshowId - Slideshow ID
 * @returns {Promise<Object|null>} Slideshow data
 */
async function fetchSlideshow(slideshowId) {
    try {
        const { data, error } = await supabase
            .from('narrated_slideshows')
            .select(`
        *,
        slideshow_scenes(*)
      `)
            .eq('id', slideshowId)
            .single();

        if (error) {
            throw error;
        }

        return data;
    } catch (error) {
        console.error('Error fetching slideshow', { slideshowId, error });
        return null;
    }
}

export {
    cleanScriptForAvatar,
    retryWithBackoff,
    updateSlideshowMetadata,
    fetchSlideshow
};
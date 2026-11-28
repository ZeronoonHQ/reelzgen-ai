// slideshowUtils.js
import supabase from '../utils/supabase.ts'

/**
 * Fetch a slideshow by ID
 * @param {string} id - The slideshow ID
 * @returns {Promise<Object>} The slideshow data
 */
export const fetchSlideshow = async (id) => {
    const { data, error } = await supabase
        .from('narrated_slideshows')
        .select(`
      *,
      slideshow_scenes(*)
    `)
        .eq('id', id)
        .single();

    if (error) {
        throw new Error(error.message);
    }

    return data;
};

/**
 * Poll for slideshow status changes
 * @param {string} id - The slideshow ID
 * @param {Function} onStatusChange - Callback when status changes
 * @param {number} interval - Polling interval in ms (default: 5000)
 * @returns {Object} Object with stop method to cancel polling
 */
export const pollSlideshowStatus = (id, onStatusChange, interval = 5000) => {
    let timerId = null;
    let lastStatus = null;

    const checkStatus = async () => {
        try {
            const { data, error } = await supabase
                .from('narrated_slideshows')
                .select('status, output_url')
                .eq('id', id)
                .single();

            if (error) {
                console.error('Error polling slideshow status:', error);
                return;
            }

            // Only call the callback if the status has changed
            if (data.status !== lastStatus) {
                lastStatus = data.status;
                onStatusChange(data);

                // If status is 'completed' or 'failed', stop polling
                if (data.status === 'completed' || data.status === 'failed') {
                    clearInterval(timerId);
                    timerId = null;
                }
            }
        } catch (error) {
            console.error('Error in pollSlideshowStatus:', error);
        }
    };

    // Start the polling
    timerId = setInterval(checkStatus, interval);

    // Initial check
    checkStatus();

    // Return an object with a method to stop polling
    return {
        stop: () => {
            if (timerId) {
                clearInterval(timerId);
                timerId = null;
            }
        }
    };
};

/**
 * Delete a slideshow and its associated resources
 * @param {string} id - The slideshow ID
 * @returns {Promise<boolean>} Success indicator
 */
export const deleteSlideshow = async (id) => {
    try {
        // Fetch the slideshow to get the output URL
        const { data: slideshow, error: fetchError } = await supabase
            .from('narrated_slideshows')
            .select('output_url')
            .eq('id', id)
            .single();

        if (fetchError) {
            throw fetchError;
        }

        // Delete the slideshow from the database
        // Note: The scenes will be deleted automatically via ON DELETE CASCADE
        const { error: deleteError } = await supabase
            .from('narrated_slideshows')
            .delete()
            .eq('id', id);

        if (deleteError) {
            throw deleteError;
        }

        // Return success
        return true;
    } catch (error) {
        console.error('Error deleting slideshow:', error);
        throw error;
    }
};

/**
 * Format timestamp for display
 * @param {string} timestamp - ISO timestamp
 * @returns {string} Formatted date and time
 */
export const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'N/A';

    const date = new Date(timestamp);
    return date.toLocaleString();
};

/**
 * Format duration in seconds to MM:SS
 * @param {number} seconds - Duration in seconds
 * @returns {string} Formatted duration
 */
export const formatDuration = (seconds) => {
    if (!seconds) return 'N/A';

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
};

/**
 * Get status badge color
 * @param {string} status - Slideshow status
 * @returns {string} Color scheme for the badge
 */
export const getStatusColor = (status) => {
    switch (status) {
        case 'completed':
            return 'green';
        case 'processing':
            return 'blue';
        case 'pending':
            return 'yellow';
        case 'failed':
            return 'red';
        default:
            return 'gray';
    }
};

/**
 * Share a slideshow (generate a shareable link)
 * @param {string} id - Slideshow ID
 * @returns {string} Shareable link
 */
export const generateShareLink = (id) => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/shared/slideshows/${id}`;
};
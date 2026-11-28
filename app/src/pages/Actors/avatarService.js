// avatarService.js - Client-side service for interacting with the Supabase avatars

import supabase from '../../../utils/supabase.js'

/**
 * Service for managing avatars in ReelzGen
 */
export const AvatarService = {
    /**
     * Fetch avatars with optional filtering and pagination
     * @param {Object} options - Query options
     * @param {Object} options.filters - Object containing filter criteria
     * @param {number} options.page - Page number (1-based)
     * @param {number} options.pageSize - Number of items per page
     * @param {string} options.sortBy - Column to sort by
     * @param {boolean} options.ascending - Sort direction
     * @param {string} options.search - Search term for name
     * @returns {Promise} - Promise with avatars data
     */
    getAvatars: async ({
                           filters = {},
                           page = 1,
                           pageSize = 20,
                           sortBy = 'created_at',
                           ascending = false,
                           search = ''
                       } = {}) => {
        // Start building the query
        let query = supabase.from('avatars').select('*', { count: 'exact' });

        // Apply filters
        Object.entries(filters).forEach(([key, values]) => {
            if (Array.isArray(values) && values.length > 0) {
                query = query.in(key, values);
            } else if (values !== undefined && values !== null && values !== '') {
                query = query.eq(key, values);
            }
        });

        // Apply search
        if (search) {
            query = query.ilike('name', `%${search}%`);
        }

        // Apply pagination
        const from = (page - 1) * pageSize;
        const to = from + pageSize - 1;
        query = query.range(from, to);

        // Apply sorting
        query = query.order(sortBy, { ascending });

        // Execute the query
        const { data, error, count } = await query;

        if (error) {
            console.error('Error fetching avatars:', error);
            throw error;
        }

        return {
            avatars: data,
            totalCount: count,
            page,
            pageSize,
            totalPages: Math.ceil(count / pageSize)
        };
    },

    /**
     * Get a single avatar by ID
     * @param {string} id - Avatar UUID
     * @returns {Promise} - Promise with avatar data
     */
    getAvatarById: async (id) => {
        const { data, error } = await supabase
            .from('avatars')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            console.error('Error fetching avatar:', error);
            throw error;
        }

        return data;
    },

    /**
     * Get all avatar collections
     * @returns {Promise} - Promise with collections data
     */
    getAvatarCollections: async () => {
        const { data, error } = await supabase
            .from('avatar_collections')
            .select('*, avatar_collection_items(avatar_id)')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching avatar collections:', error);
            throw error;
        }

        return data;
    },

    /**
     * Get avatars by collection ID
     * @param {string} collectionId - Collection UUID
     * @returns {Promise} - Promise with avatars in the collection
     */
    getAvatarsByCollection: async (collectionId) => {
        const { data, error } = await supabase
            .from('avatar_collection_items')
            .select('avatars(*)')
            .eq('collection_id', collectionId)
            .order('display_order');

        if (error) {
            console.error('Error fetching avatars by collection:', error);
            throw error;
        }

        // Extract the avatars from the joined query
        return data.map(item => item.avatars);
    },

    /**
     * Record avatar usage when creating a video
     * @param {string} avatarId - Avatar UUID
     * @param {string} videoId - Video UUID
     * @returns {Promise} - Promise with the usage record
     */
    recordAvatarUsage: async (avatarId, videoId) => {
        const { data, error } = await supabase
            .from('avatar_usage')
            .insert({
                avatar_id: avatarId,
                video_id: videoId,
                user_id: supabase.auth.user()?.id
            })
            .single();

        if (error) {
            console.error('Error recording avatar usage:', error);
            throw error;
        }

        return data;
    },

    /**
     * Get avatar usage statistics
     * @param {string} avatarId - Avatar UUID
     * @returns {Promise} - Promise with usage statistics
     */
    getAvatarStats: async (avatarId) => {
        const { data, error } = await supabase
            .from('avatar_stats')
            .select('*')
            .eq('id', avatarId)
            .single();

        if (error) {
            console.error('Error fetching avatar stats:', error);
            throw error;
        }

        return data;
    },

    /**
     * Get featured avatars
     * @param {number} limit - Number of avatars to return
     * @returns {Promise} - Promise with featured avatars
     */
    getFeaturedAvatars: async (limit = 10) => {
        const { data, error } = await supabase
            .from('avatars')
            .select('*')
            .eq('is_featured', true)
            .order('rating', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error fetching featured avatars:', error);
            throw error;
        }

        return data;
    },

    /**
     * Get new avatars
     * @param {number} limit - Number of avatars to return
     * @returns {Promise} - Promise with new avatars
     */
    getNewAvatars: async (limit = 10) => {
        const { data, error } = await supabase
            .from('avatars')
            .select('*')
            .eq('is_new', true)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error fetching new avatars:', error);
            throw error;
        }

        return data;
    },

    /**
     * Get related avatars
     * @param {string} avatarId - Avatar UUID to find related avatars for
     * @param {number} limit - Number of avatars to return
     * @returns {Promise} - Promise with related avatars
     */
    getRelatedAvatars: async (avatarId, limit = 6) => {
        // First get the current avatar to find its attributes
        const { data: avatar, error: avatarError } = await supabase
            .from('avatars')
            .select('*')
            .eq('id', avatarId)
            .single();

        if (avatarError) {
            console.error('Error fetching avatar:', avatarError);
            throw avatarError;
        }

        // Then find avatars with similar attributes
        const { data, error } = await supabase
            .from('avatars')
            .select('*')
            .neq('id', avatarId) // Exclude the current avatar
            .eq('gender', avatar.gender) // Same gender
            .in('style', [avatar.style]) // Same style
            .in('emotion', [avatar.emotion, 'neutral']) // Same emotion or neutral
            .order('usage_count', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error fetching related avatars:', error);
            throw error;
        }

        return data;
    }
};

export default AvatarService;
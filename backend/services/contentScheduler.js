// server/services/contentScheduler.js
import cron from 'node-cron';
import logger from '../utils/logger.js';
import { renderUGCVideo } from './renderService.js';
import { createNarratedSlideshow } from './slideshowController.js';
import { TalkingActorService } from '../routes/talkingActorService.js';
import { supabase } from '../config/supabase.js';

const talkingActorService = new TalkingActorService();

/**
 * ContentScheduler - Manages automated content generation based on user automation settings
 */
export class ContentScheduler {
    constructor() {
        // Initialize the scheduler with daily, hourly jobs
        this.initializeScheduler();
    }

    /**
     * Initialize all scheduler jobs
     */
    initializeScheduler() {
        // Run every hour at the 0-minute mark to check for posts due in the upcoming hour
        cron.schedule('0 * * * *', async () => {
            logger.info('Running hourly content scheduler job');
            await this.processUpcomingAutomations();
        });

        // Run daily at 1:00 AM - Check for any missed automations
        cron.schedule('0 1 * * *', async () => {
            logger.info('Running daily content scheduler job to check for missed automations');
            await this.processMissedAutomations();
        });

        // Weekly job to refresh content calendar suggestions (Sundays at 2:00 AM)
        cron.schedule('0 2 * * 0', async () => {
            logger.info('Running weekly content calendar refresh');
            await this.refreshContentCalendarSuggestions();
        });

        logger.info('Content scheduler initialized');
    }

    /**
     * Process all automations that are due in the upcoming hour
     */
    async processUpcomingAutomations() {
        try {
            // Get current time
            const now = new Date();

            // Check for automations with next_post_date in the next hour
            const oneHourFromNow = new Date(now);
            oneHourFromNow.setHours(oneHourFromNow.getHours() + 1);

            // Format dates for Supabase query
            const nowStr = now.toISOString();
            const oneHourFromNowStr = oneHourFromNow.toISOString();

            // Find all active automations with next_post_date in the next hour
            const { data: dueAutomations, error } = await supabase
                .from('automations')
                .select('*')
                .eq('status', 'active')
                .gte('next_post_date', nowStr)
                .lt('next_post_date', oneHourFromNowStr);

            if (error) {
                logger.error('Error fetching due automations:', error);
                return;
            }

            logger.info(`Found ${dueAutomations?.length || 0} automations due in the next hour`);

            // Process each automation
            for (const automation of (dueAutomations || [])) {
                await this.processAutomation(automation);
            }
        } catch (error) {
            logger.error('Error in processUpcomingAutomations:', error);
        }
    }

    /**
     * Process any missed automations that were not processed at their scheduled time
     */
    async processMissedAutomations() {
        try {
            const now = new Date();
            const nowStr = now.toISOString();

            // Find all active automations with next_post_date in the past
            const { data: missedAutomations, error } = await supabase
                .from('automations')
                .select('*')
                .eq('status', 'active')
                .lt('next_post_date', nowStr);

            if (error) {
                logger.error('Error fetching missed automations:', error);
                return;
            }

            logger.info(`Found ${missedAutomations?.length || 0} missed automations`);

// Process each missed automation
            for (const automation of (missedAutomations || [])) {
                await this.processAutomation(automation);
            }
        } catch (error) {
            logger.error('Error in processMissedAutomations:', error);
        }
    }

    /**
     * Process a specific automation to generate content
     * @param {Object} automation - The automation record
     */
    async processAutomation(automation) {
        try {
            logger.info(`Processing automation: ${automation.id} - ${automation.name}`);

            // Determine the content type to use based on rotation settings
            let contentType, contentStyle;

            if (automation.content_variation) {
                // Get the next content type in the rotation
                try {
                    const { data: nextTypeResult } = await supabase.rpc('get_next_post_type', {
                        automation_id: automation.id
                    });

                    contentType = nextTypeResult || automation.post_types[0] || 'ugc';
                } catch (rpcError) {
                    logger.error(`Error getting next post type for automation ${automation.id}:`, rpcError);
                    // Fallback to first content type in the list
                    contentType = automation.post_types[0] || 'ugc';
                }
            } else {
                // Use the first content type in the list
                contentType = automation.post_types[0] || 'ugc';
            }

            // Get the style for this content type
            if (automation.post_styles && typeof automation.post_styles === 'object') {
                contentStyle = automation.post_styles[contentType] ||
                    (contentType === 'ugc' ? 'humorous' :
                        contentType === 'talking_actor' ? 'educational' : 'informative');
            } else {
                // Use default style if post_styles is not available
                contentStyle = automation.post_style || 'educational';
            }

            // Map contentType to legacy post_type values for backward compatibility
            const legacyPostType = contentType === 'ugc' ? 'meme' :
                contentType === 'talking_actor' ? 'talking_actor' : 'slideshow';

            // Create a content_queue entry
            const { data: queueItem, error: queueError } = await supabase
                .from('content_queue')
                .insert({
                    automation_id: automation.id,
                    user_id: automation.user_id,
                    post_type: legacyPostType, // For backward compatibility
                    post_style: contentStyle,
                    post_type_original: contentType, // Store the original content type
                    post_style_original: contentStyle, // Store the original style
                    status: 'queued',
                    requires_approval: automation.requires_approval,
                    scheduled_date: automation.next_post_date
                })
                .select()
                .single();

            if (queueError) {
                logger.error('Error creating content queue item:', queueError);
                return;
            }

            // Record the rotation history
            await supabase
                .from('content_rotation_history')
                .insert({
                    automation_id: automation.id,
                    post_type: contentType,
                    post_style: contentStyle
                });

            // Generate content based on the post type
            await this.generateContentForQueueItem(queueItem, contentType, contentStyle);

            // Calculate and update the next post date
            const nextPostDate = this.calculateNextPostDate(automation);

            // Update the automation with the new next_post_date
            const { error: updateError } = await supabase
                .from('automations')
                .update({
                    next_post_date: nextPostDate,
                    updated_at: new Date().toISOString()
                })
                .eq('id', automation.id);

            if (updateError) {
                logger.error('Error updating automation next post date:', updateError);
            }

        } catch (error) {
            logger.error(`Error processing automation ${automation.id}:`, error);
        }
    }

    /**
     * Generate content based on queue item configuration
     * @param {Object} queueItem - The content queue item
     * @param {String} contentType - The original content type
     * @param {String} contentStyle - The style for this content
     */
    async generateContentForQueueItem(queueItem, contentType, contentStyle) {
        try {
            // Update queue status to processing
            await supabase
                .from('content_queue')
                .update({ status: 'processing' })
                .eq('id', queueItem.id);

            // Get user information for content generation
            const { data: userData, error: userError } = await supabase
                .from('users')
                .select('*')
                .eq('id', queueItem.user_id)
                .single();

            if (userError) {
                logger.error('Error fetching user data:', userError);
                await this.updateQueueWithError(queueItem.id, 'User data not found');
                return;
            }

            // Get the automation details for content context
            const { data: automationData, error: autoError } = await supabase
                .from('automations')
                .select('*')
                .eq('id', queueItem.automation_id)
                .single();

            if (autoError) {
                logger.error('Error fetching automation data:', autoError);
                await this.updateQueueWithError(queueItem.id, 'Automation data not found');
                return;
            }

            // Generate content based on the original content type
            let contentResult;

            switch (contentType) {
                case 'ugc': // UGC-style reels
                    contentResult = await this.generateUGCContent(queueItem, userData, automationData, contentStyle);
                    break;

                case 'slideshow': // B-Roll + Voiceover
                    contentResult = await this.generateSlideshowContent(queueItem, userData, automationData, contentStyle);
                    break;

                case 'talking_actor': // Talking Avatar Walkthroughs
                    contentResult = await this.generateTalkingActorContent(queueItem, userData, automationData, contentStyle);
                    break;

                default:
                    logger.error(`Unknown content type: ${contentType}`);
                    await this.updateQueueWithError(queueItem.id, `Unsupported content type: ${contentType}`);
                    return;
            }

            // Update queue with results
            if (contentResult.success) {
                await supabase
                    .from('content_queue')
                    .update({
                        status: queueItem.requires_approval ? 'pending_approval' : 'completed',
                        content_id: contentResult.contentId,
                        video_url: contentResult.videoUrl,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', queueItem.id);

                // If no approval needed, add to completed content
                if (!queueItem.requires_approval) {
                    await supabase
                        .from('generated_content')
                        .insert({
                            user_id: queueItem.user_id,
                            automation_id: queueItem.automation_id,
                            queue_id: queueItem.id,
                            content_type: contentType,
                            video_url: contentResult.videoUrl,
                            status: 'ready'
                        });
                }
            } else {
                await this.updateQueueWithError(queueItem.id, contentResult.error || 'Content generation failed');
            }

        } catch (error) {
            logger.error(`Error generating content for queue item ${queueItem.id}:`, error);
            await this.updateQueueWithError(queueItem.id, error.message || 'Error during content generation');
        }
    }

    /**
     * Generate UGC-style content using existing services
     */
    async generateUGCContent(queueItem, userData, automationData, style) {
        try {
            logger.info(`Generating UGC content for queue item ${queueItem.id} with style: ${style}`);

            // Get a random template based on post style
            const { data: templates, error: templateError } = await supabase
                .from('ugc_templates')
                .select('*')
                .eq('style', style)
                .limit(5);

            if (templateError || !templates || templates.length === 0) {
                logger.error('Error fetching UGC templates:', templateError);
                return { success: false, error: 'No suitable templates found' };
            }

            // Select a random template
            const selectedTemplate = templates[Math.floor(Math.random() * templates.length)];

            // Generate a hook text based on the account description and goal
            const hookText = await this.generateHookText(
                automationData.account_description,
                automationData.account_goal,
                style
            );

            // Create UGC video record
            const { data: ugcVideo, error: videoError } = await supabase
                .from('ugc_videos')
                .insert({
                    user_id: queueItem.user_id,
                    template_id: selectedTemplate.id,
                    hook_text: hookText,
                    text_position: 'bottom',
                    status: 'pending'
                })
                .select()
                .single();

            if (videoError) {
                logger.error('Error creating UGC video record:', videoError);
                return { success: false, error: 'Failed to create video record' };
            }

            // Trigger rendering process using renderUGCVideo
            try {
                await renderUGCVideo({
                    videoId: ugcVideo.id,
                    userId: queueItem.user_id,
                    hookText: hookText,
                    avatarVideoUrl: selectedTemplate.video_url,
                    textPosition: 'bottom'
                });

                return {
                    success: true,
                    contentId: ugcVideo.id,
                    videoUrl: null // Will be updated when rendering completes
                };
            } catch (renderError) {
                logger.error('Error rendering UGC video:', renderError);
                return { success: false, error: 'Rendering failed: ' + renderError.message };
            }
        } catch (error) {
            logger.error('Error in generateUGCContent:', error);
            return { success: false, error: error.message || 'UGC content generation failed' };
        }
    }

    /**
     * Generate B-Roll + Voiceover content using existing services
     */
    async generateSlideshowContent(queueItem, userData, automationData, style) {
        try {
            logger.info(`Generating slideshow content for queue item ${queueItem.id} with style: ${style}`);

            // Generate a title and prompt based on automation data and style
            const title = `${automationData.account_name || 'Brand'} - ${style.charAt(0).toUpperCase() + style.slice(1)}`;
            let prompt = '';

            switch (style) {
                case 'informative':
                    prompt = `Create an informative, fact-based slideshow about ${automationData.account_description}. Focus on data points, statistics, and clear explanations related to ${automationData.account_goal}.`;
                    break;
                case 'storytelling':
                    prompt = `Create a narrative-driven slideshow that tells a compelling story about ${automationData.account_description}. Build an emotional journey related to ${automationData.account_goal}.`;
                    break;
                case 'inspirational':
                    prompt = `Create an uplifting, motivational slideshow about ${automationData.account_description}. Focus on aspirational content and encourage viewers to take action related to ${automationData.account_goal}.`;
                    break;
                case 'tutorial':
                    prompt = `Create a step-by-step guide slideshow about ${automationData.account_description}. Break down processes or concepts into clear instructions related to ${automationData.account_goal}.`;
                    break;
                default:
                    prompt = `Create a professional slideshow about ${automationData.account_description}. Focus on key benefits and solutions related to ${automationData.account_goal}.`;
            }

            // Create narrated slideshow via existing controller
            const slideshowResult = await createNarratedSlideshow({
                body: {
                    title,
                    prompt,
                    userId: queueItem.user_id,
                    avatarType: 'default' // Use default avatar or customize based on preferences
                },
                // Mock response object for the controller
                status: () => ({ json: () => ({}) })
            });

            if (!slideshowResult || !slideshowResult.slideshowId) {
                logger.error('Error creating narrated slideshow');
                return { success: false, error: 'Failed to initialize slideshow' };
            }

            return {
                success: true,
                contentId: slideshowResult.slideshowId,
                videoUrl: null // Will be updated when slideshow generation completes
            };
        } catch (error) {
            logger.error('Error in generateSlideshowContent:', error);
            return { success: false, error: error.message || 'Slideshow content generation failed' };
        }
    }

    /**
     * Generate Talking Actor content using existing services
     */
    async generateTalkingActorContent(queueItem, userData, automationData, style) {
        try {
            logger.info(`Generating talking actor content for queue item ${queueItem.id} with style: ${style}`);

            // Select a voice based on style
            const voiceId = await this.getAppropriateVoiceId(style);

            // Select an actor based on style
            const actorId = await this.getAppropriateActorId(style);

            // Generate script based on automation data and style
            const script = await this.generateTalkingActorScript(
                automationData.account_description,
                automationData.account_goal,
                style
            );

            // Create talking actor video via existing service
            const result = await talkingActorService.generateVideo({
                userId: queueItem.user_id,
                actorId,
                voiceId,
                script,
                optimizeScript: true
            });

            if (!result || !result.taskId) {
                logger.error('Error creating talking actor video');
                return { success: false, error: 'Failed to initialize talking actor video' };
            }

            return {
                success: true,
                contentId: result.taskId,
                videoUrl: null // Will be updated when video generation completes
            };
        } catch (error) {
            logger.error('Error in generateTalkingActorContent:', error);
            return { success: false, error: error.message || 'Talking actor content generation failed' };
        }
    }

    /**
     * Generate hook text for UGC videos based on style
     */
    async generateHookText(accountDescription, accountGoal, style) {
        try {
            // In a production implementation, use OpenAI or a similar service
            // For now, we'll use tailored templates based on style
            const hooks = {
                'humorous': [
                    "I never thought I'd say this, but...",
                    "This changed everything in just 3 days...",
                    "Don't make this mistake like I did..."
                ],
                'inspirational': [
                    "The one thing that transformed my results...",
                    "I discovered this powerful method that...",
                    "This approach completely changed how I..."
                ],
                'educational': [
                    "Here's what nobody tells you about...",
                    "The 3 most important facts about...",
                    "What I wish I knew before starting..."
                ],
                'trendy': [
                    "This hack is going viral for a reason...",
                    "Everyone's talking about this technique...",
                    "The trend that's changing everything in..."
                ]
            };

            // Select a random hook from the appropriate style
            const styleHooks = hooks[style] || hooks['educational'];
            const selectedHook = styleHooks[Math.floor(Math.random() * styleHooks.length)];

            // Create a hook that combines the template with relevant information
            let hookContent = accountDescription;
            if (accountDescription.length > 60) {
                hookContent = accountDescription.substring(0, 57) + '...';
            }

            return `${selectedHook} ${hookContent}`;
        } catch (error) {
            logger.error('Error generating hook text:', error);
            return `Discover how to achieve better results with our solution.`;
        }
    }

    /**
     * Generate script for talking actor videos based on style
     */
    async generateTalkingActorScript(accountDescription, accountGoal, style) {
        // In a production implementation, use OpenAI or similar
        let scriptTemplate = '';

        switch (style) {
            case 'professional':
                scriptTemplate = `Hello, I'm here to discuss an important solution for professionals like you. 
        
${accountDescription}

Our approach is designed specifically to help you ${accountGoal}

Let me walk you through the key benefits:
1. Streamlined processes that save you valuable time
2. Enhanced results through proven methodologies
3. Expert support whenever you need guidance

I invite you to consider how this solution can transform your professional outcomes.`;
                break;

            case 'conversational':
                scriptTemplate = `Hey there! So glad you're here today. 
        
Let me tell you about something that's been really helpful for a lot of people lately. ${accountDescription}

It's pretty amazing how it can help you ${accountGoal}

Here's the cool thing about it:
- It's super easy to use, even if you're not tech-savvy
- You'll see results pretty quickly, which is always nice
- And it just fits into your life without a bunch of hassle

What do you think? Sounds like something that might work for you?`;
                break;

            case 'educational':
                scriptTemplate = `Welcome to this quick overview. Today we're learning about an important solution.
        
${accountDescription}

The primary purpose of this approach is to help you ${accountGoal}

Let's break down how it works:
1. First, we identify your specific requirements
2. Then, we implement a customized strategy
3. Finally, we measure results and optimize accordingly

Understanding these concepts will help you make better decisions going forward.`;
                break;

            case 'enthusiastic':
                scriptTemplate = `Wow! I'm SO excited to share this with you today!
        
This is absolutely game-changing: ${accountDescription}

Just imagine being able to ${accountGoal} - it's incredible!

Here's why people are LOVING this:
- It's revolutionary in how it transforms your experience
- The results are AMAZING and happen so quickly
- You'll be wondering how you ever lived without it!

Don't wait another moment to transform your life with this solution!`;
                break;

            default:
                scriptTemplate = `Hello! I'm here to tell you about something important.
        
${accountDescription}

This solution is designed to help you ${accountGoal}

Let me share the key benefits:
1. First, it simplifies your process
2. Second, it improves your results
3. Finally, it provides ongoing support

I hope you'll consider how this can help you achieve your goals.`;
        }

        return scriptTemplate;
    }

    /**
     * Get an appropriate voice ID based on style
     */
    async getAppropriateVoiceId(style) {
        // This would typically fetch from your voice options table
        // Map styles to appropriate voices
        const voiceMap = {
            'professional': "3d4ac84207c8416a85c619e2ef7204c0", // Professional male voice
            'conversational': "XrExE9yKIg1WjnnlVkGX", // Friendly female voice
            'educational': "b866cd0853de484b9e2a8669ce47eaca", // Clear, articulate voice
            'enthusiastic': "qNT99Nc6RxR85aKMyn45" // Energetic voice
        };

        return voiceMap[style] || "3d4ac84207c8416a85c619e2ef7204c0"; // Default to professional voice
    }

    /**
     * Get an appropriate actor ID based on style
     */
    async getAppropriateActorId(style) {
        // This would typically fetch from your actors table
        // Map styles to appropriate actors
        const actorMap = {
            'professional': "b866cd0853de484b9e2a8669ce47eaca", // Professional-looking actor
            'conversational': "XrExE9yKIg1WjnnlVkGX", // Friendly-looking actor
            'educational': "3d4ac84207c8416a85c619e2ef7204c0", // Teacher-like actor
            'enthusiastic': "qNT99Nc6RxR85aKMyn45" // Energetic-looking actor
        };

        return actorMap[style] || "b866cd0853de484b9e2a8669ce47eaca"; // Default actor
    }

    /**
     * Update queue item with error status
     */
    async updateQueueWithError(queueId, errorMessage) {
        try {
            await supabase
                .from('content_queue')
                .update({
                    status: 'failed',
                    error_message: errorMessage,
                    updated_at: new Date().toISOString()
                })
                .eq('id', queueId);
        } catch (error) {
            logger.error(`Error updating queue item ${queueId} with error:`, error);
        }
    }

    /**
     * Calculate the next post date based on frequency, selected days, and time
     */
    calculateNextPostDate(automation) {
        const today = new Date();
        const postDays = automation.post_days || {
            monday: false,
            tuesday: false,
            wednesday: false,
            thursday: false,
            friday: false,
            saturday: false,
            sunday: false
        };

        // Get post time from automation settings
        let postTimeHours = 10; // Default to 10 AM
        let postTimeMinutes = 0;

        if (automation.post_time) {
            // If post_time is a string like "14:30"
            if (typeof automation.post_time === 'string' && automation.post_time.includes(':')) {
                const [hours, minutes] = automation.post_time.split(':').map(Number);
                postTimeHours = hours;
                postTimeMinutes = minutes;
            }
            // If post_time is a Date/Timestamp object
            else if (automation.post_time instanceof Date) {
                postTimeHours = automation.post_time.getHours();
                postTimeMinutes = automation.post_time.getMinutes();
            }
        }

        // Map day names to day numbers (0 = Sunday, 1 = Monday, etc.)
        const dayMap = {
            sunday: 0,
            monday: 1,
            tuesday: 2,
            wednesday: 3,
            thursday: 4,
            friday: 5,
            saturday: 6
        };

        // Convert post days to array of enabled day numbers
        const enabledDays = Object.entries(postDays)
            .filter(([_, enabled]) => enabled)
            .map(([day]) => dayMap[day]);

        // If no days are selected, default to tomorrow
        if (enabledDays.length === 0) {
            const nextDate = new Date();
            nextDate.setDate(today.getDate() + 1);
            nextDate.setHours(postTimeHours, postTimeMinutes, 0, 0);
            return nextDate.toISOString();
        }

        // Get current day of week
        const dayOfWeek = today.getDay();

        // Calculate next post date based on frequency
        let nextDate = new Date(today);
        const frequency = automation.frequency || 'daily';

        switch (frequency) {
            case 'daily': {
                // Find the next enabled day
                let daysToAdd = 0;
                for (let i = 1; i <= 7; i++) {
                    const checkDay = (dayOfWeek + i) % 7;
                    if (enabledDays.includes(checkDay)) {
                        daysToAdd = i;
                        break;
                    }
                }

                if (daysToAdd === 0) daysToAdd = 1; // Default to tomorrow if no enabled days
                nextDate.setDate(today.getDate() + daysToAdd);
                break;
            }

            case 'weekly': {
                // Find the next enabled day at least 7 days from now
                let daysToAdd = 7; // Start with a week from today
                let found = false;

                for (let i = 7; i <= 13; i++) {
                    const checkDay = (dayOfWeek + i) % 7;
                    if (enabledDays.includes(checkDay)) {
                        daysToAdd = i;
                        found = true;
                        break;
                    }
                }

                // If no enabled days found within next week, use first enabled day
                if (!found && enabledDays.length > 0) {
                    // Find days until the next occurrence of the first enabled day
                    const targetDay = enabledDays[0];
                    daysToAdd = (targetDay - dayOfWeek + 7) % 7;
                    if (daysToAdd === 0) daysToAdd = 7; // If today, then next week
                }

                nextDate.setDate(today.getDate() + daysToAdd);
                break;
            }

            case 'biweekly': {
                // Find the next enabled day at least 14 days from now
                let daysToAdd = 14; // Start with two weeks from today
                let found = false;

                for (let i = 14; i <= 20; i++) {
                    const checkDay = (dayOfWeek + i) % 7;
                    if (enabledDays.includes(checkDay)) {
                        daysToAdd = i;
                        found = true;
                        break;
                    }
                }

                // If no enabled days found within next two weeks, use first enabled day
                if (!found && enabledDays.length > 0) {
                    // Find days until the next occurrence of the first enabled day
                    const targetDay = enabledDays[0];
                    daysToAdd = (targetDay - dayOfWeek + 14) % 7 + 14;
                }

                nextDate.setDate(today.getDate() + daysToAdd);
                break;
            }

            default:
                // Default to tomorrow
                nextDate.setDate(today.getDate() + 1);
        }

        // Set the post time
        nextDate.setHours(postTimeHours, postTimeMinutes, 0, 0);

        return nextDate.toISOString();
    }

    /**
     * Refresh content calendar suggestions for users
     */
    async refreshContentCalendarSuggestions() {
        logger.info('Refreshing content calendar suggestions');

        try {
            // Get all active users with automations
            const { data: users, error } = await supabase
                .from('automations')
                .select('user_id')
                .eq('status', 'active')
                .then(result => {
                    // Get unique users
                    const uniqueUsers = [...new Set((result.data || []).map(item => item.user_id))];
                    return { data: uniqueUsers };
                });

            if (error) {
                logger.error('Error fetching users with active automations:', error);
                return;
            }

            // For each user, generate 4 weeks of content suggestions
            for (const userId of (users || [])) {
                await this.generateContentSuggestions(userId);
            }
        } catch (error) {
            logger.error('Error refreshing content calendar suggestions:', error);
        }
    }

    /**
     * Generate content suggestions for a specific user
     */
    async generateContentSuggestions(userId) {
        try {
            // Get user's automations to understand their content preferences
            const { data: userAutomations, error } = await supabase
                .from('automations')
                .select('*')
                .eq('user_id', userId)
                .eq('status', 'active');

            if (error || !userAutomations || userAutomations.length === 0) {
                logger.warn(`No active automations found for user ${userId}`);
                return;
            }

            // Extract content preferences from all automations
            const contentTypes = [];
            const contentStyles = {};

            userAutomations.forEach(automation => {
                // Add content types
                if (automation.post_types && Array.isArray(automation.post_types)) {
                    automation.post_types.forEach(type => {
                        if (!contentTypes.includes(type)) {
                            contentTypes.push(type);
                        }
                    });
                } else if (automation.post_type) {
                    // Legacy support
                    const type = automation.post_type === 'meme' ? 'ugc' :
                        automation.post_type === 'talking_actor' ? 'talking_actor' : 'slideshow';
                    if (!contentTypes.includes(type)) {
                        contentTypes.push(type);
                    }
                }

                // Add content styles
                if (automation.post_styles && typeof automation.post_styles === 'object') {
                    Object.entries(automation.post_styles).forEach(([type, style]) => {
                        if (!contentStyles[type]) {
                            contentStyles[type] = [];
                        }
                        if (!contentStyles[type].includes(style)) {
                            contentStyles[type].push(style);
                        }
                    });
                } else if (automation.post_style) {
                    // Legacy support
                    const type = automation.post_type === 'meme' ? 'ugc' :
                        automation.post_type === 'talking_actor' ? 'talking_actor' : 'slideshow';
                    if (!contentStyles[type]) {
                        contentStyles[type] = [];
                    }
                    if (!contentStyles[type].includes(automation.post_style)) {
                        contentStyles[type].push(automation.post_style);
                    }
                }
            });

            // Fill in default content styles if none are found
            if (contentTypes.includes('ugc') && (!contentStyles['ugc'] || contentStyles['ugc'].length === 0)) {
                contentStyles['ugc'] = ['humorous', 'educational'];
            }
            if (contentTypes.includes('talking_actor') && (!contentStyles['talking_actor'] || contentStyles['talking_actor'].length === 0)) {
                contentStyles['talking_actor'] = ['professional', 'educational'];
            }
            if (contentTypes.includes('slideshow') && (!contentStyles['slideshow'] || contentStyles['slideshow'].length === 0)) {
                contentStyles['slideshow'] = ['informative', 'tutorial'];
            }

            // Generate 4 weeks of suggestions (28 days)
            const today = new Date();
            const suggestions = [];

            for (let i = 1; i <= 28; i++) {
                const suggestedDate = new Date(today);
                suggestedDate.setDate(today.getDate() + i);

                // Generate suggestions for all content types with rotation
                contentTypes.forEach((contentType, index) => {
                    if (i % contentTypes.length === index) {
                        // Pick a style for this content type
                        const availableStyles = contentStyles[contentType] || ['default'];
                        const contentStyle = availableStyles[Math.floor(Math.random() * availableStyles.length)];

                        // Generate a suggestion title based on content type and style
                        let title;

                        switch(contentType) {
                            case 'ugc':
                                title = `UGC Testimonial: ${contentStyle} video about your key benefits`;
                                break;
                            case 'talking_actor':
                                title = `Talking Avatar: ${contentStyle} explanation of your features`;
                                break;
                            case 'slideshow':
                                title = `Narrated Slideshow: ${contentStyle} presentation of your solution`;
                                break;
                            default:
                                title = `${contentType} content: ${contentStyle} style`;
                        }

                        suggestions.push({
                            user_id: userId,
                            suggested_date: suggestedDate.toISOString().split('T')[0],
                            content_type: contentType,
                            content_style: contentStyle,
                            title,
                            is_used: false
                        });
                    }
                });
            }

            // Clear old unused suggestions before adding new ones
            await supabase
                .from('content_suggestions')
                .delete()
                .eq('user_id', userId)
                .eq('is_used', false);

            // Insert new suggestions
            if (suggestions.length > 0) {
                const { error: insertError } = await supabase
                    .from('content_suggestions')
                    .insert(suggestions);

                if (insertError) {
                    logger.error(`Error inserting content suggestions for user ${userId}:`, insertError);
                } else {
                    logger.info(`Generated ${suggestions.length} content suggestions for user ${userId}`);
                }
            }
        } catch (error) {
            logger.error(`Error generating content suggestions for user ${userId}:`, error);
        }
    }
}
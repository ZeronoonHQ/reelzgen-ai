// routes/credits.js
import express from 'express';
// import { authenticateUser } from '../middleware/auth.js';
import { supabase } from '../config/supabase.js';

const router = express.Router();
// Check and deduct credits
const creditCheck = ('/credits/check', async (req, res) => {

    const { videoType, resolution, duration, creditsRequired, userId } = req.body;

    try {
        // if (!resolution || !duration || !creditsRequired) {
        //     throw new Error('Missing required parameters');
        // }

        console.log(userId)

        // Start by checking subscription
        const { data: subscription, error: checkError } = await supabase
            .from('subscriptions')
            .select('id, credits')
            .eq('user_id', userId)
            .gte('credits', creditsRequired)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

        if (checkError || !subscription) {
            throw new Error('Insufficient credits. Please upgrade your plan or purchase additional credits.');
        }

        const newCredits = subscription.credits - creditsRequired;

        // Deduct credits
        const { error: updateError, data: updatedSub } = await supabase
            .from('subscriptions')
            .update({ credits: newCredits, updated_at: new Date().toISOString() })
            .eq('id', subscription.id)
            .select()
            .single();

        if (updateError) {
            console.error(updateError);
            throw new Error('Failed to deduct credits.');
        }

        // Log credit usage
        const featureDetails = {
            videoType,
            resolution,
            duration
        };

        const { error: logError } = await supabase
            .from('credit_usage')
            .insert([
                {
                    user_id: userId,
                    subscription_id: subscription.id,
                    credits_used: creditsRequired,
                    feature_type: 'video_generation',
                    feature_details: JSON.stringify(featureDetails),
                    created_at: new Date().toISOString()
                }
            ]);

        if (logError) {
            console.error(logError);
            throw new Error('Failed to log credit usage.');
        }

        return res.status(200).json({
            success: true,
            remainingCredits: newCredits,
            message: `Successfully deducted ${creditsRequired} credits`
        });

    } catch (error) {
        console.error('Credit check error:', error);
        return res.status(400).json({
            success: false,
            message: error.message || 'Failed to process credits'
        });
    }
});

export default creditCheck;

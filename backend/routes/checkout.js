import express from 'express';
import Stripe from 'stripe';
const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-08-16' });
import { supabase } from "../config/supabase.js";

// POST /create-checkout-session
const createCheckout = async (req, res) => {
    const { plan, userId, isTrial, mode = 'subscription' } = req.body; // Include checkout mode
    try {
        // Map plans to Stripe Price IDs
        // Stripe Price IDs come from the environment (see .env.example)
        const priceIdMap = {
            starterMonthly: process.env.STRIPE_PRICE_STARTER_MONTHLY,
            starterYearly: process.env.STRIPE_PRICE_STARTER_YEARLY,
            growthMonthly: process.env.STRIPE_PRICE_GROWTH_MONTHLY,
            growthYearly: process.env.STRIPE_PRICE_GROWTH_YEARLY,
            proMonthly: process.env.STRIPE_PRICE_PRO_MONTHLY,
            proYearly: process.env.STRIPE_PRICE_PRO_YEARLY,
            sparkMonthly: process.env.STRIPE_PRICE_SPARK_MONTHLY,
            sparkYearly: process.env.STRIPE_PRICE_SPARK_YEARLY,
        };

        const priceId = priceIdMap[plan];
        if (!priceId) throw new Error('Invalid plan type');

        // Create session with appropriate mode and line items
        const sessionConfig = {
            payment_method_types: ['card', 'link'],
            mode: mode, // Use the mode passed from the client
            success_url: `${process.env.FRONTEND_URL}/success`,
            cancel_url: `${process.env.FRONTEND_URL}/cancel`,
            metadata: { userId, plan, trial: isTrial?.toString() || 'false' },
        };

        // Add line items based on the mode
        if (mode === 'subscription') {
            sessionConfig.line_items = [{ price: priceId, quantity: 1 }];
        } else if (mode === 'payment') {
            sessionConfig.line_items = [{ price: priceId, quantity: 1 }];
        }

        const session = await stripe.checkout.sessions.create(sessionConfig);

        // Store session in Supabase
        await supabase.from("orders").insert([
            {
                user_id: userId,
                product_id: priceId,
                stripe_session_id: session.id,
                status: "pending",
                payment_type: mode
            }
        ]);

        res.json({ id: session.id });
    } catch (error) {
        console.error('Error creating session:', error.message);
        res.status(500).json({ error: error.message });
    }
};

export default createCheckout;
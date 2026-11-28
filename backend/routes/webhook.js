import Stripe from 'stripe';
import {supabase} from "../config/supabase.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-08-16' });
const endpointSecret = process.env.STRIPE_ENDPOINT_SECRET;

// Define plan credits
const planCredits = {
    starterMonthly: 100,
    starterYearly: 100,
    growthMonthly: 250,
    growthYearly: 250,
    proMonthly: 800,
    proYearly: 800,
    sparkMonthly: 2000,
    sparkYearly: 2000,
};

const webhook = async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const payload = req.body;

    let event;

    try {
        event = stripe.webhooks.constructEvent(payload, sig, endpointSecret);
    } catch (err) {
        console.error('Webhook signature verification failed:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const userId = session.metadata.userId;
        const plan = session.metadata.plan;
        const stripeSubscriptionId = session.subscription;
        const credits = planCredits[plan];
        const expirationDate = new Date();
        expirationDate.setMonth(expirationDate.getMonth() + (plan.includes('Yearly') ? 12 : 1));

        // Update orders table
        await supabase
            .from("orders")
            .update({ status: "paid" })
            .eq("stripe_session_id", session.id);

        // Update subscriptions table
        const { error } = await supabase
            .from("subscriptions")
            .upsert([
                {
                    user_id: userId,
                    plan: plan,
                    entitlement_status: "active",
                    credits: credits,
                    trial: isTrial,
                    trial_end: isTrial ? expirationDate : null,
                    expiration_date: expirationDate,
                    stripe_subscription_id: stripeSubscriptionId
                }
            ]);

        if (error) {
            console.error("Error updating subscription:", error);
            return res.status(500).send("Subscription update failed");
        }

        console.log(`Subscription updated for user ${userId} with plan ${plan}`);

    } else if (event.type === 'invoice.payment_succeeded') {
        // Reset credits on renewal
        const invoice = event.data.object;
        const subscriptionId = invoice.subscription;

        const { data, error } = await supabase
            .from("subscriptions")
            .select("user_id, plan")
            .eq("stripe_subscription_id", subscriptionId)
            .single();

        if (error || !data) {
            console.error("Error fetching subscription:", error);
            return res.status(500).send("Subscription fetch failed");
        }

        const renewedCredits = planCredits[data.plan];

        await supabase
            .from("subscriptions")
            .update({ credits: renewedCredits })
            .eq("stripe_subscription_id", subscriptionId);

        console.log(`Credits reset for user ${data.user_id}`);
    } else {
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
};

export default webhook;

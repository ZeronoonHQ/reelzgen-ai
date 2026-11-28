'use client'

import { useState } from 'react'
import { CheckIcon } from '@heroicons/react/24/outline'
import { loadStripe } from '@stripe/stripe-js'
import { API_URL } from '@/config';

function classNames(...classes) {
    return classes.filter(Boolean).join(' ')
}

// Stripe public key
const stripePublicKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = loadStripe(stripePublicKey);

// Pricing plans data
const pricingPlans = {
    monthly: {
        creator: 49.99,
        pro: 99.99,
        enterprise: 199.99,
        spark: 499.99
    },
    annual: {
        creator: 33.25,
        pro: 66.50,
        enterprise: 132.99,
        spark: 332.99
    }
}

// Plan IDs for Stripe checkout
const planIds = {
    creator: {
        monthly: "starterMonthly",
        annual: "starterYearly"
    },
    pro: {
        monthly: "growthMonthly",
        annual: "growthYearly"
    },
    enterprise: {
        monthly: "proMonthly",
        annual: "proYearly"
    },
    spark: {
        monthly: "sparkMonthly",
        annual: "sparkYearly"
    }
};

export default function PricingSection() {
    const [billingCycle, setBillingCycle] = useState('monthly')

    // Redirect to Stripe checkout
    const redirectToCheckout = async (planId) => {
        const userId = "anonymous"; // This will be updated with actual user ID after login/registration
        const isTrial = false; // We're not using trial anymore

        const stripe = await stripePromise;
        if (!stripe) {
            alert('Stripe could not be initialized. Please try again later.');
            return;
        }

        const response = await fetch(`${API_URL}/create-checkout-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ plan: planId, userId, isTrial }),
        });

        const session = await response.json();

        if (!session.id) {
            alert('An error occurred. Please try again.');
            return;
        }

        const result = await stripe.redirectToCheckout({ sessionId: session.id });

        if (result.error) {
            alert(result.error.message);
        }
    };

    return (
        <div id="pricing" className="relative isolate bg-white px-6 py-24 sm:py-32 lg:px-8">
            <div className="mx-auto max-w-4xl text-center">
                <h2 className="text-base font-semibold text-indigo-600">Flexible Plans</h2>
                <p className="mt-2 text-5xl font-semibold tracking-tight text-gray-900 sm:text-6xl">
                    Create Reels with Ease
                </p>
            </div>

            {/* Billing Cycle Toggle */}
            <div className="flex justify-center mt-8">
                <div className="flex items-center bg-gray-100 rounded-full p-1">
                    <button
                        onClick={() => setBillingCycle('monthly')}
                        className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                            billingCycle === 'monthly'
                                ? 'bg-indigo-600 text-white'
                                : 'text-gray-600 hover:bg-gray-200'
                        }`}
                    >
                        Monthly
                    </button>
                    <button
                        onClick={() => setBillingCycle('annual')}
                        className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                            billingCycle === 'annual'
                                ? 'bg-indigo-600 text-white'
                                : 'text-gray-600 hover:bg-gray-200'
                        }`}
                    >
                        Annually <span className="text-green-500">(Save 40%)</span>
                    </button>
                </div>
            </div>

            <p className="mx-auto mt-6 max-w-2xl text-lg font-medium text-gray-600 sm:text-xl text-center">
                Full money-back guarantee. No questions asked.
            </p>

            {/* Main Pricing Plans (3 columns) */}
            <div className="mx-auto mt-16 grid max-w-lg grid-cols-1 items-center gap-y-6 sm:mt-20 lg:max-w-6xl lg:grid-cols-3">
                {/* Pro Plan */}
                <div
                    className={classNames(
                        'bg-white/60 sm:mx-8 lg:mx-0',
                        'rounded-3xl p-8 ring-1 ring-gray-900/10 sm:p-10'
                    )}
                >
                    <h3 id="pro-plan" className="text-indigo-600 text-base font-semibold">
                        Creator
                    </h3>
                    <p className="mt-4 flex items-baseline gap-x-2">
                        <span className="text-gray-900 text-5xl font-semibold tracking-tight">
                            ${pricingPlans[billingCycle].pro}
                        </span>
                        <span className="text-gray-500 text-base">/month</span>
                    </p>
                    <p className="mt-6 text-base text-gray-600">Start today, cancel anytime.</p>
                    <ul role="list" className="mt-8 space-y-3 text-sm text-gray-600 sm:mt-10">
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            20 Videos/month
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            Generate unlimited video hooks
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            Export Without Watermark
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            AI Script Generation
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            Create your own AI actor (150 images and 30 videos)
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            Basic Growth Consulting
                        </li>
                    </ul>
                    <button
                        onClick={() => redirectToCheckout(planIds.pro[billingCycle])}
                        aria-describedby="pro-plan"
                        className="mt-8 block w-full rounded-md px-3.5 py-2.5 text-center text-sm font-semibold text-indigo-600 ring-1 ring-inset ring-indigo-200 hover:ring-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:mt-10"
                    >
                        Get Started
                    </button>
                    <p className="mt-6 text-sm/[17px] text-center text-black">Instant Access & Moneyback Guarantee</p>
                </div>

                {/* Enterprise Plan (Featured) */}
                <div
                    className={classNames(
                        'relative bg-gray-900 shadow-2xl scale-105 z-10',
                        'rounded-3xl p-8 ring-1 ring-gray-900/10 sm:p-10'
                    )}
                >
                    <div className="absolute -top-4 left-0 right-0 flex justify-center">
                        <span className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-0.5 text-sm font-medium text-indigo-800">
                            Most Popular
                        </span>
                    </div>
                    <h3 id="enterprise-plan" className="text-indigo-400 text-base font-semibold">
                        Enterprise
                    </h3>
                    <p className="mt-4 flex items-baseline gap-x-2">
                        <span className="text-white text-5xl font-semibold tracking-tight">
                            ${pricingPlans[billingCycle].enterprise}
                        </span>
                        <span className="text-gray-400 text-base">/month</span>
                    </p>
                    <p className="mt-6 text-base text-gray-300">Start today, cancel anytime.</p>
                    <ul role="list" className="mt-8 space-y-3 text-sm text-gray-300 sm:mt-10">
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-400 h-6 w-5 flex-none"/>
                            50 Videos/month
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-400 h-6 w-5 flex-none"/>
                            Generate unlimited video hooks
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-400 h-6 w-5 flex-none"/>
                            Export Without Watermark
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-400 h-6 w-5 flex-none"/>
                            Advanced AI Script Generation
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-400 h-6 w-5 flex-none"/>
                            Create your own AI actor (500 images and 100 videos)
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-400 h-6 w-5 flex-none"/>
                            Priority Growth Consulting
                        </li>
                    </ul>
                    <button
                        onClick={() => redirectToCheckout(planIds.enterprise[billingCycle])}
                        aria-describedby="enterprise-plan"
                        className="mt-8 block w-full rounded-md bg-indigo-500 px-3.5 py-2.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-indigo-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 sm:mt-10"
                    >
                        Get Started
                    </button>
                    <p className="mt-6 text-sm/[17px] text-center text-gray-100">Instant Access & Moneyback Guarantee</p>
                </div>

                {/* Spark Plan */}
                <div
                    className={classNames(
                        'bg-white/60 sm:mx-8 lg:mx-0',
                        'rounded-3xl p-8 ring-1 ring-gray-900/10 sm:p-10'
                    )}
                >
                    <h3 id="spark-plan" className="text-indigo-600 text-base font-semibold">
                        Spark
                    </h3>
                    <p className="mt-4 flex items-baseline gap-x-2">
                        <span className="text-gray-900 text-5xl font-semibold tracking-tight">
                            ${pricingPlans[billingCycle].spark}
                        </span>
                        <span className="text-gray-500 text-base">/month</span>
                    </p>
                    <p className="mt-6 text-base text-gray-600">Start today, cancel anytime.</p>
                    <ul role="list" className="mt-8 space-y-3 text-sm text-gray-600 sm:mt-10">
                        <li className="flex gap-x-3">
                            <CheckIcon className="text-indigo-600 h-6 w-5 flex-none"/>
                            150 Videos/month
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            Generate unlimited video hooks
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            Export Without Watermark
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            Premium AI Script Generation
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            Create unlimited AI actors
                        </li>
                        <li className="flex gap-x-3">
                            <CheckIcon aria-hidden="true" className="text-indigo-600 h-6 w-5 flex-none"/>
                            VIP Growth Consulting (Weekly Calls)
                        </li>
                    </ul>
                    <button
                        onClick={() => redirectToCheckout(planIds.spark[billingCycle])}
                        aria-describedby="spark-plan"
                        className="mt-8 block w-full rounded-md px-3.5 py-2.5 text-center text-sm font-semibold text-indigo-600 ring-1 ring-inset ring-indigo-200 hover:ring-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:mt-10"
                    >
                        Get Started
                    </button>
                    <p className="mt-6 text-sm/[17px] text-center text-black">Instant Access & Moneyback Guarantee</p>
                </div>
            </div>

            {/* Trial Plan (Horizontal Card) */}
            {/*<div className="mx-auto mt-16 max-w-6xl">*/}
            {/*    <div className="bg-white/60 rounded-3xl p-8 ring-1 ring-gray-900/10 sm:p-10">*/}
            {/*        <div className="flex flex-col md:flex-row justify-between items-start md:items-center">*/}
            {/*            <div className="mb-6 md:mb-0 md:mr-8">*/}
            {/*                <h3 className="text-indigo-600 text-base font-semibold">Starter (Trial)</h3>*/}
            {/*                <p className="mt-2 flex items-baseline gap-x-2">*/}
            {/*                    <span className="text-gray-900 text-3xl font-semibold tracking-tight">*/}
            {/*                        ${pricingPlans[billingCycle].creator}*/}
            {/*                    </span>*/}
            {/*                    <span className="text-gray-500 text-base">/month</span>*/}
            {/*                </p>*/}
            {/*                <p className="mt-2 text-sm text-gray-600">Perfect for trying out the platform</p>*/}
            {/*            </div>*/}

            {/*            <div className="flex-1 mb-6 md:mb-0 md:mx-8">*/}
            {/*                <ul role="list" className="space-y-2 text-sm text-gray-600 grid grid-cols-1 md:grid-cols-2 gap-x-4">*/}
            {/*                    <li className="flex gap-x-3">*/}
            {/*                        <CheckIcon aria-hidden="true" className="text-indigo-600 h-5 w-5 flex-none"/>*/}
            {/*                        <span>5 Videos/month</span>*/}
            {/*                    </li>*/}
            {/*                    <li className="flex gap-x-3">*/}
            {/*                        <CheckIcon aria-hidden="true" className="text-indigo-600 h-5 w-5 flex-none"/>*/}
            {/*                        <span>Generate video hooks</span>*/}
            {/*                    </li>*/}
            {/*                    <li className="flex gap-x-3">*/}
            {/*                        <CheckIcon aria-hidden="true" className="text-indigo-600 h-5 w-5 flex-none"/>*/}
            {/*                        <span>Export Without Watermark</span>*/}
            {/*                    </li>*/}
            {/*                    <li className="flex gap-x-3">*/}
            {/*                        <CheckIcon aria-hidden="true" className="text-indigo-600 h-5 w-5 flex-none"/>*/}
            {/*                        <span>Basic AI actor (50 images, 10 videos)</span>*/}
            {/*                    </li>*/}
            {/*                </ul>*/}
            {/*            </div>*/}

            {/*            <div className="w-full md:w-auto">*/}
            {/*                <button*/}
            {/*                    onClick={() => redirectToCheckout(planIds.creator[billingCycle])}*/}
            {/*                    className="w-full md:w-auto rounded-md px-5 py-2.5 text-center text-sm font-semibold text-indigo-600 ring-1 ring-inset ring-indigo-200 hover:ring-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"*/}
            {/*                >*/}
            {/*                    Start Trial*/}
            {/*                </button>*/}
            {/*            </div>*/}
            {/*        </div>*/}
            {/*    </div>*/}
            {/*</div>*/}
        </div>
    )
}
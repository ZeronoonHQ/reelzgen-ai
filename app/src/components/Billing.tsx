'use client';

import '../../styles/Billing.css';
import Header from './Header';
import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import Card from '@mui/joy/Card';
import CardContent from '@mui/joy/CardContent';
import Typography from '@mui/joy/Typography';
import LinearProgress from '@mui/joy/LinearProgress';
import { useState, useEffect } from 'react';
import { Dialog } from '@headlessui/react';
import { loadStripe } from '@stripe/stripe-js';
import Check from '@mui/icons-material/Check';
import Chip from '@mui/joy/Chip';
import Divider from '@mui/joy/Divider';
import List from '@mui/joy/List';
import ListItem from '@mui/joy/ListItem';
import ListItemDecorator from '@mui/joy/ListItemDecorator';
import supabase from '../../utils/supabase.ts';
import { useNavigate } from 'react-router-dom';
import { Alert, CssVarsProvider } from '@mui/joy';
import CssBaseline from "@mui/joy/CssBaseline";
import Sidebar from "./Sidebar.tsx";
import { Modal } from "@mui/joy";
import Grid from '@mui/joy/Grid';
import Sheet from '@mui/joy/Sheet';
import Stack from '@mui/joy/Stack';
import CircularProgress from '@mui/joy/CircularProgress';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import { formatDistance, format } from 'date-fns';
import { API_URL } from '@/config';

const stripePublicKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = loadStripe(stripePublicKey);

const createCheckoutSession = async (plan: string, userId: string, isTrial: boolean) => {
    const stripe = await stripePromise;
    if (!stripe) {
        alert('Stripe could not be initialized. Please try again later.');
        return;
    }

    const response = await fetch(`${API_URL}/create-checkout-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, userId, isTrial }),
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

type PlanDetails = {
    name: string;
    monthlyId: string;
    yearlyId: string;
    monthlyPrice: number;
    monthlyPriceOriginal: number | null;
    yearlyPrice: number;
    yearlyPriceOriginal: number | null;
    monthlyCredits: number;
    features: string[];
    highlight?: boolean;
    color: string;
}

export default function Billing() {
    const [trialDaysLeft, setTrialDaysLeft] = useState<number | null>(null);
    const [expirationDate, setExpirationDate] = useState<Date | null>(null);
    const [isModalOpen, setModalOpen] = useState(false);
    const [selectedPlan, setSelectedPlan] = useState<{ id: string; type: 'monthly' | 'yearly'; tier: string } | null>(null);
    const [email, setEmail] = useState('');
    const [userId, setUserId] = useState('');
    const [videosUsage, setVideosUsage] = useState(0);
    const [deletedVideosUsage, setDeletedVideosUsage] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [entitlementStatus, setEntitlementStatus] = useState<string | null>(null);
    const [currentPlanTier, setCurrentPlanTier] = useState<string | null>(null);
    const [isTrial, setIsTrial] = useState<boolean | null>(null);
    const [trialUsed, setTrialUsed] = useState<boolean | null>(null);
    const navigate = useNavigate();
    const [openModal, setOpenModal] = useState(false);
    const [credits, setCredits] = useState<number>(0);
    const [maxCredits, setMaxCredits] = useState<number>(0);
    const [creditsUsed, setCreditsUsed] = useState<number>(0);

    // Define plan details with distinctive colors and credit information
    const plans: PlanDetails[] = [
        {
            name: "Starter",
            monthlyId: "starterMonthly",
            yearlyId: "starterYearly",
            monthlyPrice: 49.99,
            monthlyPriceOriginal: 94.99,
            yearlyPrice: 399.99,
            yearlyPriceOriginal: 599.88,
            monthlyCredits: 100,
            features: [
                "10 Videos/Month",
                "Generate unlimited video hooks",
                "Export Without Watermark",
                "AI Script Generation",
                "Create your own AI actor (50 images and 10 videos)"
            ],
            color: "#4B9CD3"
        },
        {
            name: "Pro",
            monthlyId: "growthMonthly",
            yearlyId: "growthYearly",
            monthlyPrice: 99.99,
            monthlyPriceOriginal: 199.99,
            yearlyPrice: 792.99,
            yearlyPriceOriginal: 1299.88,
            monthlyCredits: 250,
            features: [
                "30 Videos/Month",
                "Generate unlimited video hooks",
                "Export Without Watermark",
                "AI Script Generation",
                "Create your own AI actor (150 images and 30 videos)",
                "Basic Growth Consulting"
            ],
            color: "#333333"
        },
        {
            name: "Enterprise",
            monthlyId: "proMonthly",
            yearlyId: "proYearly",
            monthlyPrice: 199.99,
            monthlyPriceOriginal: 359.99,
            yearlyPrice: 1592.99,
            yearlyPriceOriginal: 2599.88,
            monthlyCredits: 800,
            features: [
                "100 Videos/Month",
                "Generate unlimited video hooks",
                "Export Without Watermark",
                "Advanced AI Script Generation",
                "Create your own AI actor (500 images and 100 videos)",
                "Priority Growth Consulting"
            ],
            highlight: true,
            color: "#6B66FF"
        },
        {
            name: "Spark",
            monthlyId: "sparkMonthly",
            yearlyId: "sparkYearly",
            monthlyPrice: 499.99,
            monthlyPriceOriginal: 799.99,
            yearlyPrice: 3999.99,
            yearlyPriceOriginal: 5999.88,
            monthlyCredits: 2000,
            features: [
                "Unlimited Videos/Month",
                "Generate unlimited video hooks",
                "Export Without Watermark",
                "Premium AI Script Generation",
                "Create unlimited AI actors",
                "VIP Growth Consulting (Weekly Calls)"
            ],
            color: "#FF6B4A"
        }
    ];

    useEffect(() => {
        const fetchUserData = async () => {
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                setIsLoading(false);
                return;
            }

            setEmail(user.email || '');
            setUserId(user.id);
            // Fetch subscription data with credits
            const { data: subscriptionData, error: subscriptionError } = await supabase
                .from('subscriptions')
                .select('entitlement_status, is_trial, trial_used, expiration_date, plan, credits')
                .eq('user_id', user.id)
                .single();

            if (subscriptionError) {
                console.error('Error fetching subscription data:', subscriptionError.message);
                setIsLoading(false);
                return;
            }

            setEntitlementStatus(subscriptionData.entitlement_status);
            setIsTrial(subscriptionData.is_trial);
            setTrialUsed(subscriptionData.trial_used);
            setCurrentPlanTier(subscriptionData.plan);
            setCredits(subscriptionData.credits || 0);

            // Set max credits based on the plan
            if (subscriptionData.entitlement_status === 'active') {
                switch (subscriptionData.plan) {
                    case 'starter':
                        setMaxCredits(100);
                        break;
                    case 'pro':
                        setMaxCredits(250);
                        break;
                    case 'enterprise':
                        setMaxCredits(800);
                        break;
                    case 'spark':
                        setMaxCredits(2000);
                        break;
                    default:
                        setMaxCredits(0); // Free plan
                }
            }

            // Fetch usage data for videos
            const { count: videosCount, error: videosError } = await supabase
                .from('videos')
                .select('id', { count: 'exact', head: true })
                .eq('user_id', user.id);

            if (videosError) {
                console.error('Error fetching videos usage data:', videosError.message);
            } else {
                setVideosUsage(videosCount || 0);
            }

            // Fetch usage data for deleted videos
            const { count: deletedVideosCount, error: deletedVideosError } = await supabase
                .from('videos')
                .select('id', { count: 'exact', head: true })
                .eq('user_id', user.id)
                .not('deleted_at', 'is', null);

            if (deletedVideosError) {
                console.error('Error fetching deleted videos usage data:', deletedVideosError.message);
            } else {
                setDeletedVideosUsage(deletedVideosCount || 0);
            }

            // Fetch credits used
            // This is a placeholder - you'll need to implement a way to track credit usage
            // For example, you might have a 'credit_transactions' table
            // For now, we'll set a sample value
            setCreditsUsed(Math.floor(Math.random() * (subscriptionData.credits || 100)));

            if (subscriptionData.expiration_date) {
                const expDate = new Date(subscriptionData.expiration_date);
                setExpirationDate(expDate);

                const today = new Date();
                const timeDiff = expDate.getTime() - today.getTime();
                const daysLeft = Math.ceil(timeDiff / (1000 * 3600 * 24));
                setTrialDaysLeft(daysLeft > 0 ? daysLeft : 0);
            }

            setIsLoading(false);
        };

        fetchUserData();
    }, []);

    const creditsUsagePercentage = maxCredits === 0 ? 0 : Math.min((creditsUsed / maxCredits) * 100, 100);
    const creditsRemainingPercentage = maxCredits === 0 ? 0 : Math.min((credits / maxCredits) * 100, 100);

    const handlePlanSelection = (planId: string, type: 'monthly' | 'yearly', tier: string) => {
        setSelectedPlan({ id: planId, type, tier });
        setModalOpen(true);
    };

    const handlePurchaseConfirm = () => {
        if (selectedPlan) {
            createCheckoutSession(selectedPlan.id, userId, true);
        }
        setModalOpen(false);
    };

    const handleOpenModal = () => {
        setOpenModal(true);
    };

    const handleCloseModal = () => {
        setOpenModal(false);
    };

    const handleConfirmCancel = () => {
        // Redirect to the mailto link
        window.location.href = "mailto:team@reelzgen.com";
    };

    const getCurrentPlanInfo = () => {
        if (!currentPlanTier) return null;
        return plans.find(plan => plan.name.toLowerCase() === currentPlanTier.toLowerCase());
    };

    const currentPlan = getCurrentPlanInfo();
    const currentPlanColor = currentPlan?.color || "#333333";

    // Filter the main plans (Pro, Enterprise, Spark) for the top section
    const mainPlans = plans.filter(plan => plan.name !== "Starter");
    const starterPlan = plans.find(plan => plan.name === "Starter");

    return (
        <CssVarsProvider disableTransitionOnChange>
            <CssBaseline />
            <Box sx={{ display: "flex", minHeight: "100dvh", backgroundColor: "#F5FAFF" }}>
                <Box
                    sx={{
                        display: { xs: 'none', sm: 'block' },
                        width: 'auto',
                    }}
                >
                    <Box
                        sx={{
                            display: {xs: 'none', sm: 'block'}, // Hide on extra small screens
                            width: 'auto', // Keep width dynamic for larger screens
                        }}
                    >
                        <div className="hidden sm:block">
                            <Sidebar/>
                        </div>
                    </Box>
                </Box>

                <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <div className="min-h-full">

                        <div className="hidden sm:block">
                            <Header/>
                        </div>

                        <header className="bg-white shadow">
                            <div className="max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                                <h1 className="text-3xl font-bold tracking-tight text-gray-900">Billing & Credits</h1>
                            </div>
                        </header>

                        <main>
                            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                                {isLoading ? (
                                    <Box sx={{display: 'flex', justifyContent: 'center', my: 8}}>
                                        <CircularProgress size="lg"/>
                                    </Box>
                                ) : (
                                    <>
                                        {/* Notifications */}
                                        {entitlementStatus !== 'active' && trialUsed === true && (
                                            <Alert
                                                color="warning"
                                                variant="soft"
                                                sx={{mb: 3, borderRadius: 'xl', boxShadow: 'sm'}}
                                                startDecorator={<InfoOutlinedIcon/>}
                                            >
                                                <Box sx={{flex: 1}}>
                                                    <Typography level="title-md">Your trial has expired</Typography>
                                                    <Typography level="body-sm">Upgrade to a paid plan to continue
                                                        enjoying our services!</Typography>
                                                </Box>
                                                <Button
                                                    variant="solid"
                                                    color="warning"
                                                    onClick={() => window.scrollTo({
                                                        top: document.getElementById('plans-section')?.offsetTop || 0,
                                                        behavior: 'smooth'
                                                    })}
                                                    sx={{borderRadius: 'xl'}}
                                                >
                                                    View Plans
                                                </Button>
                                            </Alert>
                                        )}

                                        {credits < 20 && entitlementStatus === 'active' && (
                                            <Alert
                                                color="warning"
                                                variant="soft"
                                                sx={{mb: 3, borderRadius: 'xl', boxShadow: 'sm'}}
                                                startDecorator={<InfoOutlinedIcon/>}
                                            >
                                                <Box sx={{flex: 1}}>
                                                    <Typography level="title-md">Running low on credits</Typography>
                                                    <Typography level="body-sm">You have {credits} credits remaining.
                                                        Consider purchasing more to continue using our
                                                        services.</Typography>
                                                </Box>
                                                <Button
                                                    variant="solid"
                                                    color="warning"
                                                    onClick={() => navigate('/billing')}
                                                    sx={{borderRadius: 'xl'}}
                                                >
                                                    Buy More Credits
                                                </Button>
                                            </Alert>
                                        )}

                                        {/* Current Plan Overview Card */}
                                        <Card
                                            variant="outlined"
                                            sx={{
                                                mb: 4,
                                                borderRadius: 'xl',
                                                boxShadow: 'sm',
                                                overflow: 'hidden',
                                                transition: 'transform 0.2s, box-shadow 0.2s',
                                                ':hover': {
                                                    boxShadow: 'md',
                                                    transform: 'translateY(-2px)'
                                                }
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    p: 2,
                                                    bgcolor: currentPlanColor,
                                                    color: 'white',
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center'
                                                }}
                                            >
                                                <Typography level="title-lg">
                                                    {currentPlanTier ? `${currentPlanTier.charAt(0).toUpperCase() + currentPlanTier.slice(1)} Plan` : 'Free Plan'}
                                                </Typography>

                                                {isTrial && trialDaysLeft !== null && (
                                                    <Chip
                                                        size="md"
                                                        variant="soft"
                                                        color="primary"
                                                        startDecorator={<AccessTimeIcon/>}
                                                        sx={{bgcolor: 'rgba(255, 255, 255, 0.2)', color: 'white'}}
                                                    >
                                                        Trial - {trialDaysLeft} days left
                                                    </Chip>
                                                )}
                                            </Box>

                                            <CardContent sx={{p: 3}}>
                                                <Grid container spacing={3}>
                                                    <Grid xs={12} md={6}>
                                                        <Box sx={{mb: 3}}>
                                                            <Typography level="title-sm"
                                                                        sx={{color: 'text.secondary', mb: 1}}>
                                                                Account Email
                                                            </Typography>
                                                            <Typography level="body-lg" sx={{fontWeight: 'md'}}>
                                                                {email}
                                                            </Typography>
                                                        </Box>

                                                        {expirationDate && (
                                                            <Box sx={{mb: 3}}>
                                                                <Typography level="title-sm"
                                                                            sx={{color: 'text.secondary', mb: 1}}>
                                                                    {isTrial ? 'Trial Ends' : 'Subscription Renews'}
                                                                </Typography>
                                                                <Typography level="body-lg" sx={{fontWeight: 'md'}}>
                                                                    {format(expirationDate, 'MMMM d, yyyy')}
                                                                    <Typography level="body-sm" sx={{
                                                                        color: 'text.tertiary',
                                                                        display: 'inline',
                                                                        ml: 1
                                                                    }}>
                                                                        ({formatDistance(expirationDate, new Date(), {addSuffix: true})})
                                                                    </Typography>
                                                                </Typography>
                                                            </Box>
                                                        )}

                                                        <Stack direction="row" spacing={2} sx={{mt: 4}}>
                                                            {entitlementStatus !== 'active' ? (
                                                                <Button
                                                                    variant="solid"
                                                                    color="primary"
                                                                    sx={{
                                                                        borderRadius: 'xl',
                                                                        bgcolor: currentPlanColor,
                                                                        ':hover': {
                                                                            bgcolor: currentPlanColor,
                                                                            filter: 'brightness(90%)'
                                                                        }
                                                                    }}
                                                                    onClick={() => window.scrollTo({
                                                                        top: document.getElementById('plans-section')?.offsetTop || 0,
                                                                        behavior: 'smooth'
                                                                    })}
                                                                >
                                                                    Upgrade Plan
                                                                </Button>
                                                            ) : (
                                                                <>
                                                                    <Button
                                                                        variant="solid"
                                                                        color="primary"
                                                                        startDecorator={<AddCircleOutlineIcon/>}
                                                                        sx={{
                                                                            borderRadius: 'xl',
                                                                            bgcolor: currentPlanColor,
                                                                            ':hover': {
                                                                                bgcolor: currentPlanColor,
                                                                                filter: 'brightness(90%)'
                                                                            }
                                                                        }}
                                                                        onClick={() => navigate('/buy-credits')}
                                                                    >
                                                                        Buy More Credits
                                                                    </Button>
                                                                    <Button
                                                                        variant="outlined"
                                                                        color="neutral"
                                                                        sx={{borderRadius: 'xl'}}
                                                                        onClick={handleOpenModal}
                                                                    >
                                                                        Cancel Plan
                                                                    </Button>
                                                                </>
                                                            )}
                                                        </Stack>
                                                    </Grid>

                                                    <Grid xs={12} md={6}>
                                                        <Typography level="title-md" sx={{mb: 2}}>
                                                            Credits Overview
                                                        </Typography>

                                                        {/* Credits Status */}
                                                        <Stack
                                                            direction="row"
                                                            spacing={3}
                                                            sx={{
                                                                p: 3,
                                                                borderRadius: 'xl',
                                                                bgcolor: 'background.level1',
                                                                alignItems: 'center',
                                                                mb: 2
                                                            }}
                                                        >
                                                            <CircularProgress
                                                                determinate
                                                                value={creditsRemainingPercentage}
                                                                size="lg"
                                                                thickness={6}
                                                                sx={{
                                                                    '--CircularProgress-trackColor': 'rgba(0,0,0,0.1)',
                                                                    '--CircularProgress-progressColor': currentPlanColor
                                                                }}
                                                            >
                                                                <Typography level="title-lg" fontWeight="xl">
                                                                    {creditsRemainingPercentage.toFixed(0)}%
                                                                </Typography>
                                                            </CircularProgress>

                                                            <Box sx={{flex: 1}}>
                                                                <Typography level="title-sm">Available
                                                                    Credits</Typography>
                                                                <Typography level="h3" sx={{mb: 1}}>
                                                                    {credits} <Typography component="span"
                                                                                          level="body-sm"
                                                                                          sx={{color: 'text.tertiary'}}>
                                                                    / {maxCredits}
                                                                </Typography>
                                                                </Typography>

                                                                <Typography level="body-xs"
                                                                            sx={{color: 'text.tertiary'}}>
                                                                    {maxCredits > 0 && (
                                                                        <>
                                                                            Credits refresh
                                                                            on {expirationDate ? format(expirationDate, 'MMMM d, yyyy') : 'next billing cycle'}
                                                                            {creditsRemainingPercentage < 20 && ' — Consider purchasing more credits'}
                                                                        </>
                                                                    )}
                                                                </Typography>
                                                            </Box>
                                                        </Stack>

                                                        {/* Videos Usage */}
                                                        <Stack
                                                            direction="row"
                                                            sx={{
                                                                p: 2,
                                                                borderRadius: 'xl',
                                                                bgcolor: 'background.level1',
                                                                alignItems: 'center',
                                                                mb: 2
                                                            }}
                                                        >
                                                            <Box sx={{flex: 1}}>
                                                                <Typography level="body-sm">Videos
                                                                    Created: {videosUsage}</Typography>
                                                                <Typography level="body-xs"
                                                                            sx={{color: 'text.tertiary'}}>
                                                                    Deleted Videos: {deletedVideosUsage}
                                                                </Typography>
                                                            </Box>
                                                            <Button
                                                                variant="plain"
                                                                color="neutral"
                                                                size="sm"
                                                                onClick={() => navigate('/videos')}
                                                            >
                                                                Manage
                                                            </Button>
                                                        </Stack>

                                                        {/* Credit Usage History */}
                                                        <Button
                                                            variant="outlined"
                                                            color="neutral"
                                                            size="sm"
                                                            fullWidth
                                                            onClick={() => navigate('/library')}
                                                            sx={{borderRadius: 'xl'}}
                                                        >
                                                            View Credit Usage History
                                                        </Button>
                                                    </Grid>
                                                </Grid>
                                            </CardContent>
                                        </Card>

                                        {/* Pricing Tabs */}
                                        <Box sx={{mb: 4}} id="plans-section">
                                            <Typography level="h2" sx={{mb: 1}}>Available Plans</Typography>
                                            <Typography level="body-md" sx={{color: 'text.secondary', mb: 3}}>
                                                Choose the perfect plan for your needs
                                            </Typography>

                                            {/* Main Plans (Pro, Enterprise, Spark) */}
                                            <Grid container spacing={3}>
                                                {mainPlans.map((plan, index) => (
                                                    <Grid key={index} xs={12} md={4}>
                                                        <Card
                                                            variant={plan.highlight ? "solid" : "outlined"}
                                                            sx={{
                                                                height: '100%',
                                                                borderRadius: 'xl',
                                                                boxShadow: 'sm',
                                                                transition: 'transform 0.2s, box-shadow 0.2s',
                                                                ':hover': {
                                                                    boxShadow: 'md',
                                                                    transform: 'translateY(-3px)'
                                                                },
                                                                borderColor: currentPlanTier?.toLowerCase() === plan.name.toLowerCase()
                                                                    ? plan.color
                                                                    : undefined,
                                                                borderWidth: currentPlanTier?.toLowerCase() === plan.name.toLowerCase()
                                                                    ? '2px'
                                                                    : undefined,
                                                                bgcolor: plan.highlight ? plan.color : undefined,
                                                                position: 'relative', // For optional badge positioning
                                                                zIndex: plan.name === "Enterprise" ? 2 : 1, // Give Enterprise higher z-index
                                                                transform: plan.name === "Enterprise" ? 'scale(1.05)' : 'none' // Make Enterprise slightly larger
                                                            }}
                                                        >
                                                            {plan.name === "Enterprise" && (
                                                                <Chip
                                                                    size="sm"
                                                                    color="primary"
                                                                    variant="soft"
                                                                    sx={{
                                                                        position: 'absolute',
                                                                        top: -10,
                                                                        left: '50%',
                                                                        transform: 'translateX(-50%)',
                                                                        fontWeight: 'bold',
                                                                        bgcolor: '#A4F4FF',
                                                                        color: '#000'
                                                                    }}
                                                                >
                                                                    MOST POPULAR
                                                                </Chip>
                                                            )}

                                                            {currentPlanTier?.toLowerCase() === plan.name.toLowerCase() && (
                                                                <Chip
                                                                    size="sm"
                                                                    color="success"
                                                                    variant="soft"
                                                                    sx={{
                                                                        position: 'absolute',
                                                                        top: 12,
                                                                        right: 12,
                                                                        fontWeight: 'bold'
                                                                    }}
                                                                >
                                                                    CURRENT PLAN
                                                                </Chip>
                                                            )}

                                                            <Box sx={{p: 2, pb: 0}}>
                                                                <Typography
                                                                    level="title-lg"
                                                                    sx={{
                                                                        color: plan.highlight ? 'white' : plan.color,
                                                                        fontWeight: 'bold'
                                                                    }}
                                                                >
                                                                    {plan.name}
                                                                </Typography>
                                                            </Box>

                                                            <CardContent>
                                                                <Box sx={{mb: 2}}>
                                                                    <Typography
                                                                        level="h2"
                                                                        sx={{
                                                                            display: 'flex',
                                                                            alignItems: 'baseline',
                                                                            color: plan.highlight ? 'white' : undefined
                                                                        }}
                                                                    >
                                                                        ${plan.monthlyPrice}
                                                                        <Typography
                                                                            level="body-sm"
                                                                            sx={{
                                                                                ml: 1,
                                                                                color: plan.highlight ? 'white' : 'text.tertiary'
                                                                            }}
                                                                        >
                                                                            per month
                                                                        </Typography>
                                                                    {/*</Typography>*/}
</Typography>

<Typography
    level="body-sm"
    sx={{
        color: plan.highlight ? 'rgba(255,255,255,0.7)' : 'text.tertiary',
        mt: 0.5
    }}
>
    ${plan.yearlyPrice} billed annually
    <Typography
        component="span"
        sx={{
            ml: 1,
            fontWeight: 'bold',
            color: plan.highlight ? 'white' : 'success.500'
        }}
    >
        (Save 4 Months)
    </Typography>
</Typography>
</Box>

<Divider sx={{my: 2}}/>

<List size="sm" sx={{mx: 0, mt: 2}}>
    {plan.features.map((feature, idx) => (
        <ListItem key={idx} sx={{py: 0.5}}>
            <ListItemDecorator>
                <Check
                    sx={{color: plan.highlight ? 'white' : plan.color}}/>
            </ListItemDecorator>
            <Typography
                level="body-md"
                sx={{color: plan.highlight ? 'white' : undefined}}
            >
                {feature}
            </Typography>
        </ListItem>
    ))}
</List>

<Box sx={{mt: 4}}>
    <Button
        fullWidth
        variant={plan.highlight ? "soft" : "solid"}
        color={plan.highlight ? "neutral" : "primary"}
        disabled={currentPlanTier?.toLowerCase() === plan.name.toLowerCase()}
        onClick={() => handlePlanSelection(plan.yearlyId, 'yearly', plan.name.toLowerCase())}
        sx={{
            borderRadius: 'xl',
            mb: 1,
            bgcolor: !plan.highlight ? plan.color : undefined,
            color: plan.highlight ? 'black' : 'white',
            ':hover': !plan.highlight ? {
                bgcolor: plan.color,
                filter: 'brightness(90%)'
            } : undefined
        }}
    >
        {currentPlanTier?.toLowerCase() === plan.name.toLowerCase()
            ? "Current Plan"
            : "Choose Yearly (Best Value)"}
    </Button>

    <Button
        fullWidth
        variant="outlined"
        disabled={currentPlanTier?.toLowerCase() === plan.name.toLowerCase()}
        onClick={() => handlePlanSelection(plan.monthlyId, 'monthly', plan.name.toLowerCase())}
        sx={{
            borderRadius: 'xl',
            color: plan.highlight ? 'white' : undefined,
            borderColor: plan.highlight ? 'white' : undefined
        }}
    >
        Choose Monthly
    </Button>
</Box>
</CardContent>
</Card>
</Grid>
))}
</Grid>

{/*/!* Starter Plan (Trial) as a horizontal card below *!/*/}
{/*{starterPlan && (*/}
{/*    <Box sx={{ mt: 5 }}>*/}
{/*        <Typography level="body-md" sx={{color: 'text.secondary', mb: 2}}>*/}
{/*            Looking to try our platform first?*/}
{/*        </Typography>*/}

{/*        <Card*/}
{/*            variant="outlined"*/}
{/*            sx={{*/}
{/*                borderRadius: 'xl',*/}
{/*                boxShadow: 'sm',*/}
{/*                transition: 'transform 0.2s, box-shadow 0.2s',*/}
{/*                ':hover': {*/}
{/*                    boxShadow: 'md',*/}
{/*                    transform: 'translateY(-2px)'*/}
{/*                },*/}
{/*                borderColor: currentPlanTier?.toLowerCase() === 'starter' ? starterPlan.color : undefined,*/}
{/*                borderWidth: currentPlanTier?.toLowerCase() === 'starter' ? '2px' : undefined,*/}
{/*            }}*/}
{/*        >*/}
{/*            <CardContent>*/}
{/*                <Grid container spacing={2} alignItems="center">*/}
{/*                    <Grid xs={12} sm={4} md={3}>*/}
{/*                        <Box>*/}
{/*                            <Typography level="title-md" sx={{ color: starterPlan.color, fontWeight: 'bold' }}>*/}
{/*                                {starterPlan.name} Plan (Trial)*/}
{/*                            </Typography>*/}
{/*                            <Typography level="h4" sx={{ mt: 1, display: 'flex', alignItems: 'baseline' }}>*/}
{/*                                ${starterPlan.monthlyPrice}*/}
{/*                                <Typography level="body-sm" sx={{ ml: 1, color: 'text.tertiary' }}>*/}
{/*                                    per month*/}
{/*                                </Typography>*/}
{/*                            </Typography>*/}
{/*                            <Typography level="body-sm" sx={{ color: 'text.tertiary', mt: 0.5 }}>*/}
{/*                                ${starterPlan.yearlyPrice} billed annually*/}
{/*                            </Typography>*/}
{/*                        </Box>*/}
{/*                    </Grid>*/}

{/*                    <Grid xs={12} sm={5} md={6}>*/}
{/*                        <Grid container spacing={1}>*/}
{/*                            {starterPlan.features.slice(0, 4).map((feature, idx) => (*/}
{/*                                <Grid key={idx} xs={12} sm={6}>*/}
{/*                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>*/}
{/*                                        <Check sx={{ color: starterPlan.color, fontSize: 'small' }} />*/}
{/*                                        <Typography level="body-sm">{feature}</Typography>*/}
{/*                                    </Box>*/}
{/*                                </Grid>*/}
{/*                            ))}*/}
{/*                        </Grid>*/}
{/*                    </Grid>*/}

{/*                    <Grid xs={12} sm={3} md={3} sx={{ display: 'flex', justifyContent: { xs: 'center', sm: 'flex-end' } }}>*/}
{/*                        <Box>*/}
{/*                            {currentPlanTier?.toLowerCase() === 'starter' ? (*/}
{/*                                <Chip*/}
{/*                                    size="sm"*/}
{/*                                    color="success"*/}
{/*                                    variant="soft"*/}
{/*                                    sx={{ mb: 2, fontWeight: 'bold' }}*/}
{/*                                >*/}
{/*                                    CURRENT PLAN*/}
{/*                                </Chip>*/}
{/*                            ) : (*/}
{/*                                <Button*/}
{/*                                    variant="solid"*/}
{/*                                    color="primary"*/}
{/*                                    sx={{*/}
{/*                                        borderRadius: 'xl',*/}
{/*                                        bgcolor: starterPlan.color,*/}
{/*                                        ':hover': {*/}
{/*                                            bgcolor: starterPlan.color,*/}
{/*                                            filter: 'brightness(90%)'*/}
{/*                                        }*/}
{/*                                    }}*/}
{/*                                    onClick={() => handlePlanSelection(starterPlan.monthlyId, 'monthly', 'starter')}*/}
{/*                                >*/}
{/*                                    Start Trial*/}
{/*                                </Button>*/}
{/*                            )}*/}
{/*                        </Box>*/}
{/*                    </Grid>*/}
{/*                </Grid>*/}
{/*            </CardContent>*/}
{/*        </Card>*/}
{/*    </Box>*/}
{/*)}*/}
</Box>

{/* Modal for Plan Selection Confirmation */}
{isModalOpen && (
    <Dialog
        open={isModalOpen}
        onClose={() => setModalOpen(false)}
        className="relative z-10"
    >
        <div className="fixed inset-0 bg-gray-500/75 transition-opacity"/>
        <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
            <div
                className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
                <div
                    className="relative transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg">
                    <div className="bg-white px-4 pb-4 pt-5 sm:p-6 sm:pb-4">
                        <h3 className="text-base font-semibold text-gray-900">
                            Confirm Your Selection
                        </h3>
                        <div className="mt-2">
                            <p>You've selected the {selectedPlan?.tier} plan
                                ({selectedPlan?.type}).</p>
                            {selectedPlan?.type === 'yearly' && (
                                <p className="text-green-600 font-medium mt-1">
                                    Great choice! You're saving significantly with the
                                    annual plan.
                                </p>
                            )}
                        </div>
                        <div className="mt-4">
                            <Button
                                variant="solid"
                                color="primary"
                                fullWidth
                                sx={{backgroundColor: '#333333', mb: 2}}
                                onClick={handlePurchaseConfirm}
                            >
                                Proceed to Payment
                            </Button>
                            <Button
                                variant="outlined"
                                fullWidth
                                onClick={() => setModalOpen(false)}
                            >
                                Cancel
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </Dialog>
)}

{/* Cancellation Modal */}
<Modal
    open={openModal}
    onClose={handleCloseModal}
    sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        p: 2
    }}
>
    <Sheet
        variant="outlined"
        sx={{
            maxWidth: 500,
            borderRadius: 'xl',
            p: 3,
            boxShadow: 'lg'
        }}
    >
        <Typography level="title-lg" sx={{ mb: 2 }}>
            Cancel Your Subscription
        </Typography>
        <Typography level="body-md" sx={{ mb: 3 }}>
            We're sorry to see you go. To cancel your subscription, please email our support team directly.
            This helps us understand your needs better and potentially offer solutions better suited to your requirements.
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
            <Button
                variant="outlined"
                color="neutral"
                onClick={handleCloseModal}
            >
                Keep My Subscription
            </Button>
            <Button
                variant="solid"
                color="danger"
                onClick={handleConfirmCancel}
            >
                Email Support
            </Button>
        </Box>
    </Sheet>
</Modal>
</>
)}
</div>
</main>
</div>
</Box>
</Box>
</CssVarsProvider>
);
}
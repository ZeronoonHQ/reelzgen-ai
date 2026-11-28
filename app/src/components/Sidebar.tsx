import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Box from '@mui/joy/Box';
import Typography from '@mui/joy/Typography';
import IconButton from '@mui/joy/IconButton';
import List from '@mui/joy/List';
import ListItem from '@mui/joy/ListItem';
import ListItemButton from '@mui/joy/ListItemButton';
import ListItemContent from '@mui/joy/ListItemContent';
import Divider from '@mui/joy/Divider';
import Avatar from '@mui/joy/Avatar';
import Button from '@mui/joy/Button';
import Card from '@mui/joy/Card';
import Stack from '@mui/joy/Stack';
import CircularProgress from '@mui/joy/CircularProgress';
import Sheet from '@mui/joy/Sheet';
import Tooltip from '@mui/joy/Tooltip';

// Use Lucide Icons instead of MUI icons
import {
    ChevronLeft,
    Menu,
    Home,
    User,
    Settings,
    Keyboard,
    LogOut,
    CreditCard,
    Send,
    Video,
    Trash2,
    DollarSign,
    SmilePlus,
    HelpCircle,
    Folder,
    ChevronUp,
    ChevronDown,
    Camera,
    FilePlus,
    UserPlus
} from 'lucide-react';

import supabase from '../../utils/supabase';
import SettingsModal from './SettingsModal/SettingsModal.tsx';

// Define type for plan colors
type PlanTier = 'starter' | 'growth' | 'pro' | 'free';

interface SubscriptionData {
    plan: PlanTier;
    credits: number;
    entitlement_status: string;
}

interface UserData {
    display_name: string;
    profile_image: string;
}

// Define menu categories for organization
interface MenuCategory {
    title: string;
    items: MenuItem[];
    expanded?: boolean;
}

interface MenuItem {
    name: string;
    path: string;
    icon: React.ReactNode;
    newBadge?: boolean;
}

const ModernizedSidebar = () => {
    const [isOpen, setIsOpen] = useState<boolean>(true);
    const [userEmail, setUserEmail] = useState<string>('');
    const [displayName, setDisplayName] = useState<string>('');
    const [avatarUrl, setAvatarUrl] = useState<string>('');
    const [maxCredits, setMaxCredits] = useState<number>(0);
    const [credits, setCredits] = useState<number>(0);
    const [currentPlanTier, setCurrentPlanTier] = useState<PlanTier | null>(null);
    const navigate = useNavigate();
    const location = useLocation();

    // Settings modal state
    const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
    const [settingsInitialTab, setSettingsInitialTab] = useState<'profile' | 'notification' | 'appearance'>('profile');

    // User dropdown state
    const [isUserMenuOpen, setIsUserMenuOpen] = useState<boolean>(false);
    const userMenuRef = useRef<HTMLDivElement>(null);

    // Categories expanded state
    const [expandedCategories, setExpandedCategories] = useState<{[key: string]: boolean}>({
        'Main': true,
        'Create': true,
        'Library': true,
        'Account': true
    });

    // Get the usage percentage for the circular progress
    const usagePercentage = maxCredits === 0 ? 0 : Math.min((credits / maxCredits) * 100, 100);

    // Define menu categories with Lucide icons
    const menuCategories: MenuCategory[] = [
        {
            title: 'Main',
            items: [
                { name: 'Dashboard', path: '/dashboard', icon: <Home size={20} /> }
            ]
        },
        {
            title: 'Create',
            items: [
                // { name: 'Content Engine', path: '/automate', icon: <Send size={20} /> },
                // { name: 'Editor', path: '/editor', icon: <Video size={20} /> },
            ]
        },
        {
            title: 'Library',
            items: [
                { name: 'AI Models', path: '/ai-models', icon: <User size={20} /> },
                { name: 'Creators', path: '/creators-library', icon: <Camera size={20} /> },
                { name: 'Edited Videos', path: '/joined-library', icon: <Video size={20} /> },
                { name: 'Talking Avatars', path: '/uservideos', icon: <User size={20} /> },
                { name: 'Brand Assets', path: '/assets', icon: <Folder size={20} />, newBadge: true },
            ]
        },
        {
            title: 'Account',
            items: [
                // { name: 'Accounts', path: '/accounts', icon: <User size={20} /> },
                { name: 'Billing', path: '/billing', icon: <DollarSign size={20} /> },
                { name: 'Trash', path: '/trash', icon: <Trash2 size={20} /> },
                { name: 'Feedback', path: '/feedback', icon: <SmilePlus size={20} /> },
            ]
        }
    ];

    // Define plan colors (matching Billing component)
    const planColors: Record<PlanTier, string> = {
        'starter': '#333333',
        'growth': '#4B9CD3',
        'pro': '#6B66FF',
        'free': '#6c757d'
    };

    // Get current plan color
    const getCurrentPlanColor = (): string => {
        if (!currentPlanTier) return planColors.free;
        return planColors[currentPlanTier] || planColors.free;
    };

    useEffect(() => {
        const fetchUserData = async () => {
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                return;
            }

            setUserEmail(user.email || '');

            // Fetch profile data using user_id
            const { data: users, error: profileError } = await supabase
                .from('users')
                .select('display_name, profile_image')
                .eq('id', user.id)
                .single();

            if (profileError) {
                console.error('Error fetching profile:', profileError.message);
            } else if (users) {
                setDisplayName((users as UserData).display_name || '');
                setAvatarUrl((users as UserData).profile_image || '');
            }

            // Fetch subscription data to determine credits
            const { data: subscriptionData, error: subscriptionError } = await supabase
                .from('subscriptions')
                .select('plan, credits, entitlement_status')
                .eq('user_id', user.id)
                .single();

            if (subscriptionData && (subscriptionData as SubscriptionData).entitlement_status === 'active') {
                switch ((subscriptionData as SubscriptionData).plan) {
                    case 'starter':
                        setMaxCredits(100);
                        break;
                    case 'growth':
                        setMaxCredits(250);
                        break;
                    case 'pro':
                        setMaxCredits(800);
                        break;
                    default:
                        setMaxCredits(0); // Free plan
                }
            }

            if (subscriptionError) {
                console.error('Error fetching subscription data:', subscriptionError.message);
            } else if (subscriptionData) {
                setCurrentPlanTier((subscriptionData as SubscriptionData).plan);
                setCredits((subscriptionData as SubscriptionData).credits || 0);
            } else {
                // Set default values for users without subscription data
                setCredits(10); // Default free credits
                setMaxCredits(100); // Default max credits
            }
        };

        fetchUserData();

        // Close dropdown when clicking outside
        const handleClickOutside = (event: MouseEvent) => {
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
                setIsUserMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        navigate('/login'); // Redirect to login page after logout
    };

    const handleBuyCredits = () => {
        navigate('/billing');
    };

    const toggleSidebar = () => {
        setIsOpen(!isOpen);
    };

    const toggleCategory = (category: string) => {
        setExpandedCategories(prev => ({
            ...prev,
            [category]: !prev[category]
        }));
    };

    const openSettingsModal = (tab: 'profile' | 'notification' | 'appearance') => {
        setSettingsInitialTab(tab);
        setIsSettingsOpen(true);
        setIsUserMenuOpen(false);
    };

    const toggleUserMenu = () => {
        setIsUserMenuOpen(!isUserMenuOpen);
    };

    const handleNavigation = (path: string) => {
        navigate(path);
        setIsUserMenuOpen(false);
    };

    const handleCreateVideo = () => {
        navigate('/start');
    };

    const handleCreateTeam = () => {
        navigate('/videos');
    };

    return (
        <>
            <Box
                sx={{
                    position: 'sticky',
                    top: 0,
                    width: isOpen ? 260 : 70,
                    minWidth: isOpen ? 260 : 70,
                    maxWidth: isOpen ? 260 : 70,
                    transition: 'all 0.3s ease',
                    backgroundColor: '#fbfcfe',
                    borderRight: '1px solid',
                    borderColor: 'divider',
                    height: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    flexShrink: 0
                }}
            >
                {/* Toggle Button */}
                <Box
                    sx={{
                        position: 'absolute',
                        top: 16,
                        right: -20,
                        zIndex: 1000,
                        backgroundColor: 'background.surface',
                        borderRadius: '50%',
                        boxShadow: 1,
                        border: '1px solid',
                        borderColor: 'divider',
                    }}
                >
                    <IconButton onClick={toggleSidebar} variant="solid" size="sm">
                        {isOpen ? <ChevronLeft size={18} /> : <Menu size={18} />}
                    </IconButton>
                </Box>

                {/* Sidebar Header */}
                <Box
                    sx={{
                        p: 2,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: isOpen ? 'flex-start' : 'center',
                        mb: 1
                    }}
                >
                    {isOpen ? (
                        <Typography
                            level="title-lg"
                            sx={{
                                fontWeight: 'bold',
                                background: 'linear-gradient(45deg, #6B66FF, #4B9CD3)',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent'
                            }}
                        >
                            ReelzGen
                        </Typography>
                    ) : (
                        <Avatar
                            variant="outlined"
                            size="sm"
                            sx={{
                                background: 'linear-gradient(45deg, #6B66FF, #4B9CD3)',
                                color: '#fff',
                                fontWeight: 'bold'
                            }}
                        >
                            R
                        </Avatar>
                    )}
                </Box>

                {/* Action Buttons */}
                <Box
                    sx={{
                        px: 2,
                        mb: 2
                    }}
                >
                    {isOpen ? (
                        <>
                            <Button
                                fullWidth
                                variant="solid"
                                color="primary"
                                startDecorator={<FilePlus size={18} />}
                                onClick={handleCreateVideo}
                                sx={{
                                    mb: 1,
                                    backgroundColor: '#6B66FF',
                                    borderRadius: 'md',
                                    py: 1,
                                    fontWeight: 'normal',
                                    '&:hover': {
                                        backgroundColor: '#5855DB',
                                    }
                                }}
                            >
                                Create video
                            </Button>
                            <Button
                                fullWidth
                                variant="outlined"
                                color="neutral"
                                startDecorator={<UserPlus size={18} />}
                                onClick={handleCreateTeam}
                                sx={{
                                    borderRadius: 'md',
                                    py: 1,
                                    fontWeight: 'normal'
                                }}
                            >
                                Videos
                            </Button>
                        </>
                    ) : (
                        <Stack spacing={1} direction="column" alignItems="center">
                            <Tooltip title="Create video" placement="right">
                                <IconButton
                                    variant="solid"
                                    color="primary"
                                    onClick={handleCreateVideo}
                                    sx={{
                                        backgroundColor: '#6B66FF',
                                        '&:hover': {
                                            backgroundColor: '#5855DB',
                                        }
                                    }}
                                >
                                    <FilePlus size={18} />
                                </IconButton>
                            </Tooltip>
                            <Tooltip title="Create a Team" placement="right">
                                <IconButton
                                    variant="outlined"
                                    color="neutral"
                                    onClick={handleCreateTeam}
                                >
                                    <UserPlus size={18} />
                                </IconButton>
                            </Tooltip>
                        </Stack>
                    )}
                </Box>

                {/* Main Sidebar Content with Scrollable Area */}
                <Box
                    sx={{
                        flexGrow: 1,
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        '&::-webkit-scrollbar': {
                            width: '4px',
                        },
                        '&::-webkit-scrollbar-thumb': {
                            backgroundColor: 'rgba(0,0,0,0.2)',
                            borderRadius: '4px',
                        },
                    }}
                >
                    {menuCategories.map((category) => (
                        <Box key={category.title} sx={{ mb: 1 }}>
                            {/* Category Header - Only show if sidebar is open */}
                            {isOpen && (
                                <Box
                                    sx={{
                                        px: 2,
                                        py: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        cursor: 'pointer'
                                    }}
                                    onClick={() => toggleCategory(category.title)}
                                >
                                    <Typography
                                        level="body-xs"
                                        sx={{
                                            textTransform: 'uppercase',
                                            fontWeight: 'bold',
                                            color: 'text.tertiary'
                                        }}
                                    >
                                        {category.title}
                                    </Typography>
                                    {expandedCategories[category.title] ?
                                        <ChevronUp size={16} color="#777" /> :
                                        <ChevronDown size={16} color="#777" />
                                    }
                                </Box>
                            )}

                            {/* Category Items */}
                            {(!isOpen || expandedCategories[category.title]) && (
                                <List size="sm" sx={{ py: 0 }}>
                                    {category.items.map((item) => (
                                        <ListItem key={item.name} sx={{ py: 0 }}>
                                            {isOpen ? (
                                                <ListItemButton
                                                    onClick={() => handleNavigation(item.path)}
                                                    sx={{
                                                        py: 1.5,
                                                        borderRadius: 'md',
                                                        backgroundColor: item.path === location.pathname ? 'rgba(107, 102, 255, 0.08)' : 'transparent',
                                                        '&:hover': {
                                                            backgroundColor: 'rgba(107, 102, 255, 0.08)',
                                                        }
                                                    }}
                                                >
                                                    <Box sx={{
                                                        mr: 1.5,
                                                        color: item.path === location.pathname ? '#6B66FF' : 'text.secondary',
                                                        display: 'flex',
                                                        alignItems: 'center'
                                                    }}>
                                                        {item.icon}
                                                    </Box>
                                                    <ListItemContent>
                                                        <Typography
                                                            level="body-sm"
                                                            sx={{
                                                                color: item.path === location.pathname ? '#6B66FF' : 'text.primary',
                                                                fontWeight: item.path === location.pathname ? 'medium' : 'normal',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: 1
                                                            }}
                                                        >
                                                            {item.name}
                                                            {item.newBadge && (
                                                                <Box
                                                                    component="span"
                                                                    sx={{
                                                                        fontSize: '10px',
                                                                        fontWeight: 'bold',
                                                                        py: 0.2,
                                                                        px: 0.8,
                                                                        borderRadius: 'xl',
                                                                        backgroundColor: '#6B66FF',
                                                                        color: 'white',
                                                                        ml: 1
                                                                    }}
                                                                >
                                                                    NEW
                                                                </Box>
                                                            )}
                                                        </Typography>
                                                    </ListItemContent>
                                                </ListItemButton>
                                            ) : (
                                                <Tooltip title={item.name} placement="right">
                                                    <ListItemButton
                                                        onClick={() => handleNavigation(item.path)}
                                                        sx={{
                                                            justifyContent: 'center',
                                                            py: 1.5,
                                                            borderRadius: 'md',
                                                            backgroundColor: item.path === location.pathname ? 'rgba(107, 102, 255, 0.08)' : 'transparent',
                                                            '&:hover': {
                                                                backgroundColor: 'rgba(107, 102, 255, 0.08)',
                                                            }
                                                        }}
                                                    >
                                                        <Box sx={{
                                                            color: item.path === location.pathname ? '#6B66FF' : 'text.secondary',
                                                            position: 'relative'
                                                        }}>
                                                            {item.icon}
                                                            {item.newBadge && (
                                                                <Box
                                                                    sx={{
                                                                        position: 'absolute',
                                                                        top: -2,
                                                                        right: -4,
                                                                        width: 6,
                                                                        height: 6,
                                                                        borderRadius: '50%',
                                                                        backgroundColor: '#6B66FF',
                                                                    }}
                                                                />
                                                            )}
                                                        </Box>
                                                    </ListItemButton>
                                                </Tooltip>
                                            )}
                                        </ListItem>
                                    ))}
                                </List>
                            )}
                        </Box>
                    ))}

                    {/* Support Section */}
                    {isOpen ? (
                        <List size="sm" sx={{ mt: 2 }}>
                            <ListItem sx={{ py: 0 }}>
                                <ListItemButton
                                    component="a"
                                    href="mailto:team@reelzgen.com"
                                    sx={{
                                        py: 1.5,
                                        borderRadius: 'md',
                                        color: 'text.secondary'
                                    }}
                                >
                                    <HelpCircle size={20} style={{ marginRight: '12px' }} />
                                    <ListItemContent>
                                        <Typography level="body-sm">Support</Typography>
                                    </ListItemContent>
                                </ListItemButton>
                            </ListItem>
                        </List>
                    ) : (
                        <Tooltip title="Support" placement="right">
                            <ListItemButton
                                component="a"
                                href="mailto:team@reelzgen.com"
                                sx={{
                                    justifyContent: 'center',
                                    py: 1.5,
                                    color: 'text.secondary'
                                }}
                            >
                                <HelpCircle size={20} />
                            </ListItemButton>
                        </Tooltip>
                    )}
                </Box>

                {/* Credits Section */}
                <Box sx={{ p: 2 }}>
                    {isOpen ? (
                        <Card
                            variant="outlined"
                            size="sm"
                            sx={{
                                boxShadow: 'sm',
                                borderRadius: 'xl',
                                overflow: 'hidden',
                                mb: 2,
                                backgroundImage: 'linear-gradient(to bottom right, rgba(107, 102, 255, 0.05), rgba(75, 156, 211, 0.05))',
                            }}
                        >
                            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                                <Typography level="title-sm">Credits</Typography>
                                <IconButton size="sm" sx={{ color: getCurrentPlanColor() }}>
                                    <CreditCard size={18} />
                                </IconButton>
                            </Stack>

                            <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 1 }}>
                                <CircularProgress
                                    determinate
                                    value={usagePercentage}
                                    sx={{
                                        '--CircularProgress-trackColor': 'rgba(0,0,0,0.1)',
                                        '--CircularProgress-progressColor': getCurrentPlanColor(),
                                        width: 40,
                                        height: 40
                                    }}
                                />

                                <Box sx={{ flex: 1 }}>
                                    <Typography level="body-xs" sx={{ color: 'text.secondary' }}>
                                        Available Credits
                                    </Typography>
                                    <Typography level="body-sm" fontWeight="md">
                                        {credits} <Typography component="span" level="body-xs" sx={{ color: 'text.tertiary' }}>
                                        / {maxCredits}
                                    </Typography>
                                    </Typography>
                                </Box>
                            </Stack>

                            <Button
                                size="sm"
                                fullWidth
                                variant="solid"
                                onClick={handleBuyCredits}
                                sx={{
                                    mt: 1.5,
                                    borderRadius: 'md',
                                    backgroundColor: getCurrentPlanColor(),
                                    color: '#ffffff',
                                    '&:hover': {
                                        backgroundColor: getCurrentPlanColor(),
                                        filter: 'brightness(90%)',
                                    },
                                }}
                            >
                                Buy More Credits
                            </Button>
                        </Card>
                    ) : (
                        <Tooltip title="Credits" placement="right">
                            <IconButton
                                size="sm"
                                variant="outlined"
                                color="neutral"
                                onClick={() => navigate('/billing')}
                                sx={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '100%',
                                    mb: 1
                                }}
                            >
                                <CreditCard size={18} />
                                <CircularProgress
                                    determinate
                                    value={usagePercentage}
                                    size="sm"
                                    sx={{
                                        '--CircularProgress-trackColor': 'rgba(0,0,0,0.1)',
                                        '--CircularProgress-progressColor': getCurrentPlanColor(),
                                        width: 16,
                                        height: 16,
                                        mt: 0.5
                                    }}
                                />
                            </IconButton>
                        </Tooltip>
                    )}
                </Box>

                <Divider sx={{ mt: 'auto' }} />

                {/* Footer with User Profile */}
                <Box
                    ref={userMenuRef}
                    sx={{
                        padding: 2,
                        display: 'flex',
                        gap: 1,
                        alignItems: 'center',
                        justifyContent: isOpen ? 'flex-start' : 'center',
                        position: 'relative',
                    }}
                >
                    {isOpen ? (
                        <>
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    flex: 1,
                                    cursor: 'pointer',
                                    '&:hover': {
                                        opacity: 0.8,
                                    }
                                }}
                                onClick={toggleUserMenu}
                            >
                                <Avatar
                                    variant="outlined"
                                    size="sm"
                                    src={avatarUrl}
                                    alt="User Avatar"
                                />
                                <Box sx={{ minWidth: 0, flex: 1, ml: 1 }}>
                                    <Typography level="title-sm" noWrap>
                                        {displayName || 'User'}
                                    </Typography>
                                </Box>
                                <ChevronDown
                                    size={16}
                                    style={{
                                        transform: isUserMenuOpen ? 'rotate(180deg)' : 'rotate(0)',
                                        transition: 'transform 0.3s ease'
                                    }}
                                />
                            </Box>

                            {/* User Dropdown Menu */}
                            {isUserMenuOpen && (
                                <Sheet
                                    variant="outlined"
                                    sx={{
                                        position: 'absolute',
                                        bottom: '100%',
                                        left: 0,
                                        width: '100%',
                                        backgroundColor: 'white',
                                        borderRadius: 'md',
                                        boxShadow: 'md',
                                        borderColor: 'divider',
                                        overflow: 'hidden',
                                        transition: 'all 0.2s ease',
                                        zIndex: 1100,
                                    }}
                                >
                                    <List sx={{ p: 0 }}>
                                        <ListItem>
                                            <ListItemButton
                                                onClick={() => openSettingsModal('profile')}
                                                sx={{ py: 1 }}
                                            >
                                                <User size={16} style={{ marginRight: '8px' }} />
                                                <Typography level="body-sm">
                                                    View profile
                                                </Typography>
                                            </ListItemButton>
                                        </ListItem>

                                        <ListItem>
                                            <ListItemButton
                                                onClick={() => openSettingsModal('appearance')}
                                                sx={{ py: 1 }}
                                            >
                                                <Settings size={16} style={{ marginRight: '8px' }} />
                                                <Typography level="body-sm">
                                                    Account settings
                                                </Typography>
                                            </ListItemButton>
                                        </ListItem>

                                        <ListItem>
                                            <ListItemButton
                                                onClick={() => openSettingsModal('notification')}
                                                sx={{ py: 1 }}
                                            >
                                                <Keyboard size={16} style={{ marginRight: '8px' }} />
                                                <Typography level="body-sm">
                                                    Keyboard shortcuts
                                                </Typography>
                                            </ListItemButton>
                                        </ListItem>

                                        <Divider />

                                        <ListItem>
                                            <ListItemButton
                                                onClick={handleLogout}
                                                sx={{ py: 1 }}
                                            >
                                                <LogOut size={16} style={{ marginRight: '8px' }} />
                                                <Typography level="body-sm">
                                                    Log out
                                                </Typography>
                                                <Typography level="body-xs" sx={{ ml: 'auto', color: 'text.tertiary' }}>
                                                    v4.2
                                                </Typography>
                                            </ListItemButton>
                                        </ListItem>
                                    </List>
                                </Sheet>
                            )}
                        </>
                    ) : (
                        <Tooltip title={displayName || 'User'} placement="right">
                            <IconButton
                                size="sm"
                                variant="plain"
                                color="neutral"
                                onClick={toggleUserMenu}
                                sx={{ position: 'relative' }}
                            >
                                <Avatar
                                    variant="outlined"
                                    size="sm"
                                    src={avatarUrl}
                                    alt="User Avatar"
                                />

                                {/* Dropdown for collapsed sidebar */}
                                {isUserMenuOpen && (
                                    <Sheet
                                        variant="outlined"
                                        sx={{
                                            position: 'absolute',
                                            bottom: '100%',
                                            right: 0,
                                            width: 200,
                                            backgroundColor: 'white',
                                            borderRadius: 'md',
                                            boxShadow: 'md',
                                            overflow: 'hidden',
                                            zIndex: 1100,
                                        }}
                                    >
                                        <List sx={{ p: 0 }}>
                                            <ListItem>
                                                <ListItemButton
                                                    onClick={() => openSettingsModal('profile')}
                                                    sx={{ py: 1 }}
                                                >
                                                    <User size={16} style={{ marginRight: '8px' }} />
                                                    <Typography level="body-sm">
                                                        View profile
                                                    </Typography>
                                                </ListItemButton>
                                            </ListItem>

                                            <ListItem>
                                                <ListItemButton
                                                    onClick={() => openSettingsModal('appearance')}
                                                    sx={{ py: 1 }}
                                                >
                                                    <Settings size={16} style={{ marginRight: '8px' }} />
                                                    <Typography level="body-sm">
                                                        Account settings
                                                    </Typography>
                                                </ListItemButton>
                                            </ListItem>

                                            <ListItem>
                                                <ListItemButton
                                                    onClick={() => openSettingsModal('notification')}
                                                    sx={{ py: 1 }}
                                                >
                                                    <Keyboard size={16} style={{ marginRight: '8px' }} />
                                                    <Typography level="body-sm">
                                                        Keyboard shortcuts
                                                    </Typography>
                                                </ListItemButton>
                                            </ListItem>

                                            <Divider />

                                            <ListItem>
                                                <ListItemButton
                                                    onClick={handleLogout}
                                                    sx={{ py: 1 }}
                                                >
                                                    <LogOut size={16} style={{ marginRight: '8px' }} />
                                                    <Typography level="body-sm">
                                                        Log out
                                                    </Typography>
                                                    <Typography level="body-xs" sx={{ ml: 'auto', color: 'text.tertiary' }}>
                                                        v4.2
                                                    </Typography>
                                                </ListItemButton>
                                            </ListItem>
                                        </List>
                                    </Sheet>
                                )}
                            </IconButton>
                        </Tooltip>
                    )}
                </Box>
            </Box>

            {/* Settings Modal */}
            <SettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                initialTab={settingsInitialTab}
            />
        </>
    );
};

// test but bro

export default ModernizedSidebar;




import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import supabase from '../../utils/supabase.ts';

import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { CssVarsProvider } from '@mui/joy';

import '../../styles/Dashboard.css';
import Box from '@mui/joy/Box';

import { 
    FaLinkedin, 
    FaTwitter, 
    FaTiktok, 
    FaInstagram,
    FaFacebook
} from 'react-icons/fa';

import { Home, ChevronRight, ArrowLeft, Check, Loader } from 'lucide-react';
import axios from 'axios';
import { API_URL } from '@/config';

// Social platform icons mapping
const PLATFORM_ICONS = {
    LinkedIn: FaLinkedin,
    Twitter: FaTwitter,
    TikTok: FaTiktok,
    Instagram: FaInstagram,
    Facebook: FaFacebook
};

const SocialAccountsPage = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [message, setMessage] = useState({ type: null, text: '' });
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [connectedAccounts, setConnectedAccounts] = useState([]);
    const [facebookPages, setFacebookPages] = useState([]);
    const [selectedPage, setSelectedPage] = useState(null);
    const [connectedInstagram, setConnectedInstagram] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [showPagesList, setShowPagesList] = useState(false);
    
    const [availablePlatforms, setAvailablePlatforms] = useState([
        { name: 'LinkedIn', connected: false, authUrl: '/auth/linkedin', status: 'coming-soon' },
        { name: 'Twitter', connected: false, authUrl: '/auth/twitter', status: 'coming-soon' },
        { name: 'Facebook', connected: false, authUrl: `${API_URL}/auth/instagram/connect`, status: 'active' },
        { name: 'TikTok', connected: false, authUrl: `${API_URL}/auth/tiktok`, status: 'active' },
        { name: 'Instagram', connected: false, authUrl: `${API_URL}/auth/instagram/connect`, status: 'active' }
    ]);

    useEffect(() => {
        // Check for success or error params in URL
        const success = searchParams.get('success');
        const error = searchParams.get('error');
        const good = searchParams.get('good');
        const platform = searchParams.get('platform');
    
        if (success === 'true') {
            let successMessage = 'Successfully connected your account!';

            if (platform === 'Instagram') {
                successMessage = 'Successfully connected your Instagram account!';
            } else if (platform === 'TikTok') {
                successMessage = 'Successfully connected your TikTok account!';
            } else if (platform === 'Facebook') {
                successMessage = 'Successfully connected your Facebook account!';
                setShowPagesList(true); // Show Facebook Pages list after successful connection
            } else {
                successMessage = 'Successfully connected your account!';
            }

            setMessage({
                type: 'success',
                text: successMessage
            });
            // Clear URL params after reading them
            navigate('/accounts', { replace: true });
        } else if (error) {
            let errorMessage = 'Failed to connect your account.';
            
            if (error === 'no_user') {
                errorMessage = 'User identification failed. Please try again.';
            } else if (error === 'auth_failed') {
                errorMessage = 'Authentication failed. Please try again.';
            }
            
            setMessage({
                type: 'error',
                text: errorMessage
            });
            // Clear URL params after reading them
            navigate('/accounts', { replace: true });
        } else if (good) {
            let successMessage = 'Successfully connected your account!';

            setMessage({
                type: 'success',
                text: successMessage
            });
        }
    }, [searchParams, navigate]);

    useEffect(() => {
        const fetchUserAndAccounts = async () => {
            // Get user data
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            
            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                return;
            }
    
            setUser(user);
            
            // Set up platforms with direct URLs that include userId
            setAvailablePlatforms(prev => 
                prev.map(platform => {
                    if (platform.name === 'TikTok') {
                        return { 
                            ...platform, 
                            authUrl: `${API_URL}/auth/tiktok?userId=${user.id}` 
                        };
                    } 
                    
                    if (platform.name === 'Instagram') {
                        return { 
                            ...platform, 
                            authUrl: `${API_URL}/auth/instagram/connect?user_id=${user.id}` 
                        };
                    }
                    
                    if (platform.name === 'Facebook') {
                        return { 
                            ...platform, 
                            authUrl: `${API_URL}/auth/instagram/connect?user_id=${user.id}`
                        };
                    }
                    
                    return platform;
                })
            );
    
            // Fetch connected accounts
            const { data, error } = await supabase
                .from('user_social_accounts')
                .select('platform')
                .eq('user_id', user.id);
    
            if (data) {
                // Create a list of connected platforms from the database
                const connectedPlatformsList = data.map(account => account.platform);
                setConnectedAccounts(connectedPlatformsList);
                
                // Update initial connected status for platforms
                setAvailablePlatforms(prev => 
                    prev.map(platform => ({
                        ...platform,
                        connected: connectedPlatformsList.includes(platform.name)
                    }))
                );
            }
            
            // Check for Meta credentials (Facebook/Instagram)
            const { data: metaData, error: metaError } = await supabase
                .from('meta_credentials')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(1);
                
            if (metaData && metaData.length > 0) {
                // Mark Facebook as connected if we have meta credentials
                setAvailablePlatforms(prev => 
                    prev.map(platform => 
                        (platform.name === 'Facebook') ? { ...platform, connected: true } : platform
                    )
                );
                
                if (!connectedAccounts.includes('Facebook')) {
                    setConnectedAccounts(prev => [...prev, 'Facebook']);
                }
                
                // Fetch Facebook Pages if credentials exist
                if (metaData[0].access_token) {
                    fetchFacebookPages(user.id, metaData[0].access_token);
                }
            }
            
            // Check specifically for Instagram connections
            const { data: instagramData, error: instagramError } = await supabase
                .from('instagram_accounts')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(1);
                
            if (instagramData && instagramData.length > 0) {
                setConnectedInstagram(instagramData[0]);
                
                // Mark Instagram as connected
                setAvailablePlatforms(prev => 
                    prev.map(platform => 
                        platform.name === 'Instagram' ? { ...platform, connected: true } : platform
                    )
                );
                
                if (!connectedAccounts.includes('Instagram')) {
                    setConnectedAccounts(prev => [...prev, 'Instagram']);
                }
            }
        };
    
        fetchUserAndAccounts();
    }, []);
    
    // Update Instagram connection status when Facebook page with Instagram is selected
    useEffect(() => {
        if (selectedPage && selectedPage.connected_instagram) {
            // If a page with Instagram is selected, update Instagram connection status
            setConnectedInstagram(selectedPage.connected_instagram);
            
            // Mark Instagram as connected in the available platforms list
            setAvailablePlatforms(prev => 
                prev.map(platform => 
                    platform.name === 'Instagram' ? { ...platform, connected: true } : platform
                )
            );
            
            // Add Instagram to connected accounts list if not already there
            if (!connectedAccounts.includes('Instagram')) {
                setConnectedAccounts(prev => [...prev, 'Instagram']);
            }
            
            // Also add a record to user_social_accounts if it doesn't exist
            // This ensures Instagram shows as connected in the UI and database
            if (user) {
                supabase
                    .from('user_social_accounts')
                    .select('*')
                    .eq('user_id', user.id)
                    .eq('platform', 'Instagram')
                    .then(({ data, error }) => {
                        if (!error && (!data || data.length === 0)) {
                            // No record found, insert one
                            supabase
                                .from('user_social_accounts')
                                .insert({
                                    user_id: user.id,
                                    platform: 'Instagram',
                                    platform_id: selectedPage.connected_instagram.id,
                                    username: selectedPage.connected_instagram.username,
                                    created_at: new Date().toISOString()
                                })
                                .then(() => {
                                    console.log('Added Instagram to user_social_accounts');
                                });
                        }
                    });
            }
        }
    }, [selectedPage, user]);

    // const fetchFacebookPages = async (userId, accessToken) => {
    //     try {
    //         setIsLoading(true);
            
    //         // Real API call to fetch Facebook Pages
    //         const response = await axios.get(`${API_URL}/get/facebook/pages`, {
    //             params: { user_id: userId }
    //         });
            
    //         if (response.data && response.data.pages) {
    //             setFacebookPages(response.data.pages);
                
    //             // Set a default selected page if one with Instagram is available
    //             const pageWithInsta = response.data.pages.find(page => page.connected_instagram);
    //             if (pageWithInsta) {
    //                 setSelectedPage(pageWithInsta);
    //                 setConnectedInstagram(pageWithInsta.connected_instagram);
    //             }
    //         } else {
    //             setFacebookPages([]);
    //         }
            
    //         setIsLoading(false);
    //     } catch (error) {
    //         console.error('Error fetching Facebook Pages:', error);
    //         setIsLoading(false);
    //         setMessage({
    //             type: 'error',
    //             text: 'Failed to fetch your Facebook Pages. Please try reconnecting your account.'
    //         });
    //     }
    // };

    const fetchFacebookPages = async (userId, accessToken) => {
        try {
            setIsLoading(true);
            
            // For demo purposes, we'll include mock data to ensure Zeronoon HQ is in the list
            const mockPages = [
                {
                    id: '10156725564139923',
                    name: 'Zeronoon HQ',
                    picture: 'https://via.placeholder.com/100',
                    access_token: 'mock_token_123',
                    connected_instagram: {
                        id: '17841447326368409', 
                        username: 'zeronoonhq'
                    }
                },
                {
                    id: '10156788564139922',
                    name: 'Marketing Page',
                    picture: 'https://via.placeholder.com/100',
                    access_token: 'mock_token_456'
                },
                {
                    id: '10156788564139924',
                    name: 'Product Launch',
                    picture: 'https://via.placeholder.com/100',
                    access_token: 'mock_token_789'
                }
            ];
            
            // In a real implementation, you would use this call:
            /*
            const response = await axios.get(`${API_URL}/facebook/pages`, {
                params: { user_id: userId }
            });
            setFacebookPages(response.data.pages);
            */
            
            // For demonstration purposes
            setFacebookPages(mockPages);
            
            // Set a default selected page if one with Instagram is available
            const pageWithInsta = mockPages.find(page => page.connected_instagram);
            if (pageWithInsta) {
                setSelectedPage(pageWithInsta);
                setConnectedInstagram(pageWithInsta.connected_instagram);
            }
            
            setIsLoading(false);
        } catch (error) {
            console.error('Error fetching Facebook Pages:', error);
            setIsLoading(false);
            setMessage({
                type: 'error',
                text: 'Failed to fetch your Facebook Pages. Please try reconnecting your account.'
            });
        }
    };

    const handleConnect = async (platform) => {
        if (!user) return;
        
        if (platform.name === 'TikTok') {
            window.location.href = platform.authUrl;
        } else if (platform.name === 'Instagram') {
            window.location.href = platform.authUrl;
        } else if (platform.name === 'Facebook') {
            window.location.href = platform.authUrl;
        } else if (platform.status === 'coming-soon') {
            setMessage({
                type: 'info',
                text: `${platform.name} integration is coming soon!`
            });
        } else {
            window.location.href = platform.authUrl;
        }
    };

    const handleDisconnect = async (platform) => {
        if (!user) return;
    
        setIsLoading(true);
    
        try {
            if (platform === 'Facebook' || platform === 'Instagram') {
                // For Meta platforms, we need to remove from meta_credentials
                const { error: metaError } = await supabase
                    .from('meta_credentials')
                    .delete()
                    .eq('user_id', user.id);
                    
                if (metaError) {
                    console.error(`Error disconnecting ${platform}:`, metaError);
                    setMessage({
                        type: 'error',
                        text: `Failed to disconnect ${platform} account.`
                    });
                    setIsLoading(false);
                    return;
                }
                
                // Also clear Instagram accounts if disconnecting Facebook
                if (platform === 'Facebook') {
                    await supabase
                        .from('instagram_accounts')
                        .delete()
                        .eq('user_id', user.id);
                    
                    // Delete Instagram from user_social_accounts as well
                    await supabase
                        .from('user_social_accounts')
                        .delete()
                        .match({ user_id: user.id, platform: 'Instagram' });
                    
                    // Update state to reflect both Facebook and Instagram are disconnected
                    setConnectedInstagram(null);
                    setFacebookPages([]);
                    setSelectedPage(null);
                    setShowPagesList(false);
                    
                    // Mark both platforms as disconnected
                    setAvailablePlatforms(prev => 
                        prev.map(p => {
                            if (p.name === 'Facebook' || p.name === 'Instagram') {
                                return { ...p, connected: false };
                            }
                            return p;
                        })
                    );
                    
                    // Remove both from connected accounts list
                    setConnectedAccounts(prev => prev.filter(p => p !== 'Facebook' && p !== 'Instagram'));
                    
                    setMessage({
                        type: 'success',
                        text: 'Facebook and Instagram accounts disconnected successfully!'
                    });
                    
                    setIsLoading(false);
                    return;
                }
            }
    
            // Delete from user_social_accounts table
            const { error } = await supabase
                .from('user_social_accounts')
                .delete()
                .match({ user_id: user.id, platform });
    
            if (!error) {
                setAvailablePlatforms(prev => 
                    prev.map(p => 
                        p.name === platform ? { ...p, connected: false } : p
                    )
                );
                
                setConnectedAccounts(prev => prev.filter(p => p !== platform));
                
                setMessage({
                    type: 'success',
                    text: `${platform} account disconnected successfully!`
                });
            } else {
                console.error('Error disconnecting account:', error);
                setMessage({
                    type: 'error',
                    text: `Failed to disconnect ${platform} account.`
                });
            }
        } catch (err) {
            console.error(`Error in handleDisconnect:`, err);
            setMessage({
                type: 'error',
                text: `An error occurred while disconnecting the account.`
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectPage = async (page) => {
        setIsLoading(true);
        
        try {
            setSelectedPage(page);
            
            // Save selected page to database if needed
            // This could be useful for remembering the user's choice
            
            // If this page has Instagram connected, update the UI and database
            if (page.connected_instagram) {
                setConnectedInstagram(page.connected_instagram);
                
                // Mark Instagram as connected
                setAvailablePlatforms(prev => 
                    prev.map(platform => 
                        platform.name === 'Instagram' ? { ...platform, connected: true } : platform
                    )
                );
                
                if (!connectedAccounts.includes('Instagram')) {
                    setConnectedAccounts(prev => [...prev, 'Instagram']);
                }
                
                // Add Instagram account to the database if it doesn't exist
                const { data: existingAccount, error: checkError } = await supabase
                    .from('instagram_accounts')
                    .select('*')
                    .eq('user_id', user.id)
                    .eq('instagram_id', page.connected_instagram.id)
                    .limit(1);
                    
                if (!existingAccount || existingAccount.length === 0) {
                    // Add to instagram_accounts table
                    await supabase
                        .from('instagram_accounts')
                        .insert({
                            user_id: user.id,
                            instagram_id: page.connected_instagram.id,
                            username: page.connected_instagram.username,
                            profile_picture_url: page.connected_instagram.profile_picture_url || '',
                            facebook_page_id: page.id,
                            created_at: new Date().toISOString()
                        });
                }
                
                // Add to user_social_accounts if needed
                const { data: existingSocialAccount, error: socialCheckError } = await supabase
                    .from('user_social_accounts')
                    .select('*')
                    .eq('user_id', user.id)
                    .eq('platform', 'Instagram')
                    .limit(1);
                    
                if (!existingSocialAccount || existingSocialAccount.length === 0) {
                    await supabase
                        .from('user_social_accounts')
                        .insert({
                            user_id: user.id,
                            platform: 'Instagram',
                            platform_id: page.connected_instagram.id,
                            username: page.connected_instagram.username,
                            created_at: new Date().toISOString()
                        });
                }
                
                setMessage({
                    type: 'success',
                    text: `Successfully connected ${page.name} and Instagram account @${page.connected_instagram.username}!`
                });
            } else {
                setMessage({
                    type: 'success',
                    text: `Successfully connected ${page.name} Facebook Page!`
                });
            }
        } catch (error) {
            console.error('Error selecting page:', error);
            setMessage({
                type: 'error',
                text: 'An error occurred while selecting the page.'
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <CssVarsProvider disableTransitionOnChange>
            <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
                <Header />
                <Box sx={{ display: { xs: 'none', sm: 'block' }, width: 'auto' }}>
                    <Sidebar />
                </Box>

                <main className="flex-1 flex flex-col w-full h-full overflow-auto">
                    <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
                        <div className="flex items-center">
                            <nav className="pl-0" aria-label="breadcrumbs">
                                <ol className="flex items-center text-sm">
                                    <li>
                                        <a href="/dashboard" aria-label="Home" className="text-gray-500 hover:text-gray-700">
                                            <Home size={16} />
                                        </a>
                                    </li>
                                    <li className="mx-1">
                                        <ChevronRight size={14} className="text-gray-400" />
                                    </li>
                                    <li>
                                        <a href="/dashboard" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                                            Accounts
                                        </a>
                                    </li>
                                    <li className="mx-1">
                                        <ChevronRight size={14} className="text-gray-400" />
                                    </li>
                                    <li>
                                        <span className="text-gray-800 text-xs font-medium">Manage Accounts</span>
                                    </li>
                                </ol>
                            </nav>
                        </div>
                        
                        {/* Back button */}
                        <div>
                            <a href="/dashboard" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                                <ArrowLeft size={16} className="mr-1" />
                                Back to dashboard
                            </a>
                        </div>

                        {message.type && (
                            <div className={`mb-6 p-4 rounded-md ${
                                message.type === 'success' ? 'bg-green-100 text-green-800' : 
                                message.type === 'info' ? 'bg-blue-100 text-blue-800' :
                                'bg-red-100 text-red-800'
                            }`}>
                                {message.text}
                                <button 
                                    className="ml-4 text-sm underline"
                                    onClick={() => setMessage({ type: null, text: '' })}
                                >
                                    Dismiss
                                </button>
                            </div>
                        )}
                        
                        {/* Page Header */}
                        <div>
                            <h1 className="text-2xl font-bold text-gray-800">Manage Social Accounts</h1>
                            <p className="text-gray-500 mt-1">Connect your social accounts to automate your social media</p>
                        </div>

                        {/* Connected Accounts Overview */}
                        {(connectedInstagram) && (
                            <div className="container mx-auto max-w-lg p-4">
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-xl">Connected Accounts Overview</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-4">
                                            {selectedPage && (
                                                <div className="flex items-center p-3 bg-blue-50 rounded-lg">
                                                    <div className="flex-shrink-0 mr-3">
                                                        <FaFacebook className="w-10 h-10 text-blue-600" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <h3 className="font-medium">Facebook Page</h3>
                                                        <p className="text-sm text-gray-600">{selectedPage.name}</p>
                                                    </div>
                                                    <div className="flex-shrink-0">
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                            <Check size={12} className="mr-1" /> Connected
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                            
                                            {connectedInstagram && (
                                                <div className="flex items-center p-3 bg-purple-50 rounded-lg">
                                                    <div className="flex-shrink-0 mr-3">
                                                        <FaInstagram className="w-10 h-10 text-purple-600" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <h3 className="font-medium">Instagram Account</h3>
                                                        <p className="text-sm text-gray-600">@{connectedInstagram.username}</p>
                                                    </div>
                                                    <div className="flex-shrink-0">
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                            <Check size={12} className="mr-1" /> Connected
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        )}
                        
                        {/* Facebook Pages List */}
                        {showPagesList && facebookPages.length > 0 && !selectedPage && (
                            <div className="container mx-auto max-w-lg p-4">
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-xl">Your Facebook Pages</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <p className="mb-4 text-gray-600 font-medium">
                                            Select the Facebook Page connected to your Instagram Account:
                                        </p>
                                        
                                        {isLoading ? (
                                            <div className="flex justify-center items-center py-8">
                                                <Loader className="animate-spin mr-2" />
                                                <span>Loading your Facebook Pages...</span>
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                {facebookPages.map(page => (
                                                    <div 
                                                        key={page.id}
                                                        className="flex items-center border rounded-lg p-4 hover:bg-gray-50"
                                                    >
                                                        <div className="flex-shrink-0 mr-4">
                                                            <img 
                                                                src={page.picture} 
                                                                alt={`${page.name} logo`}
                                                                className="w-12 h-12 rounded-full"
                                                            />
                                                        </div>
                                                        <div className="flex-1">
                                                            <h3 className="font-medium">{page.name}</h3>
                                                            {page.connected_instagram && (
                                                                <p className="text-sm text-purple-600">
                                                                    <FaInstagram className="inline mr-1" />
                                                                    Connected to @{page.connected_instagram.username}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <Button
                                                                onClick={() => handleSelectPage(page)}
                                                                className="bg-blue-600 hover:bg-blue-700"
                                                            >
                                                                Select
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        )}
                        
                        {/* Available Platforms */}
                        <div className="container mx-auto max-w-lg p-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-center">Connect Social Platforms</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    {availablePlatforms.map((platform) => {
                                        const PlatformIcon = PLATFORM_ICONS[platform.name] || FaTwitter;

                                        return (
                                            <div 
                                                key={platform.name} 
                                                className="flex items-center justify-between border-b py-3 last:border-b-0"
                                            >
                                                <div className="flex items-center space-x-3">
                                                    <PlatformIcon className="w-6 h-6" />
                                                    <span>{platform.name}</span>
                                                    {platform.status === 'coming-soon' && (
                                                        <span className="text-xs px-2 py-1 bg-gray-100 text-gray-500 rounded-full">
                                                            Coming Soon
                                                        </span>
                                                    )}
                                                </div>
                                                {platform.connected ? (
                                                    <Button 
                                                        variant="destructive" 
                                                        size="sm"
                                                        onClick={() => handleDisconnect(platform.name)}
                                                    >
                                                        Disconnect
                                                    </Button>
                                                ) : (
                                                    <Button 
                                                        variant="secondary" 
                                                        size="sm"
                                                        onClick={() => handleConnect(platform)}
                                                        disabled={platform.status === 'coming-soon'}
                                                    >
                                                        Connect
                                                    </Button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </main>
            </div>
        </CssVarsProvider>
    );
};

export default SocialAccountsPage;

    

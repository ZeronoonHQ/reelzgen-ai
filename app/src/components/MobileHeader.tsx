import React, { useState, useEffect } from 'react';
import { Box, Input } from '@mui/joy';
import IconButton from '@mui/joy/IconButton';
import MenuIcon from '@mui/icons-material/Menu';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import SearchIcon from '@mui/icons-material/Search';
import Avatar from '@mui/joy/Avatar';
import Snackbar from '@mui/joy/Snackbar';
import Alert from '@mui/joy/Alert';
import useMediaQuery from '@mui/material/useMediaQuery';
import SideMenu from './SideMenu.tsx';
import '../styles/Header.css';
import ListItemDecorator from '@mui/joy/ListItemDecorator';
import Menu from '@mui/joy/Menu';
import MenuItem from '@mui/joy/MenuItem';
import MenuButton from '@mui/joy/MenuButton';
import Dropdown from '@mui/joy/Dropdown';
import Apps from '@mui/icons-material/Apps';
import ExitToAppRoundedIcon from '@mui/icons-material/ExitToAppRounded';
import AndroidRoundedIcon from '@mui/icons-material/AndroidRounded';
import AppleIcon from '@mui/icons-material/Apple';
import supabase from '../../utils/supabase.ts'
import DeleteIcon from '@mui/icons-material/Delete';
import { Link } from 'react-router-dom';

// type HeaderProps = {
//     onSearch: (query: string) => void;
// };

const MobileHeader = () => {
    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [menuOpen, setMenuOpen] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [snackbarOpen, setSnackbarOpen] = useState(false);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const isMobile = useMediaQuery('(max-width:600px)');

    useEffect(() => {
        const fetchAvatar = async () => {
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                return;
            }

            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('avatar_url')
                .eq('user_id', user.id)
                .single();

            if (profileError) {
                console.error('Error fetching avatar_url:', profileError.message);
            } else if (profile?.avatar_url) {
                setAvatarUrl(profile.avatar_url);
            }
        };

        fetchAvatar();
    }, []);

    const handleNavigate = () => {
        setMenuOpen(false); // Close the menu after navigation
    };

    const handleRefresh = () => {
        setIsRefreshing(true);

        // Display the snackbar and stop animation after refresh
        setSnackbarOpen(true);
        setTimeout(() => {
            setIsRefreshing(false);
        }, 1000);
    };

    const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value);
    };

    const handleSnackbarClose = () => {
        setSnackbarOpen(false);
    };

    const handleLogout = async () => {
        const { error } = await supabase.auth.signOut();
        if (error) {
            console.error('Error logging out:', error.message);
        } else {
            window.location.reload(); // Reload to clear user session
        }
    };

    return (
        <>
            {/* SideMenu Component */}
            <SideMenu
                isOpen={menuOpen}
                toggleMenu={setMenuOpen}
                navigateTo={handleNavigate}
            />

            <Box
                component="header"
                sx={{
                    backgroundColor: '#fbfcfe',
                    borderBottom: '0.5px solid #333333',
                    padding: '16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                {/* Navigation Drawer Icon and Logo */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    {isMobile && (
                        <IconButton
                            size="sm"
                            color="neutral"
                            aria-label="Menu"
                            onClick={() => setMenuOpen(true)} // Open SideMenu
                        >
                            <MenuIcon />
                        </IconButton>
                    )}
                    {/* Logo */}
                    <img
                        src="/images/logo.png"
                        alt="Logo"
                        style={{ height: '25px', objectFit: 'contain' }}
                    />
                </Box>

                {/* Center Search Bar */}
                <Box
                    sx={{
                        flexGrow: 1,
                        maxWidth: '500px',
                        display: 'flex',
                        alignItems: 'center',
                        marginX: 'auto',
                        ...(isMobile && !showSearch ? { justifyContent: 'flex-end' } : {}),
                    }}
                >
                    {(!isMobile || showSearch) && (
                        <Input
                            placeholder="Search..."
                            value={searchQuery}
                            onChange={handleSearch}
                            startDecorator={<SearchIcon />}
                            endDecorator={
                                <Avatar
                                    color="primary"
                                    src={avatarUrl || undefined}
                                    sx={{
                                        width: 28,
                                        height: 28,
                                        cursor: 'pointer',
                                    }}
                                >
                                    A
                                </Avatar>
                            }
                            sx={{
                                flexGrow: 1,
                                borderRadius: '8px',
                                border: '1px solid lightgray',
                                paddingX: '16px',
                                fontSize: '14px',
                            }}
                        />
                    )}
                    {/*{isMobile && !showSearch && (*/}
                    {/*    <IconButton*/}
                    {/*        size="sm"*/}
                    {/*        color="neutral"*/}
                    {/*        aria-label="Search"*/}
                    {/*        onClick={() => setShowSearch(true)}*/}
                    {/*    >*/}
                    {/*        <SearchIcon />*/}
                    {/*    </IconButton>*/}
                    {/*)}*/}
                </Box>

                {/* Right Icons: Refresh and App Menu */}
                <Box sx={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    {/*<IconButton*/}
                    {/*    size="sm"*/}
                    {/*    color="neutral"*/}
                    {/*    aria-label="Refresh"*/}
                    {/*    onClick={handleRefresh}*/}
                    {/*>*/}
                    {/*    <RefreshRoundedIcon*/}
                    {/*        className={isRefreshing ? 'spin-animation' : ''}*/}
                    {/*    />*/}
                    {/*</IconButton>*/}
                    {/*<Dropdown>*/}
                    {/*    <MenuButton*/}
                    {/*        slots={{ root: IconButton }}*/}
                    {/*        slotProps={{ root: { variant: 'plain', color: 'neutral' } }}*/}
                    {/*        sx={{ borderRadius: 40 }}*/}
                    {/*    >*/}
                    {/*        <Apps />*/}
                    {/*    </MenuButton>*/}
                    {/*    <Menu*/}
                    {/*        variant="solid"*/}
                    {/*        invertedColors*/}
                    {/*        aria-labelledby="apps-menu-demo"*/}
                    {/*        sx={{*/}
                    {/*            '--List-padding': '0.5rem',*/}
                    {/*            '--ListItemDecorator-size': '3rem',*/}
                    {/*            display: 'grid',*/}
                    {/*            gridTemplateColumns: 'repeat(2, 120px)',*/}
                    {/*            gap: 1,*/}
                    {/*        }}*/}
                    {/*    >*/}
                    {/*        <MenuItem orientation="vertical" onClick={handleLogout}>*/}
                    {/*            <ListItemDecorator>*/}
                    {/*                <ExitToAppRoundedIcon sx={{ fontSize: '2rem' }} />*/}
                    {/*            </ListItemDecorator>*/}
                    {/*            Logout*/}
                    {/*        </MenuItem>*/}
                    {/*        <MenuItem*/}
                    {/*            orientation="vertical"*/}
                    {/*            component="a"*/}
                    {/*            href="https://zeronoon.com/ios"*/}
                    {/*            target="_blank"*/}
                    {/*        >*/}
                    {/*            <ListItemDecorator>*/}
                    {/*                <AppleIcon sx={{ fontSize: '2rem' }} />*/}
                    {/*            </ListItemDecorator>*/}
                    {/*            iOS App*/}
                    {/*        </MenuItem>*/}
                    {/*        <MenuItem*/}
                    {/*            orientation="vertical"*/}
                    {/*            component="a"*/}
                    {/*            href="https://zeronoon.com/android"*/}
                    {/*            target="_blank"*/}
                    {/*        >*/}
                    {/*            <ListItemDecorator>*/}
                    {/*                <AndroidRoundedIcon sx={{ fontSize: '2rem' }} />*/}
                    {/*            </ListItemDecorator>*/}
                    {/*            Android App*/}
                    {/*        </MenuItem>*/}
                    {/*        <MenuItem*/}
                    {/*            orientation="vertical"*/}
                    {/*            component={Link}*/}
                    {/*            to="/trash"*/}
                    {/*        >*/}
                    {/*            <ListItemDecorator>*/}
                    {/*                <DeleteIcon sx={{ fontSize: '2rem' }} />*/}
                    {/*            </ListItemDecorator>*/}
                    {/*            Trash*/}
                    {/*        </MenuItem>*/}
                    {/*    </Menu>*/}
                    {/*</Dropdown>*/}
                </Box>
            </Box>

            {/* Snackbar for Refresh Success */}
            <Snackbar
                open={snackbarOpen}
                autoHideDuration={3000}
                onClose={handleSnackbarClose}
            >
                <Alert
                    sx={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                    }}
                >
                    <RefreshRoundedIcon />
                    Refresh Successful!
                </Alert>
            </Snackbar>
        </>
    );
};

export default MobileHeader;
import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { CssVarsProvider, Theme } from '@mui/joy/styles';
import GlobalStyles from '@mui/joy/GlobalStyles';
import CssBaseline from '@mui/joy/CssBaseline';
import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import Checkbox from '@mui/joy/Checkbox';
import Divider from '@mui/joy/Divider';
import FormControl from '@mui/joy/FormControl';
import FormLabel from '@mui/joy/FormLabel';
import Link from '@mui/joy/Link';
import Input from '@mui/joy/Input';
import Typography from '@mui/joy/Typography';
import Stack from '@mui/joy/Stack';
import Snackbar from '@mui/joy/Snackbar';
import Alert from '@mui/joy/Alert';
import supabase from '../../../utils/supabase.ts';


// Google icon component for the button
const GoogleIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
);

const Auth: React.FC = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [isSignUp, setIsSignUp] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [snackbarOpen, setSnackbarOpen] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();

    const handleSnackbarClose = () => {
        setSnackbarOpen(false);
    };

    // Handle Google Sign In
    const handleGoogleSignIn = async () => {
        try {
            setIsLoading(true);

            // Get the current URL for redirect - ensures we use the actual domain
            const origin = window.location.origin;

            // Determine the correct redirect URL based on environment
            let redirectUrl;
            if (import.meta.env.PROD) {
                // Use your production domain
                redirectUrl = 'https://www.reelzgen.com/dashboard';
            } else {
                // Use localhost for development
                redirectUrl = `https://www.reelzgen.com/dashboard`;
            }

            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: 'https://www.reelzgen.com/dashboard',
                    queryParams: {
                        access_type: 'offline', // For refresh token
                        prompt: 'consent'        // Force Google consent screen
                    }
                }
            });

            if (error) {
                console.error('Error with Google sign in:', error.message);
                setSnackbarMessage(error.message);
                setSnackbarOpen(true);
                return;
            }

            if (data.url) {
                // Redirect to the OAuth provider
                window.location.href = data.url;
            }
        } catch (error: unknown) {
            if (error instanceof Error) {
                setSnackbarMessage(error.message);
            } else {
                setSnackbarMessage('An unexpected error occurred with Google sign in');
            }
            setSnackbarOpen(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            if (isSignUp) {
                console.log('Signing up...');

                // Include the display name in the user metadata
                const { data, error } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                        data: {
                            display_name: displayName
                        }
                    }
                });

                if (error) {
                    console.error('Error signing up:', error.message);
                    throw new Error(error.message);
                }

                navigate("/dashboard")

                if (!data.user) {
                    throw new Error('User registration failed. Please try again.');
                }

                setSnackbarMessage('Sign up successful! Please check your email to confirm your account.');




            } else {
                console.log('Signing in...');

                const { error } = await supabase.auth.signInWithPassword({
                    email,
                    password
                });

                if (error) {
                    console.error('Error signing in:', error.message);
                    throw new Error(error.message);
                }

                navigate("/dashboard")

                setSnackbarMessage('Sign in successful!');


            }

            setSnackbarOpen(true);
        } catch (error: unknown) {
            if (error instanceof Error) {
                setSnackbarMessage(error.message);
            } else {
                setSnackbarMessage('An unexpected error occurred');
            }
            setSnackbarOpen(true);
        } finally {
            setIsLoading(false);
        }
    };

    // Check for authentication session on component mount
    useEffect(() => {
        const checkSession = async () => {
            const { data } = await supabase.auth.getSession();
            // You can handle redirect if user is already logged in
            if (data.session) {
                // Optional: Redirect to dashboard or home page
                // window.location.href = '/dashboard';
                console.log('User is already logged in');
            }
        };

        checkSession();
    }, []);

    return (
        <CssVarsProvider disableTransitionOnChange>
            <CssBaseline />
            <GlobalStyles
                styles={{
                    ':root': {
                        '--Form-maxWidth': '800px',
                        '--Transition-duration': '0.5s',
                    },
                }}
            />
            <Box
                sx={(theme: Theme) => ({
                    width: { xs: '100%', md: '50vw' },
                    transition: 'width var(--Transition-duration)',
                    transitionDelay: 'calc(var(--Transition-duration) + 0.1s)',
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    justifyContent: 'flex-end',
                    backdropFilter: 'blur(12px)',
                    backgroundColor: 'rgba(255 255 255 / 0.2)',
                    [theme.getColorSchemeSelector('dark')]: {
                        backgroundColor: 'rgba(19 19 24 / 0.4)',
                    },
                })}
            >
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        minHeight: '100dvh',
                        width: '100%',
                        px: 2,
                    }}
                >
                    <Box
                        component="header"
                        sx={{ py: 3, display: 'flex', justifyContent: 'space-between' }}
                    >
                        <Box sx={{ gap: 2, display: 'flex', alignItems: 'center' }}>
                            <img
                                src="/logo.svg"
                                alt="Logo"
                                style={{ height: '35px', objectFit: 'contain', borderRadius: '8px' }}
                            />
                            <Typography level="title-lg">ReelzGen</Typography>
                        </Box>
                    </Box>
                    <Box
                        component="main"
                        sx={{
                            my: 'auto',
                            py: 2,
                            pb: 5,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 2,
                            width: 400,
                            maxWidth: '100%',
                            mx: 'auto',
                            borderRadius: 'sm',
                            position: 'relative',
                            '& form': {
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 2,
                            },
                            [`& .MuiFormLabel-asterisk`]: {
                                visibility: 'hidden',
                            },
                        }}
                    >
                        <Stack sx={{ gap: 4, mb: 2 }}>
                            <Stack sx={{ gap: 1 }}>
                                <Typography
                                    component="h1"
                                    level="h3"
                                    sx={{
                                        color: { xs: '#000', sm: 'inherit' },
                                        fontWeight: { xs: 'bold', sm: 'normal' },
                                    }}
                                >
                                    {isSignUp ? 'Sign Up' : 'Sign In'}
                                </Typography>
                                <Typography
                                    level="body-sm"
                                    sx={{
                                        color: { xs: '#000', sm: 'inherit' },
                                        fontWeight: { xs: 'bold', sm: 'normal' },
                                    }}
                                >
                                    {isSignUp ? 'Already have an account?' : 'New to ReelzGen?'}{' '}
                                    <Link
                                        component="button"
                                        level="title-sm"
                                        onClick={() => setIsSignUp(!isSignUp)}
                                        sx={{
                                            fontWeight: 'bold',
                                            color: { xs: '#000', sm: 'primary' },
                                        }}
                                    >
                                        {isSignUp ? 'Sign In' : 'Sign Up'}
                                    </Link>
                                </Typography>
                            </Stack>
                        </Stack>
                        <Divider />

                        {/* Social Login Buttons */}
                        <Box sx={{ my: 2 }}>
                            <Button
                                variant="outlined"
                                color="neutral"
                                fullWidth
                                startDecorator={<GoogleIcon />}
                                onClick={handleGoogleSignIn}
                                disabled={isLoading}
                                sx={{
                                    '--Button-gap': '16px',
                                    '--Input-decorator-childHeight': '45px',
                                    mt: 1,
                                    backgroundColor: '#fff',
                                    borderColor: '#ddd',
                                    '&:hover': {
                                        borderColor: '#ccc',
                                        backgroundColor: '#f8f8f8',
                                    },
                                }}
                            >
                                {isLoading ? 'Processing...' : 'Continue with Google'}
                            </Button>
                        </Box>

                        <Divider>
                            <Typography level="body-sm" sx={{ px: 1 }}>
                                OR
                            </Typography>
                        </Divider>

                        <Stack sx={{ gap: 4, mt: 2 }}>
                            <Box
                                sx={{
                                    transition: 'opacity 0.5s ease-in-out, visibility 0.5s ease-in-out',
                                    opacity: isSignUp ? 0 : 1,
                                    visibility: isSignUp ? 'hidden' : 'visible',
                                    position: isSignUp ? 'absolute' : 'relative',
                                    width: '100%',
                                    pointerEvents: isSignUp ? 'none' : 'auto',
                                }}
                            >
                                {/* Sign In Form */}
                                <form onSubmit={handleSubmit}>
                                    <FormControl required>
                                        <FormLabel
                                            sx={{
                                                color: '#000',
                                                fontWeight: 'bold',
                                            }}
                                        >
                                            Email
                                        </FormLabel>
                                        <Input
                                            type="email"
                                            name="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            variant="outlined"
                                            color="primary"
                                            autoFocus
                                            sx={{
                                                '--Input-decorator-childHeight': '45px',
                                                backgroundColor: '#fff',
                                                zIndex: 1,
                                                pointerEvents: 'auto',
                                                '&:hover': {
                                                    borderColor: 'primary.500',
                                                },
                                                '&:focus-within': {
                                                    borderColor: 'primary.500',
                                                    boxShadow: '0 0 0 2px rgba(148, 200, 245, 0.2)',
                                                },
                                            }}
                                        />
                                    </FormControl>
                                    <FormControl required>
                                        <FormLabel
                                            sx={{
                                                color: '#000',
                                                fontWeight: 'bold',
                                            }}
                                        >
                                            Password
                                        </FormLabel>
                                        <Input
                                            type="password"
                                            name="password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            variant="outlined"
                                            color="primary"
                                            sx={{
                                                '--Input-decorator-childHeight': '45px',
                                                backgroundColor: '#fff',
                                                zIndex: 1,
                                                pointerEvents: 'auto',
                                                '&:hover': {
                                                    borderColor: 'primary.500',
                                                },
                                                '&:focus-within': {
                                                    borderColor: 'primary.500',
                                                    boxShadow: '0 0 0 2px rgba(148, 200, 245, 0.2)',
                                                },
                                            }}
                                        />
                                    </FormControl>
                                    <Stack sx={{gap: 2, mt: 2}}>
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                            }}
                                        >
                                            <Checkbox
                                                size="sm"
                                                label="Remember me"
                                                name="persistent"
                                                checked={rememberMe}
                                                onChange={(e) => setRememberMe(e.target.checked)}
                                            />
                                        </Box>
                                        <Button
                                            type="submit"
                                            fullWidth
                                            disabled={isLoading}
                                            sx={{
                                                '--Input-decorator-childHeight': '45px',
                                                zIndex: 1,
                                            }}
                                        >
                                            {isLoading ? 'Processing...' : 'Sign In'}
                                        </Button>
                                    </Stack>
                                </form>
                            </Box>
                            <Box
                                sx={{
                                    transition: 'opacity 0.5s ease-in-out, transform 0.5s ease-in-out',
                                    opacity: isSignUp ? 1 : 0,
                                    transform: isSignUp ? 'translateX(0)' : 'translateX(20px)',
                                    position: isSignUp ? 'relative' : 'absolute',
                                    width: '100%',
                                }}
                            >
                                {/* Sign Up Form */}
                                <form onSubmit={handleSubmit}>
                                    <FormControl required>
                                        <FormLabel
                                            sx={{
                                                color: {xs: '#000', sm: 'inherit'},
                                                fontWeight: {xs: 'bold', sm: 'normal'},
                                            }}
                                        >
                                            Display Name
                                        </FormLabel>
                                        <Input
                                            type="text"
                                            name="displayName"
                                            value={displayName}
                                            onChange={(e) => setDisplayName(e.target.value)}
                                            variant="outlined"
                                            color="primary"
                                            autoFocus
                                            sx={{
                                                '--Input-decorator-childHeight': '45px',
                                                backgroundColor: '#fff',
                                                zIndex: 1,
                                                pointerEvents: 'auto',
                                                '&:hover': {
                                                    borderColor: 'primary.500',
                                                },
                                                '&:focus-within': {
                                                    borderColor: 'primary.500',
                                                    boxShadow: '0 0 0 2px rgba(148, 200, 245, 0.2)',
                                                },
                                            }}
                                        />
                                    </FormControl>
                                    <FormControl required>
                                        <FormLabel
                                            sx={{
                                                color: { xs: '#000', sm: 'inherit' },
                                                fontWeight: { xs: 'bold', sm: 'normal' },
                                            }}
                                        >
                                            Email
                                        </FormLabel>
                                        <Input
                                            type="email"
                                            name="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            variant="outlined"
                                            color="primary"
                                            sx={{
                                                '--Input-decorator-childHeight': '45px',
                                                backgroundColor: '#fff',
                                                zIndex: 1,
                                                pointerEvents: 'auto',
                                                '&:hover': {
                                                    borderColor: 'primary.500',
                                                },
                                                '&:focus-within': {
                                                    borderColor: 'primary.500',
                                                    boxShadow: '0 0 0 2px rgba(148, 200, 245, 0.2)',
                                                },
                                            }}
                                        />
                                    </FormControl>
                                    <FormControl required>
                                        <FormLabel
                                            sx={{
                                                color: { xs: '#000', sm: 'inherit' },
                                                fontWeight: { xs: 'bold', sm: 'normal' },
                                            }}
                                        >
                                            Password
                                        </FormLabel>
                                        <Input
                                            type="password"
                                            name="password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            variant="outlined"
                                            color="primary"
                                            sx={{
                                                '--Input-decorator-childHeight': '45px',
                                                backgroundColor: '#fff',
                                                zIndex: 1,
                                                pointerEvents: 'auto',
                                                '&:hover': {
                                                    borderColor: 'primary.500',
                                                },
                                                '&:focus-within': {
                                                    borderColor: 'primary.500',
                                                    boxShadow: '0 0 0 2px rgba(148, 200, 245, 0.2)',
                                                },
                                            }}
                                        />
                                    </FormControl>
                                    <Stack sx={{ gap: 2, mt: 2 }}>
                                        <Button
                                            type="submit"
                                            fullWidth
                                            disabled={isLoading}
                                            sx={{
                                                '--Input-decorator-childHeight': '45px',
                                                zIndex: 1,
                                            }}
                                        >
                                            {isLoading ? 'Processing...' : 'Sign Up'}
                                        </Button>
                                    </Stack>
                                </form>
                            </Box>
                        </Stack>
                    </Box>
                    <Box component="footer" sx={{ py: 3 }}>
                        <Typography level="body-xs" sx={{ textAlign: 'center' }}>
                            © ReelzGen {new Date().getFullYear()}
                        </Typography>
                    </Box>
                </Box>
            </Box>
            {/* Background Image Box */}
            <Box
                sx={{
                    height: '100%',
                    position: 'fixed',
                    right: 0,
                    top: 0,
                    bottom: 0,
                    left: { xs: 0, md: '50vw' },
                    transition:
                        'background-image 0.5s ease-in-out, left var(--Transition-duration) !important',
                    transitionDelay: 'calc(var(--Transition-duration) + 0.1s)',
                    backgroundColor: 'background.level1',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                    backgroundImage: isSignUp
                        ? 'url(https://images.unsplash.com/photo-1597075095400-fb3f0de70140?q=80&w=2592&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D)'
                        : 'url(https://images.unsplash.com/photo-1597075095400-fb3f0de70140?q=80&w=2592&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D)',
                }}
            />

            {/* Snackbar for notifications */}
            <Snackbar
                open={snackbarOpen}
                autoHideDuration={3000}
                onClose={handleSnackbarClose}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            >
                <Alert sx={{ width: '100%' }}>{snackbarMessage}</Alert>
            </Snackbar>
        </CssVarsProvider>
    );
};

export default Auth;
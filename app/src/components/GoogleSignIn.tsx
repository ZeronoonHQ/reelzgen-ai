import React from 'react';
import Button from '@mui/joy/Button';
import { useFetcher } from 'react-router';
import { ActionFunctionArgs, redirect } from 'react-router';
import supabase from '../../utils/supabase';

// Google OAuth Action Function - Add this to your route file
export const action = async ({ request }: ActionFunctionArgs) => {
    const origin = new URL(request.url).origin;

    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: `${origin}/auth/oauth?next=/dashboard`, // Adjust the redirect path as needed
            queryParams: {
                // Optional: Add any additional Google OAuth parameters here
                // access_type: 'offline', // Get refresh token
                // prompt: 'consent',
            }
        },
    });

    if (data?.url) {
        return redirect(data.url);
    }

    if (error) {
        return {
            error: error instanceof Error ? error.message : 'An error occurred during Google sign-in',
        };
    }
};

// Google SignIn Button Component
export const GoogleSignIn: React.FC = () => {
    const fetcher = useFetcher<typeof action>();

    const error = fetcher.data?.error;
    const loading = fetcher.state === 'submitting';

    return (
        <div>
            {error && <div style={{ color: 'red', marginBottom: '10px' }}>{error}</div>}
            <fetcher.Form method="post" action="/auth/google">
                <Button
                    type="submit"
                    fullWidth
                    variant="outlined"
                    color="neutral"
                    disabled={loading}
                    startDecorator={
                        <img
                            src="/google-icon.svg"
                            alt="Google"
                            style={{ height: '20px', marginRight: '8px' }}
                        />
                    }
                    sx={{
                        '--Input-decorator-childHeight': '45px',
                        zIndex: 1,
                        backgroundColor: '#fff',
                        borderColor: '#dadce0',
                        color: '#3c4043',
                        fontWeight: 500,
                        '&:hover': {
                            backgroundColor: '#f8f9fa',
                            borderColor: '#dadce0',
                        }
                    }}
                >
                    {loading ? 'Connecting...' : 'Continue with Google'}
                </Button>
            </fetcher.Form>
        </div>
    );
};
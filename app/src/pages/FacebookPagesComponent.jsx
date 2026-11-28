import * as React from 'react';
import { useState, useEffect } from 'react';
import { 
  Box, 
  Typography, 
  Button, 
  Divider, 
  CircularProgress,
  Card,
  CardContent,
  Stack,
  Avatar,
  Checkbox,
  Alert
} from '@mui/joy';
import { 
  Loader, 
  AlertCircle,
  LinkIcon,
  Check
} from 'lucide-react';

import supabase from '../../utils/supabase.ts';

// Icons
import { 
  FaFacebook,
  FaInstagram as BrandInstagram
} from 'react-icons/fa';
import { API_URL } from '@/config';

const FacebookPagesComponent = () => {
  // States
  const [facebookPages, setFacebookPages] = useState([]);
  const [instagramAccounts, setInstagramAccounts] = useState([]);
  const [selectedPage, setSelectedPage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  useEffect(() => {
    fetchFacebookPages();
  }, []);

  useEffect(() => {
    if (selectedPage) {
      fetchInstagramAccounts(selectedPage.id);
    }
  }, [selectedPage]);

  const fetchFacebookPages = async () => {
    try {
      setLoading(true);
      setError(null);

      // Get the authenticated user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        console.error('Error fetching user or user not logged in:', userError?.message);
        setError("User not authenticated.");
        return;
      }

      // Fetch Facebook pages
      const response = await fetch(`${API_URL}/get/facebook/pages?user_id=${user.id}`, {
        method: "GET",
        credentials: "include"
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch Facebook pages: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.pages && data.pages.length > 0) {
        setFacebookPages(data.pages);
      } else {
        setFacebookPages([]);
      }
    } catch (err) {
      console.error("Error fetching Facebook pages:", err);
      setError("Failed to load your Facebook pages. Please try again or reconnect your Facebook account.");
    } finally {
      setLoading(false);
    }
  };

  const fetchInstagramAccounts = async (pageId) => {
    try {
      setLoading(true);
      setError(null);

      // Get the authenticated user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        console.error('Error fetching user or user not logged in:', userError?.message);
        setError("User not authenticated.");
        return;
      }

      // Fetch Instagram accounts linked to the Facebook page
      const response = await fetch(`${API_URL}/get/facebook/page/instagram?user_id=${user.id}&page_id=${pageId}`, {
        method: "GET",
        credentials: "include"
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch Instagram accounts: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.instagram_accounts && data.instagram_accounts.length > 0) {
        setInstagramAccounts(data.instagram_accounts);
      } else {
        setInstagramAccounts([]);
      }
    } catch (err) {
      console.error("Error fetching Instagram accounts:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPage = (page) => {
    setSelectedPage(page);
  };

  const handleConnectPage = async () => {
    if (!selectedPage) {
      setError("Please select a Facebook page first.");
      return;
    }

    try {
      setConnecting(true);
      setError(null);
      setSuccess(null);

      // Get the authenticated user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        throw new Error("User not authenticated");
      }

      // API call to connect the selected Facebook page
      const response = await fetch(`${API_URL}/connect/facebook/page`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify({
          user_id: user.id,
          page_id: selectedPage.id,
          page_access_token: selectedPage.access_token
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to connect Facebook page");
      }

      const result = await response.json();
      setSuccess(`Successfully connected ${selectedPage.name} to your account!`);
      
      // Refresh the list of Instagram accounts
      fetchInstagramAccounts(selectedPage.id);
      
    } catch (err) {
      console.error("Error connecting Facebook page:", err);
      setError(err.message || "Failed to connect Facebook page. Please try again.");
    } finally {
      setConnecting(false);
    }
  };

  return (
    <Box sx={{ width: '100%', maxWidth: 800, mx: 'auto', p: 2 }}>
      <Typography level="h3" sx={{ mb: 2 }}>
        Social Media Accounts
      </Typography>
      
      <Card variant="outlined" sx={{ mb: 4 }}>
        <CardContent>
          <Typography level="h4" startDecorator={<FaFacebook size={20} color="#1877F2" />} sx={{ mb: 3 }}>
            Your Facebook Pages
          </Typography>
          
          <Typography level="body-md" sx={{ color: 'text.secondary', mb: 3 }}>
            Select the Facebook Page connected to your Instagram Account
          </Typography>

          {loading && !facebookPages.length ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 4, justifyContent: 'center' }}>
              <CircularProgress size="sm" />
              <Typography level="body-md">Loading your Facebook Pages...</Typography>
            </Box>
          ) : facebookPages.length > 0 ? (
            <Stack spacing={2} sx={{ mb: 3 }}>
              {facebookPages.map((page) => (
                <Card 
                  key={page.id}
                  variant="outlined"
                  sx={{ 
                    p: 2,
                    cursor: 'pointer',
                    borderColor: selectedPage?.id === page.id ? 'primary.500' : 'divider',
                    bgcolor: selectedPage?.id === page.id ? 'primary.50' : 'background.surface',
                  }}
                  onClick={() => handleSelectPage(page)}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Checkbox
                      checked={selectedPage?.id === page.id}
                      onChange={() => handleSelectPage(page)}
                    />
                    <Avatar
                      src={page.picture}
                      alt={page.name}
                      sx={{ width: 50, height: 50 }}
                    />
                    <Box sx={{ flex: 1 }}>
                      <Typography level="title-md">{page.name}</Typography>
                      <Typography level="body-sm" sx={{ color: 'text.secondary' }}>
                        Page ID: {page.id}
                      </Typography>
                    </Box>
                    {selectedPage?.id === page.id && (
                      <Check size={24} color="primary" />
                    )}
                  </Box>
                </Card>
              ))}
            </Stack>
          ) : (
            <Alert 
              color="warning"
              startDecorator={<AlertCircle />}
              sx={{ mb: 3 }}
            >
              No Facebook Pages found. You need to create a Facebook Page and connect it to your account.
            </Alert>
          )}
          
          <Button
            fullWidth
            variant="solid"
            color="primary"
            disabled={!selectedPage || connecting}
            loading={connecting}
            startDecorator={<LinkIcon size={16} />}
            onClick={handleConnectPage}
            sx={{ mb: 2 }}
          >
            Connect Selected Facebook Page
          </Button>
          
          {error && (
            <Alert 
              color="danger" 
              startDecorator={<AlertCircle />}
              sx={{ mt: 2 }}
            >
              {error}
            </Alert>
          )}
          
          {success && (
            <Alert 
              color="success" 
              startDecorator={<Check />}
              sx={{ mt: 2 }}
            >
              {success}
            </Alert>
          )}
        </CardContent>
      </Card>

      {selectedPage && (
        <Card variant="outlined">
          <CardContent>
            <Typography level="h4" startDecorator={<BrandInstagram size={20} color="#E1306C" />} sx={{ mb: 3 }}>
              Connected Instagram Accounts
            </Typography>
            
            {loading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 4, justifyContent: 'center' }}>
                <CircularProgress size="sm" />
                <Typography level="body-md">Checking for connected Instagram accounts...</Typography>
              </Box>
            ) : instagramAccounts.length > 0 ? (
              <Stack spacing={2}>
                {instagramAccounts.map((account) => (
                  <Card 
                    key={account.ig_id}
                    variant="outlined"
                    sx={{ p: 2 }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Avatar
                        src={account.profile_picture_url}
                        alt={account.username}
                        sx={{ width: 50, height: 50 }}
                      />
                      <Box sx={{ flex: 1 }}>
                        <Typography level="title-md">@{account.username}</Typography>
                        <Typography level="body-sm" sx={{ color: 'text.secondary' }}>
                          Connected to {selectedPage.name}
                        </Typography>
                      </Box>
                      <Box 
                        sx={{ 
                          borderRadius: 'md',
                          px: 2,
                          py: 0.5,
                          bgcolor: 'success.100',
                          color: 'success.700',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1
                        }}
                      >
                        <Check size={16} />
                        <Typography level="body-xs" fontWeight="bold">
                          Connected
                        </Typography>
                      </Box>
                    </Box>
                  </Card>
                ))}
              </Stack>
            ) : (
              <Alert 
                color="warning"
                startDecorator={<AlertCircle />}
              >
                No Instagram Accounts found connected to this Facebook Page. Make sure your Instagram account is a Business account and is linked to this Facebook Page.
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default FacebookPagesComponent;
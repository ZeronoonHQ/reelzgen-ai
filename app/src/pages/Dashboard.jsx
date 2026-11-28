import React, { useState } from 'react';
import { Box } from '@mui/joy';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import MobileHeader from '../components/MobileHeader';
import { CssVarsProvider } from '@mui/joy/styles';
import CssBaseline from '@mui/joy/CssBaseline';
import Home from '../pages/Home';

const Dashboard = () => {
    // State to track sidebar collapsed state
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

    // Handle sidebar toggle changes
    const handleSidebarToggle = (collapsed) => {
        setIsSidebarCollapsed(collapsed);
    };

    return (
        <CssVarsProvider disableTransitionOnChange>
            <CssBaseline />
            <Box sx={{ display: 'flex', minHeight: '100dvh', backgroundColor: '#F5FAFF' }}>
                {/* Sidebar - Dynamic width based on toggle state */}
                <Box
                    component="nav"
                    sx={{
                        display: { xs: 'none', sm: 'block' },
                        width: isSidebarCollapsed ? '70px' : '260px', // Match sidebar's internal toggle widths
                        transition: 'width 0.3s ease',
                        flexShrink: 0, // Prevent shrinking
                        position: 'sticky',
                        top: 0,
                        height: '100dvh',
                        zIndex: 100,
                    }}
                >
                    <Sidebar onToggle={handleSidebarToggle} />
                </Box>

                {/* Main Content Area */}
                <Box
                    component="main"
                    className="MainContent"
                    sx={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        minWidth: 0, // Important to prevent overflow
                        height: '100dvh',
                        overflow: 'auto', // Allow scrolling in main content
                        position: 'relative', // For correct stacking
                    }}
                >
                    {/* Mobile header only shown on small screens */}
                    <Box sx={{ display: { xs: 'block', sm: 'none' } }}>
                        <MobileHeader />
                    </Box>

                    {/* Desktop header shown on larger screens */}
                    <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                        <Header />
                    </Box>

                    {/* Main content */}
                    <Home />
                </Box>
            </Box>
        </CssVarsProvider>
    );
};

export default Dashboard;
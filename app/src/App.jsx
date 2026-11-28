import React from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import Auth from './pages/auth/auth';
import { useAuth } from './context/AuthProvider';
import { LinearProgress } from '@mui/joy';
import AppRoutes from './AppRoutes';
import LandingSign from "./pages/Home/LandingSign.jsx";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentFailed from "./pages/PaymentFailed";
import PrivacyPolicy from "./pages/policy.jsx";
import Terms from "./pages/terms.jsx";

const App = () => {
    const { user, loading } = useAuth();
    const navigate = useNavigate();

    if (loading) {
        return <LinearProgress />;
    }

    return (
        <>
            {user ? (
                <AppRoutes />
            ) : (
                <Routes>
                    <Route path="/" element={<LandingSign />} />
                    <Route path="/success" element={<PaymentSuccess />} />
                    <Route path="/cancel" element={<PaymentFailed />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                    <Route path="/terms-of-service" element={<Terms />} />
                    <Route path="*" element={<Auth />} />
                </Routes>
            )}
            </>
    );
};

export default App;

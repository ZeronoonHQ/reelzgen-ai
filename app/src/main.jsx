import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter as Router } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { CssBaseline } from '@mui/joy';
import { ThemeProvider } from '@mui/joy/styles';
import theme from './theme';


createRoot(document.getElementById('root')).render(
  <StrictMode>
        <AuthProvider>
            <Router>
                <ThemeProvider theme={theme}>
                    <CssBaseline />
                <App />
                </ThemeProvider>
            </Router>
        </AuthProvider>
    </StrictMode>
)

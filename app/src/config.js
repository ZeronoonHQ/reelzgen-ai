// Runtime configuration for the frontend (Vite env vars, see .env.example).

// Base URL of the ReelzGen API (the backend/ package).
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

// Third-party AI and stock-media APIs (OpenAI, Stability, Pexels, Unsplash) are called through
// the backend's /ai proxy, which attaches the provider keys server-side.
export const AI_PROXY_URL = `${API_URL}/ai`;

// Public Supabase Storage base, used for landing-page demo media.
export const SUPABASE_PUBLIC_STORAGE_URL = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public`;

// Base URL of the bucket holding sample Remotion renders shown on the landing/start pages.
export const DEMO_MEDIA_URL = (import.meta.env.VITE_DEMO_MEDIA_URL || '').replace(/\/+$/, '');

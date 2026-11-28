// routes/aiProxy.js
// Thin server-side proxy for the third-party AI / stock-media APIs the frontend uses
// (OpenAI, Stability AI, Pexels, Unsplash). The browser calls /ai/<provider>/<path> and the
// provider key is attached here, so no API keys are ever shipped in the client bundle.
// Only an explicit allowlist of provider endpoints is forwarded.
import express from 'express';

const router = express.Router();

const PROVIDERS = {
    openai: {
        base: 'https://api.openai.com',
        auth: () => process.env.OPENAI_API_KEY && `Bearer ${process.env.OPENAI_API_KEY}`,
        routes: { 'v1/chat/completions': 'POST', 'v1/images/generations': 'POST' },
    },
    stability: {
        base: 'https://api.stability.ai',
        auth: () => process.env.STABILITY_API_KEY && `Bearer ${process.env.STABILITY_API_KEY}`,
        routes: {
            'v2beta/stable-image/generate/ultra': 'POST',
            'v2beta/stable-image/generate/core': 'POST',
        },
    },
    pexels: {
        base: 'https://api.pexels.com',
        auth: () => process.env.PEXELS_API_KEY,
        routes: { 'v1/search': 'GET', 'videos/search': 'GET' },
    },
    unsplash: {
        base: 'https://api.unsplash.com',
        auth: () => process.env.UNSPLASH_ACCESS_KEY && `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}`,
        routes: { 'search/photos': 'GET' },
    },
};

// Multipart bodies (Stability image generation) are forwarded byte-for-byte.
router.use(express.raw({ type: 'multipart/form-data', limit: '20mb' }));

router.all('/:provider/*', async (req, res) => {
    const provider = PROVIDERS[req.params.provider];
    const endpoint = req.params[0];

    if (!provider || provider.routes[endpoint] !== req.method) {
        return res.status(404).json({ error: 'Unknown AI proxy route' });
    }

    const auth = provider.auth();
    if (!auth) {
        return res.status(503).json({ error: `${req.params.provider} is not configured on the server` });
    }

    const query = new URLSearchParams(req.query).toString();
    const url = `${provider.base}/${endpoint}${query ? `?${query}` : ''}`;
    const headers = { Authorization: auth };
    if (req.headers.accept) headers.Accept = req.headers.accept;

    let body;
    if (req.method !== 'GET') {
        if (Buffer.isBuffer(req.body)) {
            body = req.body;
            headers['Content-Type'] = req.headers['content-type'];
        } else {
            body = JSON.stringify(req.body ?? {});
            headers['Content-Type'] = 'application/json';
        }
    }

    try {
        const upstream = await fetch(url, { method: req.method, headers, body });
        const contentType = upstream.headers.get('content-type');
        if (contentType) res.set('Content-Type', contentType);
        res.status(upstream.status).send(Buffer.from(await upstream.arrayBuffer()));
    } catch (error) {
        console.error(`[ai-proxy] ${req.params.provider} request failed:`, error.message);
        res.status(502).json({ error: 'Upstream request failed' });
    }
});

export default router;

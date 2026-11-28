# ReelzGen

AI short-form video studio: turn a prompt, a product photo or a script into ready-to-post vertical reels (slideshows, UGC-style AI actors, talking avatars, B-roll voiceovers) and publish them to TikTok, Instagram and Facebook.

![ReelzGen dashboard](docs/dashboard.png)

## What it does

**Create**
- **Viral slideshows**: a prompt becomes a script (OpenAI), each scene gets a stock photo (Pexels) or an AI image (Stability), and Remotion renders a captioned 9:16 video.
- **Narrated slideshows**: a HeyGen avatar presenter is chroma-keyed over AI-generated scene images (Leonardo / Stability) with captions; e-commerce variant built from an uploaded product image.
- **UGC videos**: pick an AI creator, write (or generate) a hook, and render it over the creator clip.
- **AI creators and models**: generate photoreal "creator" images, then animate them into short clips (Runway).
- **Talking actors**: a custom script is voiced with ElevenLabs and lip-synced onto an actor template (sync.so).
- **Product-holding actors**: an uploaded product photo becomes an actor-holds-the-product clip (Kling image-to-video via AI/ML API), with an AI-written motion prompt.
- **B-roll voiceover**: script enhancement, ElevenLabs voiceover and B-roll assembly with FFmpeg (or Remotion).
- **Video joiner, meme maker and a timeline editor**: join two clips into a portrait video, render meme templates to MP4, and edit tracks in a browser editor that renders on Remotion Lambda.
- **AI hook generator**: writes scroll-stopping opening lines from a product description.

**Publish and automate**
- Connect TikTok, Instagram and Facebook Pages via OAuth and publish reels directly, with publish-status polling.
- Content automation: recurring schedules generate content into a review queue (approve / reject / regenerate) shown on a content calendar.

**Run as a SaaS**
- Supabase auth (email and Google), per-user libraries, trash, brand assets and feedback.
- Credit-based plans with Stripe Checkout and a webhook that tops up credits on purchase and renewal.

## Architecture

```mermaid
flowchart LR
    U[Browser: React app] -->|auth, data| SB[(Supabase: Postgres + Auth + Storage)]
    U -->|REST| API[Express API]
    API --> SB
    API -->|/ai proxy| AI[OpenAI / Stability / Pexels / Unsplash]
    API --> GEN[HeyGen / ElevenLabs / sync.so / Kling / Runway / Leonardo]
    API -->|renderMediaOnLambda| RL[Remotion Lambda]
    API -->|jobs| R[(Redis / Bull)]
    R --> W[Render worker: Remotion + FFmpeg]
    RL --> S3[(S3)]
    W --> S3
    API --> SOC[TikTok / Instagram / Facebook APIs]
    API --> ST[Stripe]
    CRON[node-cron content scheduler] --> API
```

- **`app/`** is a Vite + React 19 single-page app (MUI Joy, Tailwind, Radix/shadcn components). It talks to Supabase directly for auth and user data and to the API for anything that needs a secret or heavy work. The Remotion compositions (slideshow, UGC, chroma-key avatar, B-roll, editor timeline) also live here and are deployed as a Remotion Lambda site.
- **`backend/`** is an Express API. Long renders run either on Remotion Lambda or locally through a Bull queue on Redis consumed by `worker.js` (Remotion `renderMedia` + FFmpeg). A node-cron scheduler drives the content automation queue. Third-party AI calls the frontend needs go through a small allowlisted proxy (`routes/aiProxy.js`), so provider keys stay on the server.
- **Chroma key**: green-screen avatar footage is keyed frame by frame inside the Remotion slideshow composition (`ChromaKeyAvatar`, a canvas pass with a per-pixel colour-distance threshold). `backend/experiments/chroma-key/` keeps the standalone FFmpeg experiments (`colorkey` filters producing alpha WebM) that explored doing it server-side.

## Tech stack

React 19, Vite, React Router, MUI Joy, Tailwind CSS, Radix UI, Remotion 4 (Player, Lambda, renderer), Node.js/Express, Bull + Redis, node-cron, FFmpeg, Supabase, AWS S3 and Lambda, Stripe, OpenAI, Stability AI, ElevenLabs, HeyGen, sync.so, Kling (AI/ML API), Runway, Leonardo, Pexels, Unsplash, Meta Graph API, TikTok Content Posting API.

## Project structure

```
app/                     React frontend + Remotion compositions
  src/pages/             feature pages (slideshows, UGC, actors, editor, automation, publishing...)
  src/components/        shared UI, sidebar, billing, AI hook generator
  src/config.js          API / storage base URLs from env
  remotion/              Remotion compositions deployed to Lambda
  scripts/, deploy-*.js  Remotion Lambda setup and site deploy
backend/                 Express API
  index.js               app setup, route wiring, slideshow queue
  worker.js              Bull worker that renders queued slideshows
  routes/                feature routes (actors, slideshows, social, payments, AI proxy...)
  services/              render pipelines, content scheduler, FFmpeg services
  components/            Remotion compositions rendered server-side (slides, memes)
  config/                Supabase and Redis clients
  experiments/chroma-key standalone FFmpeg transparency experiments
docs/                    screenshots
```

## Running locally

Requirements: Node.js 20.6+ (for `--env-file`), a Supabase project, Redis (local or hosted), FFmpeg, and an AWS account if you want Remotion Lambda rendering and S3 storage. Each AI feature needs its provider key; features whose key is missing simply fail on use.

```bash
# API
cd backend
cp .env.example .env      # fill in the values you need
npm install
npm run dev               # http://localhost:3000
npm run worker            # in a second terminal, for queued slideshow renders

# Web app
cd ../app
cp .env.example .env      # VITE_API_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, ...
npm install
npm run dev               # http://localhost:5173
```

Remotion Lambda (optional, for cloud rendering): run `npm run deploy-remotion` in `backend/` (it deploys `app/remotion` as the site) and copy the printed `REMOTION_FUNCTION_NAME`, `REMOTION_BUCKET_NAME` and `REMOTION_SERVE_URL` into `backend/.env`.

All configuration is listed with a one-line description in [`backend/.env.example`](backend/.env.example) and [`app/.env.example`](app/.env.example). The Supabase schema (tables such as `videos`, `ugc_videos`, `creators`, `narrated_slideshows`, `video_tasks`, `orders`) is not included in this snapshot.

## Status

Built in 2025 and ran as a live product at reelzgen.com. Published as a portfolio snapshot of the code: it is not actively maintained, and parts of it are mid-iteration (several render pipelines coexist, some endpoints have no auth middleware in front of them).

## Credits

Built by Fort Michael / Zeronoon Limited. Licensed under the [MIT License](LICENSE).

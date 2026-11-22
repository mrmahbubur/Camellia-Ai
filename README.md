# Camellia AI — Assistant of M R S

**Camellia AI** is an installable Progressive Web App (PWA) and full-stack AI assistant built with React, Vite, Tailwind CSS, Three.js, and Express. Visitors can use everyday AI tools—writing, debugging, math with KaTeX, live Google Search grounding, browser PDF/DOCX extraction, translation, voice dictation, and voice narration—for free with automatic multi-provider failover and no visitor API keys required.

## Architecture Overview

- **Frontend (`/src`)**: Vite + React 19 SPA with CSS design tokens (system-synced Dark/Light theme + Rose Camellia palette), collapsible sidebar with chat pinning & search (`Ctrl/Cmd+K`), Assistant Modes (`General`, `Coder`, `Writer`, `Researcher`, `Tutor`, `Translator`, `Data Analyst`), friendly model presets (`Auto`, `Fast`, `Smart`, `Coding`), lazy-loaded `pdfjs-dist` & `mammoth` browser document readers, Markdown/PDF export, interactive Three.js 3D workspace mode, and full PWA offline/install support (`vite-plugin-pwa`).
- **Backend (`/server.ts` & `/server/`)**: Node.js + Express server exposing `POST /api/chat/stream`, `POST /api/chat`, `GET /api/health`, `GET /api/models`, auth/session sync, and admin model governance. API keys stay strictly server-side with automatic failover across Google Gemini and OpenRouter `:free` models, per-IP rate limiting (120 req/min on chat endpoints), 25MB JSON payload limit, and zero prompt/response logging.

---

## Local Development

```bash
npm install
cp .env.example .env
# Add GEMINI_API_KEY and/or OPENROUTER_API_KEY inside .env (never commit .env!)
npm run dev
```

Open `http://localhost:3000`.

### Scripts

- `npm run dev` — Starts the Express backend + Vite middleware on port `3000`.
- `npm run build` — Runs `tsc` and builds the production frontend bundle in `dist/`.
- `npm start` — Serves the built `dist/` frontend and `/api/*` routes in production.
- `npm run lint` — Type-checks client and server files (`tsc --noEmit`).

---

## Where to Get Free API Keys

1. **Google Gemini API Key (Primary · Free Tier + Search Grounding)**
   - Visit [Google AI Studio](https://aistudio.google.com/apikey), sign in with your Google account, and click **Create API key**.
   - Copy the key into `GEMINI_API_KEY` on your server (never commit it to GitHub).

2. **OpenRouter API Key (Automatic Free Fallback · `:free` Models)**
   - Visit [OpenRouter Keys](https://openrouter.ai/keys), sign in, and click **Create Key**.
   - Even with `$0` balance, OpenRouter provides `:free` community models (e.g., `openrouter/free`, free DeepSeek, Llama, Qwen, Mistral variants). The backend fetches updated free models at startup and fails over seamlessly whenever Gemini hits rate limits.

---

## Deploying Backend to Render

A `render.yaml` Blueprint is included at the repository root.

1. Push your repository to GitHub.
2. In the [Render Dashboard](https://dashboard.render.com/), choose **New + -> Blueprint** (or **New Web Service**), connect your GitHub repo, and select `camellia-ai-backend`.
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. Under **Environment -> Environment Variables** in Render, add:
   - `NODE_ENV` = `production`
   - `GEMINI_API_KEY` = *(your Google AI Studio key)*
   - `OPENROUTER_API_KEY` = *(your OpenRouter key)*
   - `CORS_ORIGIN` = `https://mrmahbubur.github.io` *(comma-separated if adding custom domains)*
   - `ADMIN_EMAIL` = *(your admin email, optional)*
4. Deploy and copy your live Render backend URL (for example `https://camellia-ai-backend.onrender.com`).

---

## Deploying Frontend to GitHub Pages

1. In your GitHub repository go to **Settings -> Variables -> Actions** and create a repository variable:
   - `VITE_API_BASE` = `https://your-service-name.onrender.com` *(your live Render URL, without a trailing slash)*
2. Under **Settings -> Pages**, set **Source** to **GitHub Actions**.
3. Push to `main` (or trigger `.github/workflows/deploy-pages.yml`).
   - The workflow builds Vite with `GITHUB_PAGES=true` (setting `base: '/Camellia-Ai/'`) and publishes `./dist` cleanly to `https://mrmahbubur.github.io/Camellia-Ai/`.

## Privacy

- All chat conversations stay locally in the visitor's browser (`localStorage`).
- The backend server never logs prompt or response message contents.

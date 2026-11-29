# Camellia AI — Assistant of M R S

**Camellia AI** is an installable Progressive Web App (PWA) and full-stack AI assistant built with React, Vite, Tailwind CSS, Three.js, and Express. Visitors can use everyday AI tools—writing, debugging, math with KaTeX, live Google Search grounding, browser PDF/DOCX extraction, translation, voice dictation, and voice narration—for free with automatic multi-provider failover and no visitor API keys required.

## Project Structure & Architecture

```
public/                Static assets, PWA icons, robots.txt, sitemap.xml
src/
  components/          Modular UI components (Chat, Sidebar, Auth, Admin, Legal)
  hooks/               Custom React hooks (online status, etc.)
  types/               Shared TypeScript types
  utils/               API URL resolution, PDF/DOCX browser parser, export tools
server/
  config.ts            Single centralized reader for all server environment variables
  validation.ts        Zod schemas & attachment file-type/size validation
  authStore.ts         PBKDF2 password hashing, HttpOnly cookie sessions, rate limits
  modelRegistry.ts     Dynamic model catalogue & free-tier routing safeguards
  providers.ts         Gemini, OpenRouter (:free), and Anthropic SSE adapters
server.ts              Express entrypoint (Helmet, HTTPS redirect, CORS, API routes)
.env.example           Environment variable names only (no secrets)
CHANGELOG.md           Release & security hardening history
```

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
   - Restrict the key to the Generative Language API in Google Cloud Console and configure usage quotas & budget alerts.

2. **OpenRouter API Key (Automatic Free Fallback · `:free` Models)**
   - Visit [OpenRouter Keys](https://openrouter.ai/keys), sign in, and click **Create Key**.
   - Even with `$0` balance, OpenRouter provides `:free` community models (`openrouter/free`, free DeepSeek, Llama, Qwen, and Mistral variants).

---

## Deploying Backend to Render

A `render.yaml` Blueprint is included at the repository root.

1. Push your repository to a **private** GitHub repository (if keeping proprietary logic/config) with 2FA, Secret Scanning, Push Protection, and Dependabot enabled.
2. In the [Render Dashboard](https://dashboard.render.com/), choose **New + -> Blueprint** (or **New Web Service**), connect your GitHub repo, and select `camellia-ai-backend`.
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. Under **Environment -> Environment Variables** in Render, add:
   - `NODE_ENV` = `production`
   - `GEMINI_API_KEY` = *(your Google AI Studio key)*
   - `OPENROUTER_API_KEY` = *(your OpenRouter key)*
   - `CORS_ORIGIN` = `https://mrmahbubur.github.io` *(comma-separated if adding custom domains)*
   - `ADMIN_EMAIL` = *(optional owner email authorized to claim admin)*
   - `ADMIN_CLAIM_PASSCODE` = *(recommended secret passcode required to claim admin access)*
4. Deploy and copy your live Render backend URL (for example `https://camellia-ai-backend.onrender.com`).

---

## Deploying Frontend to GitHub Pages

1. In your GitHub repository go to **Settings -> Variables -> Actions** and create a repository variable:
   - `VITE_API_BASE` = `https://your-service-name.onrender.com` *(your live Render URL, without a trailing slash)*
2. Under **Settings -> Pages**, set **Source** to **GitHub Actions**.
3. Push to `main` (or trigger `.github/workflows/deploy-pages.yml`).
   - The workflow builds Vite with `GITHUB_PAGES=true` (setting `base: '/Camellia-Ai/'`) and publishes `./dist`.

---

## Security Safeguards Built In

- **Zero Client Secrets**: API keys are read strictly inside `server/config.ts` (`process.env.*`) and never bundled into `src/`.
- **HTTP & Transport Hardening**: Uses `helmet` (CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), production `http://` to `https://` redirect, and strict CORS restricted to same-host and `CORS_ORIGIN`.
- **Server-Side Input Validation**: All auth, admin, and chat endpoints validate inputs with `zod` schemas and block executable attachment types.
- **Session & Role Protection**: Passwords use PBKDF2-SHA512 with `timingSafeEqual`; sessions use `HttpOnly; Secure; SameSite=None; Partitioned` cookies plus in-memory Bearer tokens (never stored in `localStorage`). New accounts default to standard `user` permissions, and admin elevation is gated via `/api/auth/claim-admin` (`ADMIN_CLAIM_PASSCODE` / `ADMIN_EMAIL`).
- **Privacy, Terms & Contact**: Built-in **Privacy Policy**, **Terms of Service**, and **Contact** view accessible from the sidebar footer; chats stay in browser storage and prompts are never logged server-side.

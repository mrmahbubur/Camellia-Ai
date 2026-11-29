# Changelog

## 2026-11-29 — Security & Structure Hardening
- Centralized all server environment configuration in `server/config.ts` and removed hardcoded admin email fallbacks.
- Added `helmet` security headers (CSP, HSTS in production, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) and production HTTPS redirects.
- Hardened CORS to allow same-host and explicit `CORS_ORIGIN` entries only (removed open reflection when `CORS_ORIGIN` is unset).
- Added Zod schema validation (`server/validation.ts`) across authentication, admin catalogue, and chat streaming routes, including executable attachment blocking.
- Replaced browser `localStorage` auth token persistence with in-memory Bearer tokens paired with `HttpOnly; Secure; SameSite=None; Partitioned` session cookies and CSRF checks.
- Added least-privilege user defaults on signup and protected one-time/passcode-verified admin claim (`/api/auth/admin-status`, `/api/auth/claim-admin`).
- Replaced `innerHTML` fallback notice construction in `index.html` with safe DOM APIs (`document.createElement` + `textContent`).
- Added `public/robots.txt`, `public/sitemap.xml`, `src/components/LegalModal.tsx` (Privacy Policy, Terms of Service, Contact), and updated `.gitignore` / `.env.example`.

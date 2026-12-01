# NEXUS Deployment Guide

## 1. Deployment Profile
NEXUS builds cleanly into a standard Next.js production server (`npm run build` -> `npm run start`) with **zero required external databases, API keys, or backend storage buckets**. All `118` routes render cleanly as static/SSG outputs at build time.

## 2. Environment Variables

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Recommended | `http://localhost:3000` | Sets canonical `metadataBase`, `sitemap.xml` URLs, and `robots.txt` sitemap pointer (`src/config/site.ts`) |

## 3. Pre-Deploy Build & Verification Commands
```bash
npm ci
npm run verify
PLAYWRIGHT_USE_SYSTEM_CHROME=1 npx playwright test
```
- `npm run verify` executes: `tsc --noEmit && eslint . && vitest run && next build`.
- `npm run test:e2e` spins up `next start -p 3100 -H 127.0.0.1` cleanly via `playwright.config.ts`.

## 4. Target Hosting Notes
- **Vercel / Node.js Hosting**: Connect repository with `NEXT_PUBLIC_SITE_URL=https://your-domain.example`. Next.js honors `async headers()` in `next.config.ts` (CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `/sw.js` `no-cache`).
- **Cloudflare / Edge CDN**: Ensure static `/sw.js` preserves `Cache-Control: no-cache, no-store, must-revalidate` and HTTPS is enabled everywhere—HTTPS (or `localhost`) is mandatory for Web Crypto (`crypto.subtle`), Service Worker registration (`public/sw.js`), and Clipboard APIs (`CopyButton`).
- **Offline / PWA Verification**: Visit the deployed HTTPS site once online so `WorkspaceHydrator` registers `/sw.js` (`nexus-v1` cache), then test offline reload on `/`, `/explore`, `/tools/json-formatter`, and `/workflows`.

# NEXUS System Architecture

## 1. Overview
**NEXUS** is a local-first web utility platform built with Next.js 16 (App Router, Turbopack), React 19, strict TypeScript (`tsconfig.json`), and Tailwind CSS v4. Static pages (`118` routes built by `next build`) ship lightweight navigation shells while individual tool workspaces load dynamically through `React.lazy`.

## 2. Layered Module Architecture

| Layer | Responsibility | Key Files |
| :--- | :--- | :--- |
| **Configuration** | Centralized branding, limits, shortcuts, and 12 category definitions | `src/config/site.ts`, `src/config/categories.ts` |
| **App Router & SEO** | Static/SSG pages, Open Graph metadata, sitemap, robots, PWA manifest | `src/app/**/page.tsx`, `src/app/sitemap.ts`, `src/app/manifest.ts`, `src/app/robots.ts` |
| **Workspace Shell** | Sticky desktop sidebar, top bar, mobile `<dialog>` drawer, live region, toasts | `src/components/layout/{AppShell,Sidebar,Header,MobileNav,Footer,WorkspaceHydrator}.tsx` |
| **Discovery & Routing** | Fuse.js + intent synonym search, magic-byte & text classification | `src/features/search/search-tools.ts`, `src/features/file-detection/detect-file.ts` |
| **Registry & Loaders** | Single source of truth for 94 tools and module-scope `LAZY_TOOL_COMPONENTS` | `src/tools/registry/{index,catalog-part-1,catalog-part-2,catalog-part-3,loaders}.ts` |
| **Pure Processing Engines** | Framework-independent pure functions for each domain | `src/tools/*/*-engine.ts`, `src/features/workflows/workflow-engine.ts` |
| **Lazy Workspaces** | 11 domain workspace UIs mapped dynamically to tool IDs | `src/components/tools/workspaces/*Workspace.tsx` |
| **Persistence & State** | Zustand transient/hydrated store backed by Dexie.js IndexedDB & `localStorage` | `src/stores/useWorkspaceStore.ts`, `src/lib/storage/db.ts`, `src/lib/theme/theme-controller.ts` |

## 3. Data Flow & File Staging
1. Users drop files or paste payloads into `UniversalDropzone` (`src/components/file-upload/UniversalDropzone.tsx`).
2. `detectFileOrText()` inspects leading magic bytes (`%PDF-`, PNG, JPEG, WebP, GIF, AVIF, BMP, ICO, RIFF/WAVE, MP3/ID3, MP4/ISO BMFF, ZIP, SVG/XML) or text syntax (JSON, CSV/TSV, Markdown, HTML) strictly in memory.
3. Selecting a recommended tool calls `useWorkspaceStore.getState().stageDropPayload(files, text)` and navigates client-side to `/tools/[slug]`.
4. `ToolWorkspaceShell` captures staged inputs on mount, clears transient references via `clearDropPayload()`, records local history in IndexedDB (when enabled), and renders the matching `React.lazy` workspace component.

## 4. Local State & Persistence
- **IndexedDB (`nexus_workspace_db` via Dexie v1)**: Stores `favorites` (`toolId, addedAt`), `history` (`++id, toolId, usedAt`, capped at `siteConfig.limits.maxHistoryItems = 50` with 2-minute consecutive deduplication), `recentSearches`, and `workflows`.
- **`localStorage`**: Stores theme override (`nexus-color-scheme` -> `"light"` | `"dark"`, absent for `"system"`) and workspace preferences (`nexus-preferences-v1`).
- **Session Reset**: `/settings` triggers `clearAllLocalData()` to clear IndexedDB tables and reset preferences and theme state.

## 5. Progressive Web App & Offline Support
- `src/app/manifest.ts` serves `/manifest.webmanifest` (`display: "standalone"`).
- `WorkspaceHydrator` skips service worker registration on `localhost` / `127.0.0.1` / `[::1]` and unregisters any stale local `nexus-*` caches so local builds and dev restarts never serve stale chunk hashes. On non-localhost production deployments, it registers `/sw.js` (`CACHE_VERSION = "nexus-v2"`).
- `WorkspaceHydrator` also installs global `dragover` / `drop` file-navigation prevention and `ToolWorkspaceShell` wraps active workspaces in `WorkspaceErrorBoundary` alongside `React.Suspense`.
- `public/sw.js` uses `NetworkFirst` for same-origin navigation requests (with cache/root fallback) and `CacheFirst` for `/_next/static/` assets and `/icon.svg`.

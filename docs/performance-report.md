# NEXUS Performance Report

## 1. Optimization Architecture
- **Static & SSG Route Generation**: Next.js 16 (Turbopack) builds `118/118` routes statically (`/` homepage, `/explore`, `/favorites`, `/recent`, `/workflows`, `/settings`, `/privacy`, `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `12` category pages via `generateStaticParams`, and `94` individual tool pages via `generateStaticParams`).
- **Workspace Code Splitting (`src/tools/registry/loaders.ts`)**: All `11` workspace modules (`ImageWorkspace`, `PdfWorkspace`, `DeveloperWorkspace`, `TextWorkspace`, `DataWorkspace`, `DesignWorkspace`, `FilesWorkspace`, `UtilitiesWorkspace`, `BusinessWorkspace`, `SecurityWorkspace`, `MediaWorkspace`) are mapped through `React.lazy()` so heavy domain packages load only on demand when a user opens a matching tool.
- **Additional Dynamic Imports**: `qrcode`, `jszip`, `exceljs`, `svgo`, `dompurify`, `marked`, `js-yaml`, `sql-formatter`, `@uiw/react-codemirror`, and language grammar modes load lazily inside user-triggered paths or editor mounts.
- **Layout Paint & Rendering**:
  - Synchronous inline `THEME_FOUC_INIT_SCRIPT` avoids theme paint flashes and avoids duplicating `<meta name="color-scheme">` during React 19 hydration.
  - `.tool-card-item` applies `content-visibility: auto; contain-intrinsic-size: auto 156px;` in `src/app/globals.css` to skip off-screen layout/paint cost on long catalogs like `/explore`.
  - `Inter` and `JetBrains Mono` use `display: "swap"`.

## 2. Measured Production Build Metrics (`next build`)
Measured directly from `.next/static` and `.next/server/app/index.html` after the latest build:
- **Static page compilation**: Compiled in `912ms`; TypeScript check `1077ms`; generated `118/118` static pages in `462ms`.
- **Total `.next/static` directory**: `7.3 MiB` (`5.7 MiB` across all lazy chunks in `.next/static/chunks`).
- **Homepage (`/`) Initial Loaded Assets (Uncompressed On-Disk Sizes)**:
  - CSS: `46.0 KiB` (`1` stylesheet chunk)
  - JavaScript: `919.3 KiB` across `13` framework/shell chunks (`~5 KiB` to `~224 KiB` uncompressed)
  - SSR HTML document: `183,572 bytes`
- **Lazy-Isolated Heavy Chunks (Deferred From `/`)**: Largest domain chunks (`909 KiB`, `437 KiB`, `435 KiB`, `394 KiB`, `354 KiB` — housing `pdfjs-dist`, `pdf-lib`, `exceljs`, `recharts`, and CodeMirror) stay out of the `/` homepage script tag list and download only on tool routes requiring them.

## 3. Known Performance Constraints & Future Targets
- `TOOL_REGISTRY` metadata and `next/font` CSS are bundled for fast client-side Fuse.js search (`~94` tools). As the catalog grows toward `500+` tools, splitting `guide.steps`/`guide.faqs` from the client search index will shrink homepage payload growth linearly.
- Multi-page PDF rasterization (`pdf-to-images`, raster `pdf-compressor`) runs in chunks with explicit UI progress and `AbortController` cancellation hooks; moving heavy image/PDF transforms into dedicated Comlink Web Workers with `OffscreenCanvas` remains an open next optimization milestone.

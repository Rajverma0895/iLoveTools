# NEXUS Product & Engineering Roadmap

## 1. Delivered in v1.0
- Brandable core config (`src/config/site.ts`, `src/config/categories.ts`) and Light/Dark/System design system (`src/app/globals.css`, zero-FOUC theme init, native `<dialog>`).
- **94** genuinely implemented, verified tools across **12** categories, zero stub tools or duplicate alias entries.
- Contextual `UniversalDropzone` with magic-byte sniffing, pasted payload detection, and instant input staging into tool workspaces.
- Global `Cmd+K` / `/` Command Palette combining weighted Fuse.js search, intent synonyms, favorites/recent boosting, and workspace actions.
- Composable **Workflow Builder** (`/workflows`) with compatibility validation, Zod schema import/export, IndexedDB persistence, and `AbortController` cancellation.
- Full Vitest (`21/21`) and Playwright + `@axe-core/playwright` WCAG 2.2 AA (`10/10` desktop + mobile) test suite and production PWA shell.

## 2. Near-Term Engineering Enhancements (v1.1)
- **Dedicated Comlink Web Workers & `OffscreenCanvas`**: Move multi-megabyte image batch transforms, large dataset statistical profiling, and multi-page PDF rasterization off the UI main thread cleanly while preserving `AbortSignal` cancellation.
- **Registry Search Payload Split**: Separate `TOOL_REGISTRY` lightweight search summaries (`id`, `slug`, `name`, `shortDescription`, `keywords`, `category`) from heavy `guide` steps/FAQs so homepage HTML/JS remains flat even at `500+` tools.
- **Native Worker-Powered Video/Audio Transcoding (Opt-in WASM)**: Add lazy opt-in `ffmpeg.wasm` support strictly on media transcode tools for MP4/WebM/MP3 conversion beyond native `MediaRecorder`/`AudioContext` WAV encoding, while displaying clear payload download notice before fetching WASM (~25–30 MB).

## 3. Catalog Expansion Roadmap (Towards 500+ Utilities)
- **Image & Vector (`+40` tools)**: SVG-to-PNG batch rasterizer, sprite sheet builder, animated WebP/GIF frame editor, smart collage/grid builder, favicon previewer across OS surfaces.
- **PDF & Office (`+35` tools)**: PDF redaction overlay, form field filler, digital signature stamp canvas, DOCX/RTF text extractor, header/footer Bates numbering.
- **Developer, Crypto & Data (`+80` tools)**: OpenAPI/Swagger local viewer, GraphQL schema prettifier, AST inspector, AES-GCM local file encryption/decryption (`crypto.subtle`), Protobuf/Avro decoder, SQL-on-CSV via DuckDB-WASM (opt-in lazy WASM).
- **Accessibility & Localization**: Add interactive keyboard shortcut cheat sheet overlay, multi-locale formatting packs, and automated Lighthouse CI budgets in GitHub Actions.

# Product Requirements Document (PRD): NEXUS

> **Product Name:** NEXUS (configurable via centralized `src/config/site.ts`)  
> **Tagline:** One workspace. Hundreds of possibilities.  
> **Positioning:** A universal, privacy-first workspace for files, data, developers, creators, professionals, and everyday users.  
> **Version:** 1.0 (Initial Production Release + Scalable 500+ Tool Registry Architecture)

---

## 1. Product Vision & Strategic Goals

NEXUS is a local-first web utility platform designed like a focused desktop productivity tool rather than an ad-heavy SEO directory. Users arrive with a file, pasted payload, or task and reach a working result in seconds—without creating accounts, installing software, or uploading sensitive data to external servers.

### Core Product Pillars
1. **Universal Entry (File-First & Intent-First):** Dropping a file or pasting content anywhere on the Universal Dropzone inspects magic bytes / syntax locally, identifies the real format, and recommends exact tools immediately.
2. **Genuine Functionality Only:** Every listed tool performs real processing with honest output metrics, validation, error states, cancellation, and export—zero mock buttons or placeholder utilities.
3. **Privacy by Architecture:** Default 100% browser-local execution (Canvas, Web Audio, Web Crypto, PDF.js, pdf-lib, JSZip, PapaParse, Web Workers). No third-party analytics scripts, zero silent uploads, explicit per-tool `Local` / `Hybrid` / `Remote` badges.
4. **Search & Command Palette (`Cmd/Ctrl + K`):** Fuzzy search across names, synonyms, natural-language intents (`"make image smaller"`, `"json beautify"`, `"remove pdf pages"`), input/output formats, and executable workspace commands (theme switch, open favorites, clear history).
5. **Composable Workspace:** Batch multi-file execution, persistent local Favorites & Recent History (IndexedDB via Dexie.js), and a linear **Workflow Builder** chaining tool processors end-to-end.
6. **Scalable Pluggable Registry:** Built to scale seamlessly to 500+ tools through a strongly typed centralized registry (`src/tools/registry/`) with route-level & dependency-level code splitting.

---

## 2. Competitive Differentiation vs. Reference Audit (`jellykit.site`)

| Dimension | Reference (`jellykit.site`) Observation | NEXUS Requirement |
|---|---|---|
| Visual Identity | Neo-brutalist heavy outlines, diagonal striped drop card | Calm, refined workspace (Linear/Vercel/Raycast-inspired: subtle 1px borders, `#FAFAFA`/`#FFFFFF` light & `#111111`/`#171717` dark surfaces, restrained accent focus) |
| Navigation & Shortcuts | `Cmd+K` only; 404 on `/docs/` and `/faq/` | Cross-platform `Cmd+K` / `Ctrl+K` / `/`; collapsible desktop sidebar + accessible mobile navigation drawer + bottom quick bar; zero dead routes |
| Privacy Integrity | Claims zero trackers while network attempted Umami load | Zero third-party analytics/trackers; strict CSP; live Privacy & Browser Capabilities audit page |
| Tool Count Honesty | Hero `545` vs. sidebar sum `693`; Hash title mentions MD5 without output | Exact truthful counts directly derived from the canonical `ToolRegistry`; tool copy matches exact implemented capabilities |
| File Detection | Extension/drop routing | Real magic-byte signature detection (PNG, JPEG, WebP, GIF, AVIF, PDF, ZIP, MP3/WAV/OGG/MP4/WebM, SVG, JSON, CSV, XML) + contextual tool pills |
| Composition | Single-step tools only | Built-in **Batch Processor** + **Linear Workflow Builder** (chained execution with cancellation & ZIP export) |
| Theme Initialization | Settings claimed Light default, loaded Dark; risk of mismatch | Native `<meta name="color-scheme" content="light dark">` + synchronous FOUC-free script + 3-state System/Light/Dark setting |

---

## 3. Information Architecture & Core Routes

- `/` — **Home Workspace:** Compact header, focused hero (`Everything you need. One workspace.`), Universal Dropzone with instant file intelligence, Quick Actions / Frequently Used, Recent & Favorites summary, 12 Category discovery grid, Featured Utilities, clean Footer.
- `/explore` — **Explore All Tools:** Full filterable/sortable catalog (filter by category, input format, offline support, batch support; sort by Recommended, A–Z, Category).
- `/categories/[slug]` — **Category Workspaces:** 12 dedicated category pages with format filters, featured tools, and complete tool lists.
- `/tools/[slug]` — **Individual Tool Workspaces:** Specialized workspace pattern (Image, PDF, Developer/Code, Data, Text, Calculator/Business, Design, Security, Media, Files) + privacy badge + keyboard-accessible controls + related tools + genuine per-tool usage guide & FAQs.
- `/workflows` — **Workflow Builder:** Create, reorder, configure, validate compatibility, persist in IndexedDB, run with progress/cancellation, and export (single file or ZIP).
- `/recent` — **Recent Tools & Workspace History:** Locally persisted usage history with clear controls.
- `/favorites` — **Favorites:** Locally pinned tools synced with sidebar and search priority.
- `/settings` — **Settings:** Theme (`System`, `Light`, `Dark`), default image quality, default export format, privacy & storage controls, storage usage readout, clear history / reset preferences.
- `/privacy` — **About & Privacy Model:** Clear explanation of local execution, zero-upload guarantees, security safeguards, browser API capability inspector, and documentation links.
- `/sitemap.xml` & `/robots.txt` — Generated automatically from `ToolRegistry` and `CategoryRegistry`.

---

## 4. Target Tool Scope & Specialized Workspaces

### 4.1 12 Tool Categories
1. **Images (`images`)** — Image Compressor, Image Resizer, Image Cropper, Image Rotator & Flipper, Image Format Converter (PNG/JPG/WebP/AVIF), Image Metadata Viewer, Image Metadata Stripper, Color Picker / Eyedropper, Image Palette Extractor, Image Base64 Converter, Image Blur & Filters, Image Watermark, Image Border Generator, Image Before/After Comparison.
2. **PDF (`pdf`)** — PDF Merge (with drag-and-drop reordering), PDF Split & Extract Pages, PDF Page Rotator, PDF Page Deleter, PDF Page Organizer, PDF to Images (PNG/JPG/WebP), Images to PDF, PDF Compressor (stream/re-render optimization with honest limitations), PDF Metadata Viewer & Editor, PDF to Text (text-layer extraction, no fake OCR claims), PDF Watermark, PDF Page Numbering, PDF Previewer.
3. **Developer (`developer`)** — JSON Formatter / Validator / Minifier, JSON Diff & Compare, JSON ↔ CSV, JSON ↔ YAML, XML Formatter & Validator, HTML/CSS/JS Formatters, SQL Formatter & Minifier, Markdown Previewer, Regex Tester & Explainer, Base64 Encoder/Decoder, URL Encoder/Decoder, HTML Entity Encoder/Decoder, JWT Inspector (explicitly warns decoding ≠ signature verification), UUID & ULID Generator, Hash Generator (SHA-1/256/384/512 via Web Crypto + CRC32), Unix Timestamp Converter, Cron Expression Builder/Explainer, Number Base Converter, Slug Generator.
4. **Text (`text`)** — Word, Character, Line, Sentence & Reading Time Counter, Case Converter, Text Cleaner & Whitespace Normalizer, Remove Duplicate Lines, Sort Lines, Reverse Text, Find & Replace (regex-capable), Text Diff Viewer, Markdown Editor & Live Preview (sanitized), HTML to Text / Text to HTML, Unicode Inspector, Text Repeater, Lorem Ipsum Generator.
5. **Data (`data`)** — CSV Viewer & Studio, CSV Editor, CSV Formatter, JSON Tree Viewer & Editor, XML Viewer, Data Deduplicator / Sorter / Filter, Dataset Statistics & Column Analyzer, CSV Diff/Compare, Spreadsheet (XLSX/CSV) Preview & Export, Interactive Data Chart Generator.
6. **Design (`design`)** — Color Picker & Converter (HEX/RGB/HSL/OKLCH), Gradient Generator & CSS Exporter, Palette Generator (Tints/Shades/Harmonies), WCAG 2.2 Contrast Analyzer, Box Shadow Generator, Border Radius Generator, CSS Unit Converter, CSS Grid & Flexbox Playground, Design Token Generator, SVG Previewer & Safe Optimizer, Favicon Generator, Color Blindness Simulator.
7. **Files (`files`)** — File Type Magic-Byte Detector, File Size & Storage Calculator, File Metadata Inspector, MIME Type Lookup, ZIP Creator (with folder/compression presets), ZIP Extractor & Archive Inspector (with decompression-bomb caps), File Checksum (SHA-256/512/CRC32), File Byte Comparison, Batch File Renamer (ZIP export), Binary Hex Previewer, Data URI Generator & Decoder.
8. **Everyday Utilities (`utilities`)** — Scientific & Basic Calculator, Percentage & Percentage Change Calculator, Unit Converter (Length, Weight, Temperature, Area, Volume, Speed, Time, Data), Date Difference & Age Calculator, BMI Calculator, Loan / EMI Calculator, Compound & Simple Interest Calculator, QR Code Generator (SVG/PNG export).
9. **Business (`business`)** — Invoice Generator (INR/USD/EUR + GST/Tax support + Print/PDF export), Receipt & Quotation Generator, Profit / Margin / Markup Calculator, GST Calculator (CGST/SGST/IGST breakdown, labeled informational), Discount Calculator, Break-Even Calculator, Salary / Commission Calculator, ROI & CAGR Calculator, Depreciation Calculator.
10. **Social Media (`social`)** — Social Image Resizer & Profile Cropper (configurable presets), Open Graph Image Generator, Social Card Previewer, Post Text Formatter & Character Limit Checker, Hashtag Organizer, UTM Campaign URL Builder, Bio Formatter.
11. **Security & Privacy (`security`)** — Cryptographic Password & Passphrase Generator (`crypto.getRandomValues`), Password Strength & Crack-Time Estimator (honest heuristic caveats), Random Token / Secret Key Generator, HMAC Generator (Web Crypto), CSP Header Builder, Security Header Checker (client-side parser/evaluator with clear limits), Text Redaction / PII Masker, Entropy Calculator, Random Number Generator.
12. **Audio & Video (`media`)** — Audio Metadata & Waveform Viewer, Audio Trimmer (WAV export via Web Audio), Audio Volume Normalizer & Speed Controller, Audio Recorder (MediaRecorder with explicit permission prompt), Video Metadata & Format Inspector, Video Thumbnail & Frame Extractor, Video Playback Speed Previewer, GIF Frame Extractor & Info, Media Duration Calculator.

---

## 5. Non-Functional Requirements

### 5.1 Accessibility (WCAG 2.2 AA)
- Native `<dialog>` for modals, command palette, and mobile navigation drawer; `aria-labelledby` / `aria-label` on all controls; skip-to-content link; single `<h1>` and `<main>` per page; sequential headings.
- Contrast ratios ≥ `4.5:1` for normal text and ≥ `3:1` for large text, borders, icons, and focus indicators; support `@media (forced-colors: active)` and `prefers-reduced-motion: reduce`.
- Automated verification via `@axe-core/playwright` across primary routes and representative tools.

### 5.2 Performance Budgets
- Initial homepage JS payload kept lightweight by strict dynamic imports (`next/dynamic` / `React.lazy`) for every tool component and heavy processing dependency (`pdfjs-dist`, `pdf-lib`, `jszip`, `papaparse`, `exceljs`, `@codemirror/*`, `recharts`).
- CPU-heavy processing (> 250ms heuristic) runs in Web Workers or yields cleanly via `scheduler.yield()` fallback without freezing UI.
- Memory hygiene: deterministic `URL.revokeObjectURL()` cleanup and bounded batch concurrency (`navigator.hardwareConcurrency` clamped 2–4).

### 5.3 Security & Privacy
- Strict CSP (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `script-src 'self' 'unsafe-inline'` only as required by Next.js/inline FOUC script or strict nonce/hash where compatible).
- Safe HTML/SVG/Markdown sanitization via `dompurify`; never `eval()` / `new Function()` on user inputs; archive extraction caps (max file count & decompressed byte limits to guard against zip bombs).
- Honest badges and disclaimers on every tool (`Local` vs. `Hybrid`, decoding vs. verification, simplified tax estimates).

### 5.4 PWA & Offline Support
- Valid `manifest.webmanifest`, generated SVG/PNG app icons, Service Worker (`sw.js`) caching static app shell and previously visited/local tool chunks with clean update detection and accurate offline indicator (`navigator.onLine`).

### 5.5 Release Milestones
- **Stage 0:** Reference audit & PRD (`docs/reference-audit.md`, `docs/product-requirements.md`)
- **Stage 1:** Next.js App Router + TypeScript strict + Tailwind v4 + Design System + Theme/FOUC prevention
- **Stage 2:** Shell (Collapsible Sidebar, Mobile Drawer + Bottom Nav), Search/Command Palette, Category Pages, Tool Routes, IndexedDB Favorites/History/Settings
- **Stage 3–4:** Complete, genuinely working, unit-tested tools across all 12 categories (aiming for 75+ distinct, fully functional, thoroughly tested utilities—zero placeholders!)
- **Stage 5:** Universal Dropzone with magic-byte detection, contextual tool recommendations, multi-file Batch Queue & ZIP export
- **Stage 6:** Linear Workflow Builder (compatible pipeline validation, persistence, progress, cancellation, export)
- **Stage 7:** Accessibility audit (axe-core), Performance optimization, PWA/Offline, SEO (sitemap, robots, JSON-LD, unique per-tool docs), Security review, Playwright E2E suite, Live browser verification & complete `docs/` suite.

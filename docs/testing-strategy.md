# NEXUS Testing Strategy & Observed Results

## 1. Multi-Tier Verification Pyramid

| Tier | Tooling | Scope | Current Status |
| :--- | :--- | :--- | :--- |
| **Static Types** | `tsc --noEmit` (`npm run typecheck`) | Strict TypeScript across `src/` & `tests/` | `0` errors |
| **Linting** | ESLint 10 + `eslint-config-next` (`npm run lint`) | React 19 hook rules, Next.js best practices | `0` errors (`2` warnings in `DesignWorkspace.tsx` for dynamic `data:image/svg+xml` `<img>` previews) |
| **Unit & Integration** | Vitest 5.1.2 + React Testing Library + `fake-indexeddb` (`npm run test`) | Registry integrity, workflow pipelines, processing engines, UI components | `4/4` test files, `21/21` tests passing |
| **E2E & Accessibility** | Playwright 1.65.1 + `@axe-core/playwright` (`npm run test:e2e`) | Real Chromium desktop + Pixel 7 mobile workflows, downloads, hydration, WCAG 2.2 AA | `12/12` tests passing across `chromium` + `mobile-chrome` |

## 2. Unit & Component Coverage (`vitest run`)
- **`src/tools/registry/registry.test.ts` (`5` tests)**: Validates ID/slug uniqueness, loader registration for all `94` tools, zero dangling `relatedIds`, category sum accuracy, natural-language query matching (`searchTools`), and magic-byte routing (`detectSignatureFromBytes`).
- **`src/features/workflows/workflow.test.ts` (`2` tests)**: Validates incompatible pipeline rejection (`image -> pdf-merge`), Zod workflow schema validation, and end-to-end multi-step CSV-to-formatted-JSON pipeline execution with `AbortController`.
- **`src/tools/engines.test.ts` (`9` tests)**: Tests quantized palette extraction, multi-page PDF generation/merge/split/page numbers/reordering/watermarking/metadata roundtrips, JSON/YAML/SQL/Regex/Base/Cron engines, text stats/dedupe/Unicode inspection, CSV/JSON/statistics/cleaner engines, WCAG contrast & SVGO optimization, CRC32/Web Crypto checksums/ZIP creation & bomb inspection, recursive-descent math/BMI/loan EMI/date diff, GST/invoice/depreciation/break-even calculators, UTM builder/hashtag organizer, CSPRNG passwords/entropy/redaction/security header audit, and WAV PCM RIFF blob encoding.
- **`src/components/components.test.tsx` (`5` tests)**: Tests IndexedDB/Zustand persistence + full wipe, Command Palette natural-language routing, `UniversalDropzone` PDF `%PDF-` signature detection, `DeveloperWorkspace` JSON validation alert & file upload recovery, and live `TextWorkspace` word/unique-word metrics.

## 3. End-to-End & Accessibility Coverage (`tests/e2e/nexus.spec.ts`)
Executed against the production `next start -p 3100` server across both `chromium` (`Desktop Chrome`) and `mobile-chrome` (`Pixel 7`):
1. **WCAG 2.2 AA (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) & Overflow Audit**: Scans `/`, `/explore`, `/categories/images`, `/tools/image-compressor`, `/tools/json-formatter`, `/workflows`, `/privacy`, `/settings` in Light mode, plus Dark theme verification on `/`, `/tools/image-compressor`, and `/tools/csv-viewer` (`scrollWidth - clientWidth <= 1px`, `0` violations).
2. **Command Palette -> Image Compressor -> WebP Download**: Searches `"make image smaller"`, compresses a generated `240x240` PNG to WebP, and verifies downloaded `RIFF`/`WEBP` magic header bytes.
3. **PDF Merge Reorder -> Output PDF Inspection**: Generates two multi-page PDFs with `pdf-lib`, reorders them in queue, merges, and verifies `getPageCount() === 3` and page widths `[600, 400, 400]` on the downloaded PDF.
4. **PDF Page Organizer Staging -> Rotate/Reorder -> Output PDF Inspection**: Stages a multi-page PDF from the Homepage `UniversalDropzone` into `/tools/pdf-page-organizer`, waits for rendered thumbnails, rotates Page 1 (`90°`), moves Page 2 earlier, exports `staged-organized.pdf` with zero page reload and zero localhost service worker registrations, and verifies page count, dimensions, and rotation angle with `pdf-lib`.
5. **Live Workspace Functional Flows**: Exercises JSON Formatter minify/invalid alert, Word Counter, QR Code SVG + PNG downloads (verified `<svg` and PNG `\x89PNG` header), CSV Viewer file upload & live search filtering, Password Generator passphrase/new triggers, and Invoice Generator line item addition & JSON export.
6. **Workflows, Persistence, Wipe & 404**: Verifies Mobile Drawer open/Esc, runs CSV -> JSON workflow & parses downloaded JSON output, verifies IndexedDB Favorites & Recent History persistence across navigations, verifies Dark theme reload persistence (`meta[name="color-scheme"]`), executes Erase All Local Data confirmation dialog, and verifies HTTP 404 rendering without React hydration errors.

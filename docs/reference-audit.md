# Reference Product Audit: JellyKit (`https://jellykit.site/`)

> **Audit Date:** 2026-11-30  
> **Target Audited:** `https://jellykit.site/`  
> **Scope & Epistemic Rule:** This audit records only directly observed UI structure, copy, behaviors, network observations, and failures captured during live browser inspection at desktop (`1440×900`) and mobile (`375×812`) viewports. Areas not exercised (such as uploading binary sample files into file-only tools) are explicitly labeled as untested.

---

## 1. Executive Summary

JellyKit is a browser-based multi-utility workspace advertising **545 tools** across **12 categories** with a local-processing privacy positioning ("runs in your browser", "0 uploads"). Its distinguishing UX strengths are:

1. A persistent, desktop-first collapsible category sidebar paired with a top utility strip (`Cmd+K` search, `Cmd+O` file open, `Cmd+V` paste, local processing indicator, theme toggle, settings).
2. A prominent homepage **Universal Drop** zone designed to accept a user's file or pasted content first and route them to relevant tools.
3. Clean, fast interactive workspaces for text/data/calculator tools (e.g., JSON Formatter, Word Counter, Color Picker, QR Code Generator, Compound Interest, Hash Generator, Password Generator, Invoice Generator) paired with consistent SEO documentation and FAQs below the fold.

At the same time, the audit uncovered several usability, engineering, and product-trust gaps that NEXUS can significantly improve upon:

- **Visual & brand clarity:** High-contrast neo-brutalist styling with diagonal stripes and heavy borders feels expressive, whereas a refined editorial workspace (Linear/Vercel/Raycast-inspired restraint, subtle hairlines, calm whitespace) reduces cognitive fatigue during prolonged tool usage.
- **Count & copy inconsistencies:** Hero/search state `545` tools, while sidebar category badges sum to `693` due to cross-category duplication without clarifying why. `Hash Generator` titles/FAQs advertise `"MD5 or SHA-256"` while the actual Web Crypto output provides `SHA-256`, `SHA-384`, `SHA-512`, and `SHA-1` (no MD5). `/settings/` states `"Light is the default"` while an unconfigured load rendered dark mode.
- **Broken / missing standalone routes & hydration defect:** `/docs/` and `/faq/` returned HTTP `404`. Visiting a non-existent tool URL (`/tools/nonexistent-tool-xyz/`) logged `Uncaught Error: Minified React error #418` (hydration mismatch) in the console.
- **Privacy messaging vs. network observation:** While local tools claim zero analytics/trackers, browser network inspection observed an aborted request toward `https://umami-one-swart-39.vercel.app/script.js`, creating a potential trust discrepancy.
- **Initial hydration flash on tool routes:** Tool pages briefly display a `"Loading tool…"` placeholder over the static SEO shell while hydrating client bundles.
- **No multi-step workflow composition:** Tools operate as isolated single-step utilities rather than composable pipelines.

---

## 2. Homepage & Global Navigation Observations

### 2.1 Desktop Layout (`1440×900`)
- **Left Fixed Sidebar (`complementary "Main navigation"`)**:
  - Brand mark + `Jellykit` wordmark + `Collapse sidebar` toggle.
  - Global search button (`Search everything ⌘K`).
  - Workspace links: `Home`, `Recent`, `Favorites` (with dynamic count badge and nested favorited tools list).
  - `Tools` section listing 12 categories with counts and `Expand <Category>` toggles (revealing 3 featured tools + `All <N> →`).
  - Footer links pinned at bottom: `Buy me a coffee` (external), `Contact`, `Privacy`, `Settings`.
- **Top Utility Bar**:
  - Active view label (`Dashboard`), keyboard shortcut hints (`⌘K search`, `⌘O open a file`, `⌘V paste`), clickable `Local` modal trigger, Theme toggle button, and `Settings` link.
- **Hero & Universal Drop**:
  - Left column: status pill, H1 (`Everything you need. Right in your browser.`), value proposition copy, CTAs, and 3-metric strip (`545 Tools`, `12 Categories`, `0 Uploads`).
  - Right column: Yellow diagonal-striped `Universal drop` zone advertising 10 supported kinds (`Image`, `PDF`, `CSV`, `JSON`, `ZIP`, `Text`, `Audio`, `Video`, `SVG`, `Font`), `Choose file`, `Paste ⌘V`, and local-execution caption.
- **Content Hierarchy**:
  1. `Quick actions` (12 top-level shortcut tiles).
  2. `Your workspace` (`Recent files` + `Your tools` / favorites empty state).
  3. `Curated · Most used` (editorial numbered `01`–`16` list explicitly stating usage is not tracked).
  4. `Browse 545 tools` (12 category summary tiles).
  5. Category showcase bands (`01 Images` through `11 Media`, plus `12 Privacy`), each showing featured cards, additional tools, and an `All <N> <Category> tools` link.
  6. Footer with attribution, contact, and links to all 12 categories.

### 2.2 Mobile Layout (`375×812`)
- Desktop sidebar collapses out of view.
- Replaced by a compact top header (`Jellykit` logo, `Local` pill, external support icon, contact icon) and a persistent **5-slot bottom navigation bar** (`Home`, `Browse`, prominent `Search`, `Recent`, `Settings`).
- Hero stacks vertically; the `Paste ⌘V` button is omitted on mobile inside the drop card, leaving `Choose file`.
- A horizontally scrollable category chip strip is provided, and certain tool lists (e.g., Text) use horizontal scroll strips.

---

## 3. Observed Category Breakdown

| Category | Sidebar Badge Count | Verified Category Route? | Notes |
|---|---:|---|---|
| Developer | 134 | Observed in nav/search | JSON/hash/code/dev utilities |
| Images | 99 | Yes (`/images/`) | Verified filter chips (`Works with Image 88`, `SVG 5`, `PDF 2`), sort dropdown (`Recommended`, `Popular`, `Recently used`, `A–Z`) |
| Utilities | 90 | Observed in nav/search | QR generator, calculators, converters |
| Text | 68 | Observed in nav/search | Word counter, formatters, counters |
| PDF | 60 | Observed in nav/search | Merge, split, compress, extract |
| Design | 45 | Observed in nav/search | Color tools, CSS generators |
| Media | 41 | Yes (`/media/`) | Audio/video inspectors, trimmers |
| Data | 38 | Observed in nav/search | JSON/CSV studios, formatters |
| Security | 36 | Observed in nav/search | Password generator, hashes, redaction |
| Social | 33 | Observed in nav/search | Social sizing, UTM/OG utilities |
| Business | 32 | Observed in nav/search | Invoice generator, financial tools |
| Files | 17 | Observed in nav/search | ZIP creator/extractor, file utilities |

*Note:* Badge counts sum to `693` vs. `545` claimed unique tools because cross-cutting tools (such as `PDF to Images`) appear under multiple categories.

---

## 4. Search, Shortcuts, Theme & Local State

### 4.1 Search (`Cmd+K` Command Palette)
- **Trigger behavior:** `Meta+K` (`Cmd+K`) opened the Command Palette modal on macOS. Pressing `/` or `Ctrl+K` did not trigger the modal in the tested macOS browser session.
- **Empty state:** Lists all 12 categories with descriptions, `Esc` dismiss hint, `↑↓ navigate ↵ open` keyboard legend, and `545 tools · runs locally`.
- **Observed query results:**
  - `"compress"` → 11 results (`Compress PDF`, `Compress Video`, `Image Compressor`, `Batch Compressor`, `Batch Image Processor`, `ZIP Creator`, SQL/JSON/HTML/CSS minifiers, `IPv6 Calculator`).
  - `"json"` → 25 results (`JSON Studio`, `JSON Formatter`, `JSON Validator`, `JSON Viewer`, schema/diff/CSV/YAML/JSONPath/TS/SQL tools, plus tangential matches).
  - `"pdf"` → 63 results (`PDF Studio`, `PDF Viewer`, `PDF Annotator`, metadata/size/structure tools, `Merge PDF`, `Split PDF`, `Compress PDF`, `Sign PDF`, `Redact PDF`, etc.).
- **Inferred ranking signals:** Title/slug relevance, keyword synonyms (e.g., matching `"minify"` for `"compress"`), and pinned/recent priority.

### 4.2 Theme & Settings (`/settings/`, `/privacy/`, `/favorites/`, `/recent/`)
- **Theme:** Header button toggles Light/Dark; `/settings/` exposes `Light`, `Dark`, and `System`. Default copy states Light, though the browser initially rendered Dark (likely matching OS preference).
- **Local Persistence:**
  - Starring `Invoice Generator` (`Add to favorites`) persisted immediately across `/favorites/` and the sidebar (`Favorites 1` with nested link).
  - `/settings/` offers toggles for `Recent files` (`On`/`Clear`), `Keep copies of recent files` (`Off` default, capped at 25 MB), `Sidebar` state, `Recently used tools` clear button, a live storage meter (`3.9 KB used`), and `Erase all local data`.
- **Privacy Modal & `/privacy/`:** Clicking the `Local` pill opens a modal explaining browser-local execution. `/privacy/` documents ArrayBuffer/Blob processing, WebAssembly, Canvas, Web Workers, SVG/Markdown sanitization, offline caching, and displays a live `Browser capabilities` diagnostics check.

---

## 5. Individual Tool Audits (14 Inspected Pages)

All inspected tool routes shared a shell containing: breadcrumb (`Home · Category · Tool`), `H1`, Favorite toggle button, `Related` popover button, `Local` modal trigger, bottom status bar, 3-step `How to` guide, keyword pills, 5–6 FAQ items, and 6 `Related tools` links.

| # | Tool Name & Route | Category | Purpose | Inputs Observed | Configuration Controls | Outputs & Export | Validation / Error Handling | Verification Status |
|---|---|---|---|---|---|---|---|---|
| 1 | **Image Compressor** `/tools/image-compress/` | Images | Reduce image file size with preview | Drag/drop, `Choose file`, `Paste ⌘V` (JPEG, PNG, WebP, AVIF) | Appears after file upload | Preview & download post-load | Untested with binary upload | Hydrated drop UI verified; binary compression **untested** |
| 2 | **Merge PDF** `/tools/pdf-merge/` | PDF | Combine multiple PDFs & reorder | Multi-file drop, `Choose files`/`Add PDFs`, `Paste ⌘V` | `Add PDFs`, `Merge`, drag-to-reorder & page ranges (post-load) | Merged PDF download | Untested with binary upload | Hydrated UI verified; merge execution **untested** |
| 3 | **Split PDF** `/tools/pdf-split/` | PDF | Split or extract PDF pages | Single-file drop, `Choose file`, `Paste ⌘V` | Mode selection post-load | Split PDF(s) download | Untested with binary upload | Hydrated UI verified; split execution **untested** |
| 4 | **JSON Formatter** `/tools/json-formatter/` | Data | Format, validate, inspect, convert JSON | Code textarea + `Open` file button | Mode tabs (`Raw`, `Tree`, `Table`, `Schema`, `YAML`, `CSV`), indentation (`2 spaces`, `4 spaces`, `Tab`), sort keys, JSON Lines, `Beautify`, `Minify` | Formatted JSON / converted view + `Copy`, `Export` | **Tested:** invalid `{"a": 1,` immediately pinpointed `Line 1, column 9` with `Go to error` + status bar indicator | **Verified functional** |
| 5 | **CSV Studio** `/tools/csv-studio/` | Data | Profile, filter, sort, clean, convert CSV/TSV | Drop zone, `Choose file`, `Paste ⌘V` | Auto delimiter/type/missing/duplicate detection + studio controls post-load | Export post-load | Untested with CSV upload | Hydrated UI verified; file execution **untested** |
| 6 | **Word Counter** `/tools/word-counter/` | Text | Real-time text & readability stats | `Text to analyze` textarea, `Open file`, `Clear` | Editable `Reading speed (words per minute)` defaulting to `238` | Live counts (words, chars w/ & w/o spaces, sentences, paragraphs, lines, unique words, UTF-8 bytes), readability metrics, word frequency bars | Live reactive state; empty state cleanly zeroed | **Verified functional** (tested with multi-sentence input) |
| 7 | **Color Picker** `/tools/color-tools/` | Design | Convert colors & generate harmonies/scales | Sliders/inputs for Hue, Saturation, Lightness, Alpha + color pickers | Tabs (`Convert`, `Harmonies`, `Scale`, `Palette generator`), `Random` button | `HEX`, `RGB`, `HSL`, `HSV`, `CSS var` + `Tints` & `Shades` strips | Bounded numeric/color inputs | **Verified functional** |
| 8 | **QR Code Generator** `/tools/qr-generator/` | Utilities | Generate customizable QR codes | `Type` selector (`Link`, `Text`, `Wi-Fi`, `Email`, `Phone`, `SMS`, `Contact`, `Location`), payload fields | Error correction (`L/M/Q/H`), FG/BG colors, `Quiet zone` (`4 modules`), `PNG size` (`528px`), `Round dots` | Live QR preview, `Copy content`, `SVG`, `PNG` download, version/module/byte status bar | **Tested:** entering `https://example.com` updated preview & reported `Version 2 · 25×25 modules · 19 bytes` | **Verified functional** |
| 9 | **Compound Interest** `/tools/compound-interest/` | Utilities | Project compound investment growth | `Starting amount`, `Annual interest rate %`, `Years`, `Monthly contribution` | Compounding frequency (`Yearly`, `Quarterly`, `Monthly`, `Daily`) | KPI summary (`Final balance`, multiplier, `Total contributed`, `Interest earned`) + 20-year breakdown table | **Tested:** live recalculation verified (`144,572.72` final balance on `58,000.00` contributed) | **Verified functional** |
| 10 | **Hash Generator** `/tools/hash-generator/` | Developer | Compute Web Crypto digests | `Text` / `Files` tabs, text input | `Hex`/`Base64`, `Uppercase`, `HMAC` toggle | Live `SHA-256`, `SHA-384`, `SHA-512`, `SHA-1 (legacy)` + byte count status bar | **Tested:** `jellykit-audit` hashed live (`14 bytes (UTF-8)`). *Discrepancy:* title/FAQ mentions MD5, not present in output | **Verified functional** (copy discrepancy noted) |
| 11 | **Password Generator** `/tools/password-generator/` | Security | Generate cryptographic passwords/keys | Config controls | Mode tabs (`Password`, `Passphrase`, `Random string`, `Secret key`), `Length` (default `20`), charset toggles, `Avoid look-alikes`, batch count, `New` | Primary password + entropy/strength readout (`Excellent · 130 bits of entropy`), batch list + `Copy all` | Guarded controls | **Verified functional** |
| 12 | **Audio Inspector** `/tools/audio-inspector/` | Media | Inspect audio metadata & waveform | Drop zone, `Choose file`, `Paste ⌘V` | Appears post-load | Metadata & waveform post-load | Untested with audio upload | Hydrated drop UI verified; audio decoding **untested** |
| 13 | **Invoice Generator** `/tools/invoice-generator/` | Business | Create itemized invoices & print/PDF | Metadata, `From`/`Bill to`, dynamic line items, tax/discount/shipping, notes/terms | `New`, `Print`, `PDF`, `Preview`/`Document` toggle, 16 currencies, `Letter`/`A4` | Live formatted total (`3 items · total US$3,775.80`), browser draft persistence, print & PDF export | Structured numeric fields | **Verified functional** |
| 14 | **ZIP Creator** `/tools/zip-create/` | Files | Create & extract ZIP archives | `Extract`/`Create` tabs, `Add files`, `Add folder`, drag-and-drop | `Archive name`, `Compression` (`Store`, `Fast`, `Balanced`, `Smallest`) | `Create ZIP` button + `0 files · 0 B` status bar | Untested with file upload | Hydrated UI verified; archiving **untested** |

---

## 6. Observed Errors, Gaps & Opportunities for NEXUS

1. **Broken Documentation Routes:** `/docs/` and `/faq/` returned HTTP `404`. NEXUS should provide real `/about` (Privacy & Architecture), `/privacy`, and rich inline per-tool guidance with zero dead navigation links.
2. **React Hydration Mismatch (`#418`) on 404 Route:** Observed in console on `/tools/nonexistent-tool-xyz/`. NEXUS must render deterministic SSR/SSG markup and theme state without hydration mismatches.
3. **Aborted Prefetch & Third-Party Analytics Signal:** Network trace showed an aborted request to `umami-one-swart-39.vercel.app/script.js` despite strict "no analytics" copy. NEXUS must enforce **zero third-party tracking scripts** and strict CSP so "100% local & private" is verifiably true.
4. **Cross-Platform Shortcut Support:** Only `Cmd+K` worked on macOS (`Ctrl+K` and `/` did not trigger search). NEXUS should bind `Cmd+K` and `Ctrl+K` cleanly across platforms (plus `/` when not typing in an input).
5. **Contextual File Intelligence & Multi-Tool Pipelines:** JellyKit's Universal Drop routes a file to one suggested tool; NEXUS can go further by inspecting actual **file magic bytes**, extracting safe local metadata immediately on drop, displaying tailored multi-tool recommendations, supporting **batch queues with ZIP export**, and offering a **Workflow Builder** to chain operations (e.g., Resize → Compress → Convert to WebP → Strip Metadata → ZIP).
6. **Calm, High-Density Workspace Polish:** Replacing neo-brutalist yellow diagonal stripes and `"Loading tool…"` flashes with Linear/Vercel-inspired crisp borders, smooth skeleton-free or fast-chunk transitions, real WCAG 2.2 AA contrast tokens, and tailored workspaces (before/after image slider, PDF thumbnail reordering, CodeMirror editor, sortable/filterable data grid) will deliver a noticeably more refined professional toolset.

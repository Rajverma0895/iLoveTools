# NEXUS Privacy Model

## 1. Core Commitments
NEXUS processes user files and payloads locally in browser memory by default:
- **Zero telemetry / analytics scripts**: `src/app/layout.tsx` and the application codebase embed no third-party analytics, crash-reporting beacons, or ad trackers.
- **Zero silent file uploads**: All 11 lazy tool workspaces and `UniversalDropzone` operate strictly on in-memory `File`, `Blob`, `ArrayBuffer`, Canvas, Web Audio, PDF.js/`pdf-lib`, and Web Crypto objects.
- **Transparent Classification (`ToolPrivacyInfo`)**: Every registered tool displays a clickable status badge (`Local Processing` vs `Hybrid Processing`) opening `PrivacyModal` with its exact behavior and limitations.

## 2. Classification Matrix Across 94 Tools

| Mode | Count | Behavior | Tools |
| :--- | :---: | :--- | :--- |
| **`local`** | 93 | 100% browser execution; works offline once cached | All Images, PDF, Developer, Text, Data, Design, Files, Business, Social, Security, Media, and 7/8 Utilities tools |
| **`hybrid`** | 1 | Offline-capable via embedded reference table; outbound read-only fetch only on explicit user button click | `currency-bmi-calculator` (`Fetch Live ECB Rates` calls `https://api.frankfurter.app/latest?from=...`) |
| **`remote`** | 0 | None | — |

## 3. Browser Storage Inventory
NEXUS stores no server-side sessions or tracking cookies. Local persistence stays confined to the user's origin:
- **IndexedDB (`nexus_workspace_db`)**: `favorites`, `history` (recent tools, toggleable via `trackHistory` in `/settings`, capped at 50 entries), `recentSearches`, and `workflows`.
- **`localStorage`**: `nexus-color-scheme` (`"light"` | `"dark"`) and `nexus-preferences-v1` (UI defaults such as image quality, PDF page size, sidebar state, history tracking toggle).
- **Cache Storage (`nexus-v1`)**: Production service worker (`public/sw.js`) caches static app shell HTML and hashed JS/CSS assets for offline resilience; uploaded user files are never written to Service Worker cache.

## 4. User Controls & Browser Diagnostics
- `/settings` lets users disable recent history tracking (`trackHistory`), export or reset preferences, clear recent history, or execute **Erase All Local Data** (`clearAllLocalData()` in `src/stores/useWorkspaceStore.ts`).
- `/privacy` includes real-time offline/online state monitoring and a client capability check table reporting live browser support for Web Crypto (`crypto.subtle` + `getRandomValues`), IndexedDB, Web Audio (`AudioContext`), Canvas/`createImageBitmap`, Web Workers, and Service Workers.

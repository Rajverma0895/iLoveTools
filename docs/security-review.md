# NEXUS Security Review

## 1. Security Posture Summary
NEXUS is engineered with local browser isolation, strict HTML/SVG sanitization, zero `eval()` / `new Function()` usage, ZIP bomb boundaries, hardened HTTP response headers, and Zod validation on imported workflows.

## 2. Content Security Policy & HTTP Headers (`next.config.ts`)
Applied across all routes (`source: "/(.*)"`):
- **`Content-Security-Policy`**:
  - `default-src 'self'`
  - `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'` in production (`'unsafe-eval'` added strictly when `NODE_ENV !== "production"` for Next.js development callstack inspection; `'unsafe-inline'` retained for Next.js App Router runtime and the synchronous FOUC theme script in `src/app/layout.tsx`)
  - `style-src 'self' 'unsafe-inline'`
  - `img-src 'self' blob: data:` & `media-src 'self' blob: data:`
  - `font-src 'self' data:`
  - `worker-src 'self' blob:`
  - `connect-src 'self' blob: data: https://api.frankfurter.app`
  - `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`
- **Additional Headers**:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), geolocation=(), microphone=(self)` (`microphone=(self)` supports the opt-in Audio Recorder tool)
  - `Cross-Origin-Opener-Policy: same-origin`
- **`/sw.js`**: Served with `Cache-Control: no-cache, no-store, must-revalidate` so service worker updates propagate immediately.

## 3. Code & Injection Safeguards
- **HTML & Markdown Sanitization (`src/lib/security/sanitize.ts`)**: `sanitizeHtmlToString()` strips disallowed tags/attributes using DOMPurify (`ALLOW_ARIA_ATTR: false`, `ALLOW_DATA_ATTR: false`, `KEEP_CONTENT: false`, `ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|#)/i`), and `safelyInjectHtml()` prefers the browser Sanitizer `Element.setHTML()` API when available before falling back to DOMPurify-cleaned markup.
- **SVG Sanitization (`sanitizeSvgToString`)**: Explicitly forbids `script`, `foreignObject`, `iframe`, `object`, `embed`, inline event handlers (`onload`, `onerror`, `onclick`, `onmouseover`, `onfocus`, `onblur`), `href`, and `xlink:href`.
- **Safe Expression Evaluation (`src/tools/utilities/utilities-engine.ts`)**: `evaluateMathExpression()` parses arithmetic, exponents, and math functions via a hand-written recursive-descent parser—zero `eval()` or `new Function()`.
- **Workflow Import Validation (`src/features/workflows/workflow-engine.ts`)**: Imported `.json` workflows are validated strictly against `SerializedWorkflowSchema` (Zod) before loading steps into state.

## 4. File & Cryptography Controls
- **Path Traversal & ZIP Bomb Mitigation (`src/tools/files/files-engine.ts`)**:
  - `createZipArchive()` strips leading `/` and `../` path segments.
  - `inspectZipArchive()` rejects/flags archives exceeding `siteConfig.limits.maxZipExtractEntries` (`500` entries) or `siteConfig.limits.maxZipExtractMb` (`200 MB` uncompressed).
- **Cryptographic Primitives (`src/tools/security/security-engine.ts`)**: Passwords, passphrases, and hex keys use `crypto.getRandomValues` with rejection sampling to eliminate modulo bias; hashing and HMAC use Web Crypto (`crypto.subtle`).

## 5. Production Dependency Audit (`npm audit --omit=dev`)
- **Critical / High vulnerabilities**: `0`
- **Moderate vulnerabilities**: `2` (`uuid < 11.1.1` advisory `GHSA-w5hq-g745-h8pq`, transitive via `exceljs >= 3.5.0`, concerning missing bounds checking in `uuid` v3/v5/v6 when a custom `buf` argument is passed). NEXUS does not call `uuid` v3/v5/v6 directly; UUID generation uses `crypto.randomUUID()`.

# NEXUS — Privacy-First Universal Workspace

**One workspace. Hundreds of possibilities.**

NEXUS is a local-first web utility platform built with Next.js 16 (App Router, Turbopack), React 19, strict TypeScript, Tailwind CSS v4, Dexie.js (IndexedDB), Zustand, Zod, and CodeMirror 6.

## Highlights

- **94 working utilities across 12 categories**: Images (`10`), PDF (`10`), Developer (`12`), Text (`8`), Data (`8`), Design (`8`), Files (`6`), Everyday Utilities (`8`), Business (`6`), Social (`5`), Security (`7`), and Media (`6`).
- **Privacy-first execution**: `93/94` tools run 100% locally in the browser with zero silent uploads or telemetry scripts; `1` opt-in hybrid currency lookup (`api.frankfurter.app`) is explicitly labeled and triggered only on click.
- **Contextual Universal Dropzone**: Magic-byte signature inspection and text syntax classification recommend the right tools immediately and stage payloads cleanly.
- **Command Palette (`Cmd+K` / `Ctrl+K` / `/`)**: Weighted fuzzy search with natural-language intent boosting, favorites, and recent tools.
- **Composable Workflow Builder (`/workflows`)**: Multi-step pipelines with payload compatibility checking, Zod schema import/export, IndexedDB persistence, and `AbortController` cancellation.
- **Zero-FOUC Themes & WCAG 2.2 AA**: Supports System, Light, and Dark modes via `<meta name="color-scheme">` and native accessible `<dialog>` modals.

## Scripts

```bash
npm install
npm run dev         # Start development server
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm run test        # Vitest unit & component tests
npm run build       # Production Next.js build
npm run verify      # typecheck && lint && test && build
npm run test:e2e    # Playwright E2E + @axe-core/playwright accessibility tests
```

## Documentation

See [`docs/`](./docs) for architecture, design system, tool registry, implementation guide, privacy model, security review, testing strategy, performance metrics, deployment guide, and roadmap.

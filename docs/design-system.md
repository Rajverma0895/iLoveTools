# NEXUS Design System

## 1. Visual Foundations & Tokens
All visual tokens live in `src/app/globals.css` inside `@theme inline` and CSS custom properties driven by `light-dark(...)` with explicit `@supports not (color: light-dark(white, black))` fallbacks.

### Surface & Ink Tokens

| Token | Light Value | Dark Value | Role |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#fafafa` | `#111111` | Primary viewport canvas |
| `--bg-surface` | `#ffffff` | `#171717` | Cards, panels, dialogs |
| `--bg-subtle` | `#f4f4f5` | `#1f1f1f` | Inset wells, table headers, subtle pills |
| `--bg-elevated` | `#ffffff` | `#222222` | Elevated surfaces |
| `--text-primary` | `#171717` | `#fafafa` | Primary headings & body ink |
| `--text-secondary` | `#525252` | `#b3b3b3` | Descriptions & labels |
| `--text-muted` | `#636363` | `#9e9e9e` | Captions & metadata (`>= 4.5:1` contrast) |
| `--border-subtle` | `#e5e5e5` | `#2a2a2a` | Structural 1px borders |
| `--border-control` | `#8c8c8c` | `#737373` | Form control boundaries (`>= 3:1` non-text contrast) |
| `--accent` / `--accent-text` | `#1d4ed8` / `#1d4ed8` | `#2563eb` / `#93c5fd` | Primary interactive accent & accessible link/text ink |
| `--success` / `--warning` / `--danger` | `#15803d` / `#b45309` / `#b91c1c` | `#4ade80` / `#fbbf24` / `#f87171` | Semantic status feedback |

## 2. Theme Switching Without FOUC
- `src/lib/theme/theme-controller.ts` supports three user choices (`"system"`, `"light"`, `"dark"`) persisted in `localStorage` (`"nexus-color-scheme"` only when `"light"` or `"dark"`).
- `THEME_FOUC_INIT_SCRIPT` executes synchronously in `<head>` (`src/app/layout.tsx`) before first paint, creating and updating a single `<meta name="color-scheme">` tag (`"dark"`, `"light"`, or `"light dark"`). Keeping `<meta name="color-scheme">` out of React JSX avoids React 19 `<head>` tag duplication during hydration.
- `:root:has(> head > meta[name="color-scheme"][content="dark"])` and `[content="light"]` toggle `color-scheme` CSS evaluation deterministically, alongside `storage` event synchronization across browser tabs.

## 3. Typography & Layout Geometry
- **Typefaces**: `Inter` (`--font-inter`) and `JetBrains Mono` (`--font-jetbrains-mono`) loaded via `next/font/google` with `display: "swap"`.
- **Radii**: `--radius-sm` (`6px` controls), `--radius-md` (`10px` cards), `--radius-lg` (`14px` dialogs and dropzones).
- **Focus & Motion**: `:focus-visible` uses a 2px `--accent-text` outline with `2px` offset; `@media (prefers-reduced-motion: reduce)` collapses transitions/animations to `0.01ms`; `@media (forced-colors: active)` applies `Highlight` outlines and restores native `<select>` rendering.

## 4. Core Accessible Primitives
- **`NativeDialog`** (`src/components/ui/NativeDialog.tsx`): Uses native `<dialog>` with `showModal()`, `closedby="any"` plus pointerdown/pointerup outside-click fallback, `overscroll-behavior: contain`, and `::backdrop` scroll lock.
- **`Button`** (`src/components/ui/Button.tsx`): Uses `class-variance-authority` (`primary`, `secondary`, `ghost`, `subtle`, `danger`; minimum `32px–44px` hit targets).
- **`Sidebar` & `MobileNav`**: Desktop sticky navigation drawer (`md:sticky md:top-0 md:h-dvh`, collapsible to `64px`) and mobile top-layer `<dialog>` drawer using `aria-current="page"` and non-color left accent bars.
- **`ToolCard`** (`src/components/shared/ToolCard.tsx`): Semantic `<article>` with `content-visibility: auto`, 2-line wrapped titles, favorite toggle (`aria-pressed`), and capability badges (`Batch`, `Hybrid`).

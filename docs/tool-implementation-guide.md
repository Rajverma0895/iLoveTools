# NEXUS Tool Implementation Guide

## 1. Architecture Pattern
Every utility follows a strict two-layer separation:
1. **Pure Engine Module (`src/tools/<domain>/*-engine.ts`)**: Deterministic TypeScript functions with zero React imports so business logic runs in unit tests, client components, and workflow pipelines alike.
2. **Lazy Workspace Component (`src/components/tools/workspaces/*Workspace.tsx`)**: Interactive UI receiving `ToolWorkspaceProps` (`tool`, `initialFiles`, `initialText`), loaded dynamically via `LAZY_TOOL_COMPONENTS` in `src/tools/registry/loaders.ts`.

## 2. Step-by-Step Checklist to Add a New Tool
1. **Implement Engine Function**: Add tested processing helpers in the appropriate `src/tools/<domain>/*-engine.ts` file. Validate inputs explicitly and surface clear `Error` messages. Handle memory cleanup (`URL.revokeObjectURL`) and `AbortSignal` checks for multi-page or batch loops.
2. **Add UI Branch or Workspace**: Handle `tool.id` in the corresponding `*Workspace.tsx` component (or add a new lazy workspace module and loader in `src/tools/registry/loaders.ts`). Keep SSR initial state deterministic—initialize browser CSPRNG (`crypto.getRandomValues`) or live clock timestamps inside `React.useEffect` (`Promise.resolve().then(...)`) to avoid React hydration mismatches (#418).
3. **Register Tool Metadata**: Add the `ToolMetadata` entry to `src/tools/registry/catalog-part-*.ts` under its single primary `category`, including honest `limitations`, `privacy`, `keywords`, `relatedIds`, and `faqs`.
4. **Register Lazy Loader**: Map `tool.id` in both `TOOL_LOADERS` and `LAZY_TOOL_COMPONENTS` inside `src/tools/registry/loaders.ts`.
5. **Contextual File Routing (if file-based)**: Add any relevant `tool.id` entries to `RECOMMENDATIONS_BY_KIND` in `src/features/file-detection/detect-file.ts`.
6. **Verify**:
   - Add engine unit tests to `src/tools/engines.test.ts`
   - Run `npm run verify` (`typecheck`, `lint`, `vitest run` checking registry completeness, and `next build` generating static params)
   - Run `PLAYWRIGHT_USE_SYSTEM_CHROME=1 npx playwright test` to check WCAG 2.2 AA compliance (`axe-core`) and runtime hydration errors.

## 3. Coding Standards for Workspaces
- Associate every form input and `<select>` with an explicit `<label htmlFor>` or `aria-label`.
- Place custom `aria-label` on interactive controls only when consistent with visible text (WCAG 2.5.3 Label in Name).
- Never render raw HTML or SVG from user input with `dangerouslySetInnerHTML` or un-sanitized `innerHTML`; use `safelyInjectHtml` or `sanitizeSvgToString` from `src/lib/security/sanitize.ts`.
- Never use `eval()`, `new Function()`, or dynamic code execution.

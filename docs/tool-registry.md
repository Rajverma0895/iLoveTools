# NEXUS Tool Registry

## 1. Single Source of Truth
All tools in NEXUS are registered in `src/tools/registry/` (`catalog-part-1.ts`, `catalog-part-2.ts`, `catalog-part-3.ts`, aggregated in `index.ts`). Each tool exists under exactly one primary category and unique `id` and `slug`. No alias duplicates are counted toward catalog totals.

## 2. Category Breakdown (94 Unique Tools Across 12 Categories)

| Category ID | Display Name | Implemented Count | Workspace Module(s) |
| :--- | :--- | :---: | :--- |
| `images` | Image Tools | 10 | `ImageWorkspace` |
| `pdf` | PDF Tools | 10 | `PdfWorkspace` |
| `developer` | Developer Tools | 12 | `DeveloperWorkspace` |
| `text` | Text Tools | 8 | `TextWorkspace` |
| `data` | Data Tools | 8 | `DataWorkspace` |
| `design` | Design Tools | 8 | `DesignWorkspace` |
| `files` | File Tools | 6 | `FilesWorkspace` |
| `utilities` | Everyday Utilities | 8 | `DesignWorkspace` (`qr-code-generator`), `UtilitiesWorkspace` (7) |
| `business` | Business Tools | 6 | `BusinessWorkspace` |
| `social` | Social Media Tools | 5 | `ImageWorkspace` (`social-image-resizer`), `TextWorkspace` (2), `DesignWorkspace` (2) |
| `security` | Security Tools | 7 | `SecurityWorkspace` |
| `media` | Media Tools | 6 | `MediaWorkspace` |
| **Total** | — | **94** | **11 lazy workspaces** |

## 3. Metadata Contract (`src/types/tools.ts`)
Every `ToolMetadata` entry declares:
- `id`, `slug`, `name`, `shortDescription`, `description`, `category`, `keywords`
- `acceptedFormats`, `acceptedKinds`, `outputFormats`
- `capabilities`: `{ offline, batch, preview, worker }`
- `privacy`: `{ processing: "local" | "remote" | "hybrid", description }` (`93` local, `1` hybrid: `currency-bmi-calculator`)
- `relatedIds`: explicit cross-tool links validated by Vitest against `TOOL_REGISTRY`
- `guide`: `{ steps, limitations, faqs }` rendered on `/tools/[slug]`

## 4. Integrity & Search Guarantees
- `src/tools/registry/registry.test.ts` asserts: unique IDs/slugs, valid categories, non-empty keywords/steps/FAQs, `TOOL_LOADERS[tool.id]` function presence for every tool, zero broken `relatedIds`, and exact sum match (`getCategoryCounts()` sum === `TOOL_REGISTRY.length`).
- `src/features/search/search-tools.ts` combines weighted Fuse.js matching (`name: 0.45`, `keywords: 0.35`, `shortDescription: 0.12`, `category: 0.04`, `acceptedFormats: 0.02`, `outputFormats: 0.02`) with `INTENT_SYNONYMS` natural-language boosts (`"make image smaller"`, `"json beautify"`, `"remove pdf pages"`, `"combine pdf"`, `"strip metadata"`).
- Note on catalog expansion: while NEXUS is positioned to scale toward hundreds of utilities over time, only genuinely implemented, tested utilities are registered in `TOOL_REGISTRY`.

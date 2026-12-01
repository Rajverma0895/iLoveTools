import Fuse from "fuse.js";
import { CATEGORIES } from "@/config/categories";
import { TOOL_REGISTRY } from "@/tools/registry";
import type { ToolCategoryId, ToolMetadata } from "@/types/tools";

export interface SearchToolsOptions {
  query: string;
  category?: ToolCategoryId | "all";
  favorites?: string[];
  recentIds?: string[];
  limit?: number;
}

const fuse = new Fuse(TOOL_REGISTRY, {
  includeScore: true,
  threshold: 0.36,
  ignoreLocation: true,
  minMatchCharLength: 2,
  keys: [
    { name: "name", weight: 0.45 },
    { name: "keywords", weight: 0.35 },
    { name: "shortDescription", weight: 0.12 },
    { name: "category", weight: 0.04 },
    { name: "acceptedFormats", weight: 0.02 },
    { name: "outputFormats", weight: 0.02 },
  ],
});

const INTENT_SYNONYMS: Array<{ pattern: RegExp; boostIds: string[] }> = [
  {
    pattern: /\b(smaller|shrink|reduce size|compress photo|optimize image)\b/i,
    boostIds: ["image-compressor", "image-resizer", "image-converter", "pdf-compressor"],
  },
  {
    pattern: /\b(json beautify|pretty json|format json|fix json)\b/i,
    boostIds: ["json-formatter", "json-tree-viewer", "json-compare"],
  },
  {
    pattern: /\b(remove pdf|delete pdf|extract pdf|split pdf)\b/i,
    boostIds: ["pdf-split", "pdf-page-organizer"],
  },
  {
    pattern: /\b(combine pdf|join pdf|merge pdf)\b/i,
    boostIds: ["pdf-merge", "images-to-pdf"],
  },
  {
    pattern: /\b(exif|gps|strip metadata|remove metadata)\b/i,
    boostIds: ["image-metadata-remover", "image-metadata-viewer", "pdf-metadata-editor"],
  },
];

export function searchTools({
  query,
  category = "all",
  favorites = [],
  recentIds = [],
  limit = 40,
}: SearchToolsOptions): ToolMetadata[] {
  const trimmed = query.trim().toLowerCase();
  const pool =
    category === "all"
      ? TOOL_REGISTRY
      : TOOL_REGISTRY.filter((t) => t.category === category);

  if (!trimmed) {
    const favSet = new Set(favorites);
    const recentOrder = new Map(recentIds.map((id, idx) => [id, idx]));
    return [...pool]
      .sort((a, b) => {
        const aFav = favSet.has(a.id) ? 0 : 1;
        const bFav = favSet.has(b.id) ? 0 : 1;
        if (aFav !== bFav) return aFav - bFav;
        const aRec = recentOrder.get(a.id) ?? 999;
        const bRec = recentOrder.get(b.id) ?? 999;
        if (aRec !== bRec) return aRec - bRec;
        return (a.popularOrder ?? 999) - (b.popularOrder ?? 999);
      })
      .slice(0, limit);
  }

  const boostedIds = new Set<string>();
  for (const rule of INTENT_SYNONYMS) {
    if (rule.pattern.test(trimmed)) {
      for (const id of rule.boostIds) boostedIds.add(id);
    }
  }

  const fuseMatches = fuse.search(trimmed);
  const scored = new Map<string, number>();

  for (const m of fuseMatches) {
    if (category !== "all" && m.item.category !== category) continue;
    let score = m.score ?? 0.5;
    if (m.item.name.toLowerCase().includes(trimmed)) score -= 0.25;
    if (boostedIds.has(m.item.id)) score -= 0.2;
    if (favorites.includes(m.item.id)) score -= 0.05;
    scored.set(m.item.id, score);
  }

  // Ensure direct boosted intent matches appear even if fuzzy score didn't catch phrasing
  for (const id of boostedIds) {
    if (!scored.has(id)) {
      const tool = pool.find((t) => t.id === id);
      if (tool) scored.set(id, 0.15);
    }
  }

  return Array.from(scored.entries())
    .sort((a, b) => a[1] - b[1])
    .map(([id]) => pool.find((t) => t.id === id))
    .filter((t): t is ToolMetadata => Boolean(t))
    .slice(0, limit);
}

export function getCategoryName(categoryId: ToolCategoryId): string {
  return CATEGORIES.find((c) => c.id === categoryId)?.shortName ?? categoryId;
}

import { CATEGORIES } from "@/config/categories";
import type { ToolCategoryId, ToolMetadata } from "@/types/tools";
import { CATALOG_PART_1 } from "./catalog-part-1";
import { CATALOG_PART_2 } from "./catalog-part-2";
import { CATALOG_PART_3 } from "./catalog-part-3";

export const TOOL_REGISTRY: ToolMetadata[] = [
  ...CATALOG_PART_1,
  ...CATALOG_PART_2,
  ...CATALOG_PART_3,
];

const TOOL_BY_ID = new Map<string, ToolMetadata>(
  TOOL_REGISTRY.map((tool) => [tool.id, tool]),
);

const TOOL_BY_SLUG = new Map<string, ToolMetadata>(
  TOOL_REGISTRY.map((tool) => [tool.slug, tool]),
);

export function getAllTools(): ToolMetadata[] {
  return TOOL_REGISTRY;
}

export function getToolById(id: string): ToolMetadata | undefined {
  return TOOL_BY_ID.get(id);
}

export function getToolBySlug(slug: string): ToolMetadata | undefined {
  return TOOL_BY_SLUG.get(slug);
}

export function getToolsByCategory(categoryId: ToolCategoryId): ToolMetadata[] {
  return TOOL_REGISTRY.filter((tool) => tool.category === categoryId);
}

export function getFeaturedTools(): ToolMetadata[] {
  return TOOL_REGISTRY.filter((tool) => tool.featured);
}

export function getPopularDefaultTools(limit = 12): ToolMetadata[] {
  return [...TOOL_REGISTRY]
    .sort((a, b) => (a.popularOrder ?? 999) - (b.popularOrder ?? 999))
    .slice(0, limit);
}

export function getRelatedTools(tool: ToolMetadata, limit = 6): ToolMetadata[] {
  const direct = tool.relatedIds
    .map((id) => TOOL_BY_ID.get(id))
    .filter((t): t is ToolMetadata => Boolean(t && t.id !== tool.id));

  if (direct.length >= limit) {
    return direct.slice(0, limit);
  }

  const seen = new Set(direct.map((t) => t.id));
  seen.add(tool.id);

  const sameCategory = TOOL_REGISTRY.filter(
    (t) => t.category === tool.category && !seen.has(t.id),
  );

  return [...direct, ...sameCategory].slice(0, limit);
}

export function getCategoryCounts(): Record<ToolCategoryId, number> {
  const counts = {} as Record<ToolCategoryId, number>;
  for (const cat of CATEGORIES) {
    counts[cat.id] = 0;
  }
  for (const tool of TOOL_REGISTRY) {
    counts[tool.category] = (counts[tool.category] ?? 0) + 1;
  }
  return counts;
}

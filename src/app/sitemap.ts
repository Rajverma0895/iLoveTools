import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/config/categories";
import { siteConfig } from "@/config/site";
import { TOOL_REGISTRY } from "@/tools/registry";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes = ["/", "/explore", "/workflows", "/privacy", "/favorites", "/recent", "/settings"];

  return [
    ...staticRoutes.map((route) => ({
      url: `${siteConfig.url}${route}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: route === "/" ? 1 : 0.7,
    })),
    ...CATEGORIES.map((cat) => ({
      url: `${siteConfig.url}/categories/${cat.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...TOOL_REGISTRY.map((tool) => ({
      url: `${siteConfig.url}/tools/${tool.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
  ];
}

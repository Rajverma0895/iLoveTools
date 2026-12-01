import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@/config/categories";
import {
  RECOMMENDATIONS_BY_KIND,
  detectSignatureFromBytes,
  recommendToolsForPastedText,
} from "@/features/file-detection/detect-file";
import { searchTools } from "@/features/search/search-tools";
import { getCategoryCounts, getRelatedTools, TOOL_REGISTRY } from "./index";
import { TOOL_LOADERS } from "./loaders";

describe("Tool Registry Integrity", () => {
  it("contains valid unique IDs, slugs, and categories", () => {
    const ids = new Set<string>();
    const slugs = new Set<string>();
    const validCategories = new Set(CATEGORIES.map((c) => c.id));

    expect(TOOL_REGISTRY.length).toBeGreaterThanOrEqual(90);

    for (const tool of TOOL_REGISTRY) {
      expect(ids.has(tool.id)).toBe(false);
      expect(slugs.has(tool.slug)).toBe(false);
      ids.add(tool.id);
      slugs.add(tool.slug);
      expect(validCategories.has(tool.category)).toBe(true);
      expect(tool.keywords.length).toBeGreaterThan(0);
      expect(tool.guide.steps.length).toBeGreaterThan(0);
      expect(tool.guide.faqs.length).toBeGreaterThan(0);
      expect(typeof TOOL_LOADERS[tool.id]).toBe("function");
    }
  });

  it("ensures every relatedId references a registered tool", () => {
    const ids = new Set(TOOL_REGISTRY.map((t) => t.id));
    const missing: string[] = [];

    for (const tool of TOOL_REGISTRY) {
      for (const rel of tool.relatedIds) {
        if (!ids.has(rel)) {
          missing.push(`${tool.id} -> ${rel}`);
        }
      }
      expect(getRelatedTools(tool, 4).length).toBeGreaterThan(0);
    }

    expect(missing).toEqual([]);
  });

  it("matches category counts cleanly to registry length", () => {
    const counts = getCategoryCounts();
    const sum = Object.values(counts).reduce((acc, n) => acc + n, 0);
    expect(sum).toBe(TOOL_REGISTRY.length);
  });

  it("resolves natural-language search queries accurately", () => {
    const smaller = searchTools({ query: "make image smaller" });
    expect(smaller[0]?.id).toBe("image-compressor");

    const beautify = searchTools({ query: "json beautify" });
    expect(beautify[0]?.id).toBe("json-formatter");

    const pdfRemove = searchTools({ query: "remove pdf pages" });
    expect(pdfRemove.some((t) => t.id === "pdf-split" || t.id === "pdf-page-organizer")).toBe(
      true,
    );
  });

  it("detects magic bytes and recommends real tools", () => {
    const pngSig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    expect(detectSignatureFromBytes(pngSig, "test.bin").detectedMime).toBe("image/png");

    const pdfSig = new TextEncoder().encode("%PDF-1.7\n");
    expect(detectSignatureFromBytes(pdfSig, "doc.txt").kind).toBe("pdf");

    const ids = new Set(TOOL_REGISTRY.map((t) => t.id));
    for (const recs of Object.values(RECOMMENDATIONS_BY_KIND)) {
      for (const id of recs) {
        expect(ids.has(id)).toBe(true);
      }
    }
    for (const sample of ['{"hello": 1}', "#Heading\nBody", "https://example.com", "#2563eb"]) {
      const rec = recommendToolsForPastedText(sample);
      for (const id of rec.toolIds) {
        expect(ids.has(id)).toBe(true);
      }
    }
  });
});

import type { CategoryDefinition, ToolCategoryId } from "@/types/tools";

export const CATEGORIES: CategoryDefinition[] = [
  {
    id: "images",
    slug: "images",
    name: "Image Tools",
    shortName: "Images",
    description:
      "Compress, resize, crop, rotate, convert formats, inspect or strip EXIF metadata, extract palettes, and compare images locally.",
    iconName: "Image",
    accentHue: "215",
  },
  {
    id: "pdf",
    slug: "pdf",
    name: "PDF Tools",
    shortName: "PDF",
    description:
      "Merge, split, reorder, rotate, delete, extract text, number pages, watermark, convert to/from images, and inspect PDF metadata.",
    iconName: "FileText",
    accentHue: "0",
  },
  {
    id: "developer",
    slug: "developer",
    name: "Developer Tools",
    shortName: "Developer",
    description:
      "Format, validate, diff, and convert JSON, XML, YAML, SQL, HTML, CSS, JS, Regex, JWTs, UUID/ULID, hashes, and timestamps.",
    iconName: "Code2",
    accentHue: "250",
  },
  {
    id: "text",
    slug: "text",
    name: "Text Tools",
    shortName: "Text",
    description:
      "Analyze word counts and readability, transform case, deduplicate or sort lines, diff text, edit Markdown, and inspect Unicode.",
    iconName: "Type",
    accentHue: "40",
  },
  {
    id: "data",
    slug: "data",
    name: "Data Tools",
    shortName: "Data",
    description:
      "Inspect, filter, sort, deduplicate, analyze columns, visualize charts, and convert CSV, TSV, JSON, XML, and Excel spreadsheets.",
    iconName: "Table2",
    accentHue: "145",
  },
  {
    id: "design",
    slug: "design",
    name: "Design Tools",
    shortName: "Design",
    description:
      "Pick and convert colors, verify WCAG 2.2 contrast, generate gradients, shadows, CSS grid/flexbox layouts, tokens, favicons, and clean SVGs.",
    iconName: "Palette",
    accentHue: "305",
  },
  {
    id: "files",
    slug: "files",
    name: "File Tools",
    shortName: "Files",
    description:
      "Detect real magic-byte file types, create or inspect ZIP archives safely, verify file checksums, compare bytes, and batch rename files.",
    iconName: "FolderArchive",
    accentHue: "175",
  },
  {
    id: "utilities",
    slug: "utilities",
    name: "Everyday Utilities",
    shortName: "Utilities",
    description:
      "Calculate percentages, scientific expressions, dates, BMI, loans, compound interest, convert units and currencies, and build QR codes.",
    iconName: "Calculator",
    accentHue: "25",
  },
  {
    id: "business",
    slug: "business",
    name: "Business Tools",
    shortName: "Business",
    description:
      "Generate printable invoices and quotes, compute profit/margin/markup, GST, break-even, ROI, CAGR, and depreciation.",
    iconName: "Briefcase",
    accentHue: "200",
  },
  {
    id: "social",
    slug: "social",
    name: "Social Media Tools",
    shortName: "Social",
    description:
      "Resize social images, design Open Graph cards, check character limits, organize hashtags, format posts, and build UTM links.",
    iconName: "Share2",
    accentHue: "330",
  },
  {
    id: "security",
    slug: "security",
    name: "Security & Privacy",
    shortName: "Security",
    description:
      "Generate cryptographic passwords, secret keys, HMAC digests, evaluate CSP headers, redact sensitive PII text, and measure entropy.",
    iconName: "ShieldCheck",
    accentHue: "155",
  },
  {
    id: "media",
    slug: "media",
    name: "Audio & Video",
    shortName: "Media",
    description:
      "Inspect audio/video streams, visualize waveforms, trim WAV audio, normalize volume, record voice, extract video frames, and inspect GIFs.",
    iconName: "Film",
    accentHue: "275",
  },
];

export const CATEGORY_MAP: Record<ToolCategoryId, CategoryDefinition> = CATEGORIES.reduce(
  (acc, category) => {
    acc[category.id] = category;
    return acc;
  },
  {} as Record<ToolCategoryId, CategoryDefinition>,
);

export function getCategoryById(id: string): CategoryDefinition | undefined {
  return CATEGORIES.find((c) => c.id === id || c.slug === id);
}

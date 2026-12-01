export interface SiteConfig {
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  url: string;
  privacySummary: string;
  contactEmail: string;
  shortcuts: {
    search: string;
    openFile: string;
    paste: string;
  };
  limits: {
    maxBatchFiles: number;
    maxSingleFileMb: number;
    maxZipExtractEntries: number;
    maxZipExtractMb: number;
    maxHistoryItems: number;
  };
  defaults: {
    imageQuality: number;
    exportFormat: "png" | "jpg" | "webp";
    pdfPageSize: "a4" | "letter";
  };
}

export const siteConfig: SiteConfig = {
  name: "NEXUS",
  shortName: "NEXUS",
  tagline: "One workspace. Hundreds of possibilities.",
  description:
    "A universal, privacy-first workspace for files, data, developers, creators, professionals, and everyday users. Runs directly in your browser.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  privacySummary:
    "Files and inputs are processed locally inside your browser unless a tool explicitly labels an optional online lookup.",
  contactEmail: "privacy@nexus-workspace.local",
  shortcuts: {
    search: "⌘K / Ctrl+K",
    openFile: "⌘O / Ctrl+O",
    paste: "⌘V / Ctrl+V",
  },
  limits: {
    maxBatchFiles: 40,
    maxSingleFileMb: 150,
    maxZipExtractEntries: 500,
    maxZipExtractMb: 200,
    maxHistoryItems: 50,
  },
  defaults: {
    imageQuality: 82,
    exportFormat: "webp",
    pdfPageSize: "a4",
  },
};

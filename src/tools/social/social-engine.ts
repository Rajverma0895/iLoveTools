export interface SocialPlatformSpec {
  id: string;
  label: string;
  limit: number;
}

export const SOCIAL_CHARACTER_LIMITS: SocialPlatformSpec[] = [
  { id: "x", label: "X / Twitter Post", limit: 280 },
  { id: "bluesky", label: "Bluesky Post", limit: 300 },
  { id: "mastodon", label: "Mastodon Toot", limit: 500 },
  { id: "threads", label: "Threads Post", limit: 500 },
  { id: "instagram", label: "Instagram Caption", limit: 2200 },
  { id: "linkedin", label: "LinkedIn Post", limit: 3000 },
];

export const SOCIAL_IMAGE_PRESETS = [
  { id: "og", label: "Open Graph / Link Card (1200×630)", width: 1200, height: 630 },
  { id: "yt-thumb", label: "YouTube Thumbnail (1280×720)", width: 1280, height: 720 },
  { id: "ig-square", label: "Instagram Square (1080×1080)", width: 1080, height: 1080 },
  { id: "ig-portrait", label: "Instagram Portrait (1080×1350)", width: 1080, height: 1350 },
  { id: "story", label: "Story / Reel Cover (1080×1920)", width: 1080, height: 1920 },
  { id: "x-banner", label: "X / Twitter Banner (1500×500)", width: 1500, height: 500 },
  { id: "avatar", label: "Profile Avatar (512×512)", width: 512, height: 512 },
];

export function organizeHashtags(
  rawInput: string,
  options: { casing: "lower" | "pascal" | "keep"; sort: boolean; maxCount?: number },
): { tags: string[]; formatted: string; duplicateCount: number } {
  const rawTokens = rawInput
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const tags: string[] = [];
  let duplicateCount = 0;

  for (const tok of rawTokens) {
    const cleanBody = tok.replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
    if (!cleanBody) continue;
    let formattedBody = cleanBody;
    if (options.casing === "lower") formattedBody = cleanBody.toLowerCase();
    else if (options.casing === "pascal") {
      formattedBody = cleanBody.charAt(0).toUpperCase() + cleanBody.slice(1);
    }
    const tag = `#${formattedBody}`;
    const dedupeKey = tag.toLowerCase();
    if (seen.has(dedupeKey)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(dedupeKey);
    tags.push(tag);
  }

  if (options.sort) {
    tags.sort((a, b) => a.localeCompare(b));
  }

  const finalTags =
    options.maxCount && options.maxCount > 0 ? tags.slice(0, options.maxCount) : tags;

  return {
    tags: finalTags,
    formatted: finalTags.join(" "),
    duplicateCount,
  };
}

export function buildUtmUrl(params: {
  baseUrl: string;
  source: string;
  medium: string;
  campaign: string;
  term?: string;
  content?: string;
}): { valid: boolean; url?: string; error?: string } {
  const raw = params.baseUrl.trim();
  if (!raw) return { valid: false, error: "Enter a destination URL." };

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { valid: false, error: "Destination must be a valid URL starting with https:// or http://." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: false, error: "Only http:// and https:// protocols are allowed." };
  }

  const setIfPresent = (key: string, val?: string) => {
    if (val && val.trim()) parsed.searchParams.set(key, val.trim());
  };

  setIfPresent("utm_source", params.source);
  setIfPresent("utm_medium", params.medium);
  setIfPresent("utm_campaign", params.campaign);
  setIfPresent("utm_term", params.term);
  setIfPresent("utm_content", params.content);

  return { valid: true, url: parsed.toString() };
}

export function toUnicodeBold(text: string): string {
  const out: string[] = [];
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) out.push(String.fromCodePoint(0x1d5d4 + (code - 65)));
    else if (code >= 97 && code <= 122) out.push(String.fromCodePoint(0x1d5ee + (code - 97)));
    else if (code >= 48 && code <= 57) out.push(String.fromCodePoint(0x1d7ec + (code - 48)));
    else out.push(ch);
  }
  return out.join("");
}

export async function renderOgCardBlob(
  options: {
    title: string;
    subtitle: string;
    badge: string;
    domain: string;
    theme: "dark" | "light" | "indigo";
  },
  mimeType: "image/png" | "image/webp" = "image/png",
): Promise<Blob> {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  if (options.theme === "dark") {
    ctx.fillStyle = "#111111";
    ctx.fillRect(0, 0, width, height);
  } else if (options.theme === "light") {
    ctx.fillStyle = "#FAFAFA";
    ctx.fillRect(0, 0, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#1E1B4B");
    grad.addColorStop(1, "#1D4ED8");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  const isLight = options.theme === "light";
  const fgPrimary = isLight ? "#171717" : "#FAFAFA";
  const fgSecondary = isLight ? "#525252" : "#D4D4D8";
  const borderCol = isLight ? "#E5E5E5" : "rgba(255,255,255,0.16)";

  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Badge
  if (options.badge.trim()) {
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    const badgeW = ctx.measureText(options.badge.trim()).width + 36;
    ctx.fillStyle = isLight ? "#EFF6FF" : "rgba(59,130,246,0.22)";
    ctx.fillRect(92, 92, badgeW, 46);
    ctx.fillStyle = isLight ? "#1D4ED8" : "#93C5FD";
    ctx.textBaseline = "middle";
    ctx.fillText(options.badge.trim(), 110, 115);
  }

  // Word-wrapped Title
  ctx.fillStyle = fgPrimary;
  ctx.font = "700 60px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "top";
  const words = (options.title || "Your Open Graph Title").split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > width - 190 && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  let y = 175;
  for (const l of lines.slice(0, 3)) {
    ctx.fillText(l, 92, y);
    y += 74;
  }

  // Subtitle
  if (options.subtitle.trim()) {
    ctx.fillStyle = fgSecondary;
    ctx.font = "400 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(options.subtitle.trim().slice(0, 90), 92, Math.max(y + 18, 410));
  }

  // Domain footer
  if (options.domain.trim()) {
    ctx.fillStyle = fgSecondary;
    ctx.font = "600 24px monospace";
    ctx.fillText(options.domain.trim(), 92, 515);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not render OG card."))),
      mimeType,
      0.92,
    );
  });
}

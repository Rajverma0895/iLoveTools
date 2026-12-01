export type RasterOutputFormat = "image/webp" | "image/jpeg" | "image/png" | "image/avif";

export interface ImageTransformOptions {
  outputFormat: RasterOutputFormat;
  quality: number; // 1..100
  width?: number;
  height?: number;
  fit?: "contain" | "cover" | "stretch";
  crop?: { x: number; y: number; width: number; height: number };
  rotateDeg?: number;
  flipHorizontal?: boolean;
  flipVertical?: boolean;
  blurPx?: number;
  borderPx?: number;
  borderColor?: string;
  matteColor?: string;
  watermarkText?: string;
  watermarkOpacity?: number;
  watermarkPosition?: "bottom-right" | "center" | "diagonal";
}

export interface ProcessedImageOutput {
  blob: Blob;
  width: number;
  height: number;
  originalSize: number;
  outputSize: number;
  mimeType: string;
}

export function formatToExtension(mime: RasterOutputFormat): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
    default:
      return "png";
  }
}

export async function decodeImageFile(
  file: Blob,
): Promise<{ width: number; height: number; source: ImageBitmap | HTMLImageElement; cleanup: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        source: bitmap,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement for SVGs or edge codecs
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Unsupported or corrupted image file."));
      el.src = url;
    });
    return {
      width: img.naturalWidth || img.width || 512,
      height: img.naturalHeight || img.height || 512,
      source: img,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function processImageWithCanvas(
  file: File,
  opts: ImageTransformOptions,
): Promise<ProcessedImageOutput> {
  const decoded = await decodeImageFile(file);
  try {
    const srcX = Math.max(0, Math.round(opts.crop?.x ?? 0));
    const srcY = Math.max(0, Math.round(opts.crop?.y ?? 0));
    const srcW = Math.max(1, Math.min(decoded.width - srcX, Math.round(opts.crop?.width ?? decoded.width)));
    const srcH = Math.max(1, Math.min(decoded.height - srcY, Math.round(opts.crop?.height ?? decoded.height)));

    const targetW = Math.max(1, Math.round(opts.width ?? srcW));
    const targetH = Math.max(1, Math.round(opts.height ?? srcH));

    // Calculate bounding box after rotation
    const rad = ((opts.rotateDeg ?? 0) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const rotatedW = Math.max(1, Math.round(targetW * cos + targetH * sin));
    const rotatedH = Math.max(1, Math.round(targetW * sin + targetH * cos));

    const border = Math.max(0, Math.round(opts.borderPx ?? 0));
    const finalW = rotatedW + border * 2;
    const finalH = rotatedH + border * 2;

    const canvas = document.createElement("canvas");
    canvas.width = finalW;
    canvas.height = finalH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize 2D canvas context.");
    }

    // Matte background for JPEG or explicit border fill
    if (opts.outputFormat === "image/jpeg" || border > 0) {
      ctx.fillStyle = border > 0 ? (opts.borderColor ?? "#ffffff") : (opts.matteColor ?? "#ffffff");
      ctx.fillRect(0, 0, finalW, finalH);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(border, border, rotatedW, rotatedH);
    ctx.clip();

    if (opts.outputFormat === "image/jpeg" && border > 0 && opts.matteColor) {
      ctx.fillStyle = opts.matteColor;
      ctx.fillRect(border, border, rotatedW, rotatedH);
    }

    ctx.translate(finalW / 2, finalH / 2);
    if (rad !== 0) ctx.rotate(rad);
    ctx.scale(opts.flipHorizontal ? -1 : 1, opts.flipVertical ? -1 : 1);

    if (opts.blurPx && opts.blurPx > 0) {
      ctx.filter = `blur(${opts.blurPx}px)`;
    }

    // Draw scaled source region according to fit mode
    let drawX = -targetW / 2;
    let drawY = -targetH / 2;
    let drawW = targetW;
    let drawH = targetH;

    if (opts.fit === "contain" || opts.fit === "cover") {
      const srcRatio = srcW / srcH;
      const dstRatio = targetW / targetH;
      if (
        (opts.fit === "contain" && srcRatio > dstRatio) ||
        (opts.fit === "cover" && srcRatio < dstRatio)
      ) {
        drawW = targetW;
        drawH = targetW / srcRatio;
      } else {
        drawH = targetH;
        drawW = targetH * srcRatio;
      }
      drawX = -drawW / 2;
      drawY = -drawH / 2;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(decoded.source, srcX, srcY, srcW, srcH, drawX, drawY, drawW, drawH);
    ctx.restore();

    // Optional watermark
    if (opts.watermarkText && opts.watermarkText.trim()) {
      const text = opts.watermarkText.trim();
      const fontSize = Math.max(14, Math.round(Math.min(finalW, finalH) * 0.045));
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0.05, opts.watermarkOpacity ?? 0.35));
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = Math.max(1, fontSize / 12);

      if (opts.watermarkPosition === "diagonal") {
        ctx.translate(finalW / 2, finalH / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeText(text, 0, 0);
        ctx.fillText(text, 0, 0);
      } else if (opts.watermarkPosition === "center") {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeText(text, finalW / 2, finalH / 2);
        ctx.fillText(text, finalW / 2, finalH / 2);
      } else {
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        const pad = Math.max(14, fontSize * 0.6);
        ctx.strokeText(text, finalW - pad, finalH - pad);
        ctx.fillText(text, finalW - pad, finalH - pad);
      }
      ctx.restore();
    }

    const qualityFraction = Math.min(1, Math.max(0.05, opts.quality / 100));
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error(`Browser could not encode ${opts.outputFormat}.`));
        },
        opts.outputFormat,
        opts.outputFormat === "image/png" ? undefined : qualityFraction,
      );
    });

    return {
      blob,
      width: finalW,
      height: finalH,
      originalSize: file.size,
      outputSize: blob.size,
      mimeType: blob.type || opts.outputFormat,
    };
  } finally {
    decoded.cleanup();
  }
}

export async function extractExifTags(
  file: File,
): Promise<Array<{ group: string; tag: string; value: string }>> {
  const ExifReader = (await import("exifreader")).default;
  const buffer = await file.arrayBuffer();
  const tags = ExifReader.load(buffer, { expanded: true });
  const rows: Array<{ group: string; tag: string; value: string }> = [];

  for (const [group, entries] of Object.entries(tags)) {
    if (!entries || typeof entries !== "object") continue;
    for (const [tag, raw] of Object.entries(entries as Record<string, unknown>)) {
      if (tag === "Thumbnail" || tag === "MakerNote") continue;
      let val = "";
      if (raw && typeof raw === "object" && "description" in raw) {
        val = String((raw as { description: unknown }).description ?? "");
      } else if (raw && typeof raw === "object" && "value" in raw) {
        val = String((raw as { value: unknown }).value ?? "");
      } else {
        val = String(raw ?? "");
      }
      if (val && val.length < 240) {
        rows.push({ group, tag, value: val });
      }
    }
  }
  return rows;
}

export interface PaletteSwatch {
  hex: string;
  rgb: string;
  percentage: number;
}

export function extractDominantColorsFromRgba(
  rgba: Uint8ClampedArray,
  swatchCount = 6,
): PaletteSwatch[] {
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  let totalSampled = 0;

  // Quantize into 24-level RGB buckets (skip mostly transparent pixels)
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] ?? 255;
    if (a < 128) continue;
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;

    const qr = Math.round(r / 24) * 24;
    const qg = Math.round(g / 24) * 24;
    const qb = Math.round(b / 24) * 24;
    const key = `${qr},${qg},${qb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count += 1;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
    totalSampled += 1;
  }

  if (totalSampled === 0) return [];

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const chosen: Array<{ r: number; g: number; b: number; count: number }> = [];

  for (const item of sorted) {
    const ar = Math.round(item.r / item.count);
    const ag = Math.round(item.g / item.count);
    const ab = Math.round(item.b / item.count);

    // Enforce minimum perceptual distance so swatches aren't near-identical
    const tooClose = chosen.some((c) => {
      const dist = Math.hypot(c.r - ar, c.g - ag, c.b - ab);
      return dist < 42;
    });
    if (!tooClose || chosen.length === 0) {
      chosen.push({ r: ar, g: ag, b: ab, count: item.count });
    }
    if (chosen.length >= swatchCount) break;
  }

  return chosen.map((c) => {
    const hex = `#${[c.r, c.g, c.b]
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()}`;
    return {
      hex,
      rgb: `rgb(${c.r}, ${c.g}, ${c.b})`,
      percentage: Math.round((c.count / totalSampled) * 1000) / 10,
    };
  });
}

export async function extractPaletteFromImageFile(
  file: File,
  swatchCount = 6,
): Promise<PaletteSwatch[]> {
  const decoded = await decodeImageFile(file);
  try {
    const maxDim = 128;
    const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
    const w = Math.max(1, Math.round(decoded.width * scale));
    const h = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable.");
    ctx.drawImage(decoded.source, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    return extractDominantColorsFromRgba(imageData.data, swatchCount);
  } finally {
    decoded.cleanup();
  }
}

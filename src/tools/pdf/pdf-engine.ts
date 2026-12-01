export interface PdfPagePlanItem {
  originalIndex: number; // 0-based
  rotationDeg: 0 | 90 | 180 | 270;
}

export interface PdfMetadataValues {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  pageCount: number;
}

export function parsePageRangeExpression(expr: string, totalPages: number): number[] {
  const cleaned = expr.trim();
  if (!cleaned) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }

  const indices: number[] = [];
  const seen = new Set<number>();
  const parts = cleaned.split(",").map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        throw new Error(`Page range "${part}" is outside 1–${totalPages}.`);
      }
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        const idx = p - 1;
        if (!seen.has(idx)) {
          seen.add(idx);
          indices.push(idx);
        }
      }
      continue;
    }

    if (/^\d+$/.test(part)) {
      const pageNum = Number(part);
      if (pageNum < 1 || pageNum > totalPages) {
        throw new Error(`Page ${pageNum} is outside 1–${totalPages}.`);
      }
      const idx = pageNum - 1;
      if (!seen.has(idx)) {
        seen.add(idx);
        indices.push(idx);
      }
      continue;
    }

    throw new Error(`Invalid page selector "${part}". Use numbers or ranges like "1-3, 5".`);
  }

  if (indices.length === 0) {
    throw new Error("No valid pages matched the selection.");
  }
  return indices;
}

async function loadPdfLib() {
  return import("pdf-lib");
}

let workerInitialized = false;

export async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !workerInitialized) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    workerInitialized = true;
  }
  return pdfjs;
}

export async function getPdfPageCount(bytes: ArrayBuffer | Uint8Array): Promise<number> {
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  return doc.getPageCount();
}

export async function mergePdfBuffers(buffers: Array<ArrayBuffer | Uint8Array>): Promise<Uint8Array> {
  if (buffers.length < 2) {
    throw new Error("Please select at least 2 PDF files to merge.");
  }
  const { PDFDocument } = await loadPdfLib();
  const merged = await PDFDocument.create();

  for (let i = 0; i < buffers.length; i += 1) {
    const buf = buffers[i];
    if (!buf) continue;
    let src;
    try {
      src = await PDFDocument.load(buf);
    } catch {
      throw new Error(`Document #${i + 1} is malformed or password-encrypted.`);
    }
    const pages = await merged.copyPages(src, src.getPageIndices());
    for (const page of pages) {
      merged.addPage(page);
    }
  }

  return merged.save({ useObjectStreams: true });
}

export async function splitPdfBuffer(
  bytes: ArrayBuffer | Uint8Array,
  mode: "range" | "every-page" | "every-n",
  rangeExpr: string,
  chunkSize = 1,
): Promise<Array<{ filename: string; bytes: Uint8Array }>> {
  const { PDFDocument } = await loadPdfLib();
  const src = await PDFDocument.load(bytes);
  const total = src.getPageCount();

  if (mode === "range") {
    const indices = parsePageRangeExpression(rangeExpr, total);
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, indices);
    pages.forEach((p) => out.addPage(p));
    return [{ filename: "extracted-pages.pdf", bytes: await out.save() }];
  }

  if (mode === "every-page") {
    const outputs: Array<{ filename: string; bytes: Uint8Array }> = [];
    for (let i = 0; i < total; i += 1) {
      const out = await PDFDocument.create();
      const [page] = await out.copyPages(src, [i]);
      if (page) out.addPage(page);
      outputs.push({
        filename: `page-${String(i + 1).padStart(3, "0")}.pdf`,
        bytes: await out.save(),
      });
    }
    return outputs;
  }

  const size = Math.max(1, Math.floor(chunkSize));
  const outputs: Array<{ filename: string; bytes: Uint8Array }> = [];
  for (let start = 0; start < total; start += size) {
    const sliceIndices: number[] = [];
    for (let j = start; j < Math.min(total, start + size); j += 1) {
      sliceIndices.push(j);
    }
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, sliceIndices);
    pages.forEach((p) => out.addPage(p));
    const partNo = Math.floor(start / size) + 1;
    outputs.push({
      filename: `part-${String(partNo).padStart(2, "0")}.pdf`,
      bytes: await out.save(),
    });
  }
  return outputs;
}

export async function reorganizePdfBuffer(
  bytes: ArrayBuffer | Uint8Array,
  plan: PdfPagePlanItem[],
): Promise<Uint8Array> {
  if (plan.length === 0) {
    throw new Error("At least 1 page must remain in the exported PDF.");
  }
  const { PDFDocument, degrees } = await loadPdfLib();
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();

  for (const item of plan) {
    const [copied] = await out.copyPages(src, [item.originalIndex]);
    if (!copied) continue;
    const currentRot = copied.getRotation().angle;
    if (item.rotationDeg !== 0) {
      copied.setRotation(degrees((currentRot + item.rotationDeg) % 360));
    }
    out.addPage(copied);
  }
  return out.save({ useObjectStreams: true });
}

export async function imagesToPdfBuffers(
  images: Array<{ bytes: Uint8Array; mimeType: string; name: string }>,
  pageSize: "a4" | "letter" | "fit",
  marginPt = 24,
): Promise<Uint8Array> {
  if (images.length === 0) {
    throw new Error("Add at least one PNG or JPEG image.");
  }
  const { PDFDocument, PageSizes } = await loadPdfLib();
  const pdf = await PDFDocument.create();

  for (const img of images) {
    const embedded =
      img.mimeType === "image/png"
        ? await pdf.embedPng(img.bytes)
        : await pdf.embedJpg(img.bytes);

    if (pageSize === "fit") {
      const page = pdf.addPage([embedded.width + marginPt * 2, embedded.height + marginPt * 2]);
      page.drawImage(embedded, {
        x: marginPt,
        y: marginPt,
        width: embedded.width,
        height: embedded.height,
      });
    } else {
      const [pw, ph] = pageSize === "letter" ? PageSizes.Letter : PageSizes.A4;
      const page = pdf.addPage([pw, ph]);
      const availW = Math.max(20, pw - marginPt * 2);
      const availH = Math.max(20, ph - marginPt * 2);
      const scale = Math.min(availW / embedded.width, availH / embedded.height, 1);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      page.drawImage(embedded, {
        x: (pw - drawW) / 2,
        y: (ph - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }
  return pdf.save({ useObjectStreams: true });
}

export async function readPdfMetadata(bytes: ArrayBuffer | Uint8Array): Promise<PdfMetadataValues> {
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
    producer: doc.getProducer() ?? "",
    pageCount: doc.getPageCount(),
  };
}

export async function updatePdfMetadata(
  bytes: ArrayBuffer | Uint8Array,
  values: Omit<PdfMetadataValues, "pageCount">,
): Promise<Uint8Array> {
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  doc.setTitle(values.title);
  doc.setAuthor(values.author);
  doc.setSubject(values.subject);
  doc.setKeywords(
    values.keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean),
  );
  doc.setCreator(values.creator);
  doc.setProducer(values.producer);
  return doc.save({ useObjectStreams: true });
}

export async function watermarkPdfBuffer(
  bytes: ArrayBuffer | Uint8Array,
  text: string,
  options: {
    opacity: number;
    fontSize: number;
    angleDeg: number;
    colorHex: string;
    pageRange?: string;
  },
): Promise<Uint8Array> {
  if (!text.trim()) throw new Error("Watermark text cannot be empty.");
  const { PDFDocument, StandardFonts, degrees, rgb } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const total = doc.getPageCount();
  const targets = new Set(parsePageRangeExpression(options.pageRange ?? "", total));

  const cleanHex = options.colorHex.replace("#", "");
  const r = parseInt(cleanHex.slice(0, 2) || "33", 16) / 255;
  const g = parseInt(cleanHex.slice(2, 4) || "33", 16) / 255;
  const b = parseInt(cleanHex.slice(4, 6) || "33", 16) / 255;

  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    if (!targets.has(idx)) return;
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, options.fontSize);
    page.drawText(text, {
      x: Math.max(16, (width - textWidth * Math.cos((options.angleDeg * Math.PI) / 180)) / 2),
      y: height / 2,
      size: options.fontSize,
      font,
      color: rgb(r, g, b),
      opacity: Math.min(1, Math.max(0.05, options.opacity)),
      rotate: degrees(options.angleDeg),
    });
  });

  return doc.save({ useObjectStreams: true });
}

export async function addPdfPageNumbers(
  bytes: ArrayBuffer | Uint8Array,
  options: {
    position: "bottom-center" | "bottom-right" | "bottom-left" | "top-right";
    template: string;
    fontSize: number;
    skipFirstPage: boolean;
    startNumber: number;
  },
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    if (options.skipFirstPage && idx === 0) return;
    const num = options.startNumber + idx;
    const label = options.template
      .replace(/\{n\}/g, String(num))
      .replace(/\{total\}/g, String(total + options.startNumber - 1));
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, options.fontSize);
    const margin = 24;

    let x = (width - textWidth) / 2;
    let y = margin;
    if (options.position === "bottom-right") x = width - textWidth - margin;
    else if (options.position === "bottom-left") x = margin;
    else if (options.position === "top-right") {
      x = width - textWidth - margin;
      y = height - margin - options.fontSize;
    }

    page.drawText(label, {
      x,
      y,
      size: options.fontSize,
      font,
      color: rgb(0.22, 0.22, 0.22),
    });
  });

  return doc.save({ useObjectStreams: true });
}

export async function optimizePdfLossless(bytes: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const { PDFDocument } = await loadPdfLib();
  const src = await PDFDocument.load(bytes);
  const clean = await PDFDocument.create();
  const copied = await clean.copyPages(src, src.getPageIndices());
  copied.forEach((p) => clean.addPage(p));
  return clean.save({ useObjectStreams: true, addDefaultPage: false });
}

export async function extractPdfTextPages(
  bytes: ArrayBuffer,
  onProgress?: (page: number, total: number) => void,
): Promise<Array<{ page: number; text: string }>> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes) });
  const pdf = await task.promise;
  const results: Array<{ page: number; text: string }> = [];

  for (let p = 1; p <= pdf.numPages; p += 1) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean);
    results.push({ page: p, text: strings.join(" ").replace(/\s+/g, " ").trim() });
    onProgress?.(p, pdf.numPages);
  }
  return results;
}

export async function renderPdfPageThumbnails(
  bytes: ArrayBuffer,
  scale = 0.45,
  maxPages = 60,
): Promise<Array<{ page: number; dataUrl: string; width: number; height: number }>> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes) });
  const pdf = await task.promise;
  const count = Math.min(pdf.numPages, maxPages);
  const thumbs: Array<{ page: number; dataUrl: string; width: number; height: number }> = [];

  for (let p = 1; p <= count; p += 1) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    thumbs.push({
      page: p,
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
    });
  }
  return thumbs;
}

export async function renderPdfPagesToImages(
  bytes: ArrayBuffer,
  options: {
    scale: number;
    mimeType: "image/png" | "image/jpeg" | "image/webp";
    quality: number;
    pageRange?: string;
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  },
): Promise<Array<{ page: number; blob: Blob; width: number; height: number }>> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes) });
  const pdf = await task.promise;
  const indices = parsePageRangeExpression(options.pageRange ?? "", pdf.numPages);
  const outputs: Array<{ page: number; blob: Blob; width: number; height: number }> = [];

  for (let i = 0; i < indices.length; i += 1) {
    if (options.signal?.aborted) {
      throw new Error("Cancelled PDF rendering.");
    }
    const pageNum = (indices[i] ?? 0) + 1;
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: options.scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    if (options.mimeType === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Could not encode page image."))),
        options.mimeType,
        options.mimeType === "image/png" ? undefined : options.quality / 100,
      );
    });
    outputs.push({ page: pageNum, blob, width: canvas.width, height: canvas.height });
    options.onProgress?.(i + 1, indices.length);
  }
  return outputs;
}

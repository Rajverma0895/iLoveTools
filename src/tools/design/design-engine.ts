export interface RgbaColor {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

export function parseHexColor(hex: string): RgbaColor | null {
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = parseInt(clean.charAt(0).repeat(2), 16);
    const g = parseInt(clean.charAt(1).repeat(2), 16);
    const b = parseInt(clean.charAt(2).repeat(2), 16);
    return { r, g, b, a: 1 };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return { r, g, b, a: 1 };
  }
  if (/^[0-9a-fA-F]{8}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = Math.round((parseInt(clean.slice(6, 8), 16) / 255) * 100) / 100;
    return { r, g, b, a };
  }
  return null;
}

export function rgbaToHex({ r, g, b, a }: RgbaColor, includeAlpha = false): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  const base = `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
  if (!includeAlpha || a >= 1) return base;
  return `${base}${toHex(a * 255)}`.toUpperCase();
}

export function rgbToHsl({ r, g, b }: RgbaColor): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export function rgbToHsv({ r, g, b }: RgbaColor): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    v: Math.round(v * 100),
  };
}

/**
 * Exact WCAG 2.2 relative luminance formula:
 * https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
 */
export function getRelativeLuminance({ r, g, b }: Pick<RgbaColor, "r" | "g" | "b">): number {
  const linearize = (channel: number) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function getWcagContrastRatio(fgHex: string, bgHex: string): number {
  const fg = parseHexColor(fgHex);
  const bg = parseHexColor(bgHex);
  if (!fg || !bg) return 1;
  const l1 = getRelativeLuminance(fg);
  const l2 = getRelativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function evaluateWcagContrast(fgHex: string, bgHex: string) {
  const ratio = getWcagContrastRatio(fgHex, bgHex);
  return {
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3.0,
    aaaNormal: ratio >= 7.0,
    aaaLarge: ratio >= 4.5,
    uiComponents: ratio >= 3.0,
  };
}

export function suggestAccessibleForeground(fgHex: string, bgHex: string, targetRatio = 4.5): string {
  const fg = parseHexColor(fgHex);
  const bg = parseHexColor(bgHex);
  if (!fg || !bg) return "#171717";
  const bgLum = getRelativeLuminance(bg);
  const hsl = rgbToHsl(fg);
  const goDarker = bgLum > 0.18;

  for (let step = 0; step <= 100; step += 1) {
    const testL = goDarker
      ? Math.max(0, hsl.l - step)
      : Math.min(100, hsl.l + step);
    const rgb = hslToRgb(hsl.h, hsl.s, testL);
    const candidate = rgbaToHex({ ...rgb, a: 1 });
    if (getWcagContrastRatio(candidate, bgHex) >= targetRatio) {
      return candidate;
    }
  }
  return goDarker ? "#000000" : "#FFFFFF";
}

export function generateColorScale(hex: string): Array<{ step: number; hex: string; contrastWhite: number; contrastDark: number }> {
  const rgb = parseHexColor(hex) ?? { r: 29, g: 78, b: 216, a: 1 };
  const hsl = rgbToHsl(rgb);
  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const lightnessMap: Record<number, number> = {
    50: 96,
    100: 91,
    200: 82,
    300: 71,
    400: 59,
    500: 48,
    600: 40,
    700: 32,
    800: 25,
    900: 19,
    950: 12,
  };

  return steps.map((step) => {
    const l = lightnessMap[step] ?? 50;
    const outRgb = hslToRgb(hsl.h, hsl.s, l);
    const outHex = rgbaToHex({ ...outRgb, a: 1 });
    return {
      step,
      hex: outHex,
      contrastWhite: getWcagContrastRatio(outHex, "#FFFFFF"),
      contrastDark: getWcagContrastRatio(outHex, "#171717"),
    };
  });
}

export function getColorHarmonies(hex: string) {
  const rgb = parseHexColor(hex) ?? { r: 29, g: 78, b: 216, a: 1 };
  const hsl = rgbToHsl(rgb);
  const shift = (deg: number) =>
    rgbaToHex({ ...hslToRgb((hsl.h + deg + 360) % 360, hsl.s, hsl.l), a: 1 });
  return {
    complementary: [hex.toUpperCase(), shift(180)],
    analogous: [shift(-30), hex.toUpperCase(), shift(30)],
    triadic: [hex.toUpperCase(), shift(120), shift(240)],
    splitComplementary: [hex.toUpperCase(), shift(150), shift(210)],
  };
}

export function optimizeSvgMarkup(
  rawSvg: string,
  options: { removeComments: boolean; removeMetadata: boolean; collapseWhitespace: boolean },
): string {
  let out = rawSvg.trim();
  if (options.removeComments) {
    out = out.replace(/<!--[\s\S]*?-->/g, "");
  }
  if (options.removeMetadata) {
    out = out
      .replace(/<\?xml[\s\S]*?\?>/gi, "")
      .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
      .replace(/<metadata[\s\S]*?<\/metadata>/gi, "")
      .replace(/<title[\s\S]*?<\/title>/gi, "")
      .replace(/<desc[\s\S]*?<\/desc>/gi, "");
  }
  if (options.collapseWhitespace) {
    out = out
      .replace(/>\s+</g, "><")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  return out;
}

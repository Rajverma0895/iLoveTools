"use client";

import * as React from "react";
import { Download, Shuffle } from "lucide-react";
import { ToolFileDropzone } from "@/components/file-upload/ToolFileDropzone";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  evaluateWcagContrast,
  generateColorScale,
  getColorHarmonies,
  optimizeSvgMarkup,
  parseHexColor,
  rgbToHsl,
  rgbToHsv,
  suggestAccessibleForeground,
} from "@/tools/design/design-engine";
import { createZipArchive } from "@/tools/files/files-engine";
import { buildUtmUrl, renderOgCardBlob } from "@/tools/social/social-engine";
import { sanitizeSvgToString } from "@/lib/security/sanitize";
import { downloadBlob, downloadText } from "@/lib/processing/file-io";
import { formatBytes } from "@/lib/utils/format";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { ToolWorkspaceProps } from "@/types/tools";

export default function DesignWorkspace({ tool, initialText, initialFiles }: ToolWorkspaceProps) {
  const notify = useWorkspaceStore((s) => s.notify);

  // Color & Contrast state
  const [hex, setHex] = React.useState<string>(() =>
    initialText && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(initialText.trim())
      ? initialText.trim()
      : "#1D4ED8",
  );
  const [bgHex, setBgHex] = React.useState("#FFFFFF");

  // Gradient
  const [gradType, setGradType] = React.useState<"linear" | "radial" | "conic">("linear");
  const [gradAngle, setGradAngle] = React.useState(135);
  const [gradStops, setGradStops] = React.useState([
    { color: "#1D4ED8", pos: 0 },
    { color: "#7C3AED", pos: 100 },
  ]);

  // Shadow & Radius
  const [shadowX, setShadowX] = React.useState(0);
  const [shadowY, setShadowY] = React.useState(12);
  const [shadowBlur, setShadowBlur] = React.useState(28);
  const [shadowSpread, setShadowSpread] = React.useState(-6);
  const [shadowOpacity, setShadowOpacity] = React.useState(0.18);
  const [radiusTL, setRadiusTL] = React.useState(14);
  const [radiusTR, setRadiusTR] = React.useState(14);
  const [radiusBR, setRadiusBR] = React.useState(14);
  const [radiusBL, setRadiusBL] = React.useState(14);

  // Grid / Flex / Unit
  const [layoutMode, setLayoutMode] = React.useState<"grid" | "flex" | "units">("grid");
  const [gridCols, setGridCols] = React.useState(3);
  const [layoutGap, setLayoutGap] = React.useState(16);
  const [flexJustify, setFlexJustify] = React.useState("space-between");
  const [flexAlign, setFlexAlign] = React.useState("center");
  const [unitPx, setUnitPx] = React.useState(16);
  const [rootPx, setRootPx] = React.useState(16);

  // Design tokens
  const [tokenBaseSize, setTokenBaseSize] = React.useState(16);

  // SVG Optimizer
  const [svgInput, setSvgInput] = React.useState<string>(
    initialText && initialText.includes("<svg")
      ? initialText
      : `<!-- Sample Icon -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">\n  <metadata>Editor metadata</metadata>\n  <rect x="4" y="4" width="56" height="56" rx="14" fill="#1D4ED8"/>\n  <path d="M20 44V20h6l12 16V20h6v24h-6L26 28v16h-6z" fill="#FFFFFF"/>\n</svg>`,
  );
  const [sanitizedSvgPreview, setSanitizedSvgPreview] = React.useState("");
  const [svgStripComments, setSvgStripComments] = React.useState(true);
  const [svgStripMeta, setSvgStripMeta] = React.useState(true);
  const [svgCollapseWs, setSvgCollapseWs] = React.useState(true);

  // Favicon
  const [faviconChar, setFaviconChar] = React.useState("N");
  const [faviconBg, setFaviconBg] = React.useState("#1D4ED8");
  const [faviconFg, setFaviconFg] = React.useState("#FFFFFF");
  const [faviconRadius, setFaviconRadius] = React.useState(22);
  const [faviconFile, setFaviconFile] = React.useState<File | null>(null);

  // QR Code
  const [qrKind, setQrKind] = React.useState<"url" | "text" | "wifi" | "email" | "phone">("url");
  const [qrValue, setQrValue] = React.useState(() =>
    initialText && /^https?:\/\//i.test(initialText.trim()) ? initialText.trim() : "https://example.com",
  );
  const [wifiSsid, setWifiSsid] = React.useState("Office-Guest");
  const [wifiPass, setWifiPass] = React.useState("");
  const [wifiAuth, setWifiAuth] = React.useState<"WPA" | "WEP" | "nopass">("WPA");
  const [qrEc, setQrEc] = React.useState<"L" | "M" | "Q" | "H">("M");
  const [qrFg, setQrFg] = React.useState("#171717");
  const [qrBg, setQrBg] = React.useState("#FFFFFF");
  const [qrMargin, setQrMargin] = React.useState(4);
  const [qrPngSize, setQrPngSize] = React.useState(512);
  const [qrSvgMarkup, setQrSvgMarkup] = React.useState("");

  // OG Image
  const [ogTitle, setOgTitle] = React.useState("Privacy-First Browser Utilities");
  const [ogSubtitle, setOgSubtitle] = React.useState("Fast, local-only processing for files, code, and everyday work.");
  const [ogBadge, setOgBadge] = React.useState("NEXUS WORKSPACE");
  const [ogDomain, setOgDomain] = React.useState("nexus-workspace.local");
  const [ogTheme, setOgTheme] = React.useState<"dark" | "light" | "indigo">("indigo");

  // UTM Builder
  const [utmBase, setUtmBase] = React.useState("https://example.com/launch");
  const [utmSource, setUtmSource] = React.useState("newsletter");
  const [utmMedium, setUtmMedium] = React.useState("email");
  const [utmCampaign, setUtmCampaign] = React.useState("spring_release");
  const [utmTerm, setUtmTerm] = React.useState("");
  const [utmContent, setUtmContent] = React.useState("");

  React.useEffect(() => {
    const f = initialFiles?.[0];
    if (!f) return;
    let active = true;
    if (tool.id === "svg-optimizer") {
      f.text()
        .then((t) => {
          if (active) setSvgInput(t);
        })
        .catch(() => {});
    } else if (tool.id === "favicon-generator") {
      Promise.resolve().then(() => {
        if (active) setFaviconFile(f);
      });
    }
    return () => {
      active = false;
    };
  }, [initialFiles, tool.id]);

  // SVG sanitization
  const optimizedSvg = React.useMemo(
    () =>
      optimizeSvgMarkup(svgInput, {
        removeComments: svgStripComments,
        removeMetadata: svgStripMeta,
        collapseWhitespace: svgCollapseWs,
      }),
    [svgCollapseWs, svgInput, svgStripComments, svgStripMeta],
  );

  React.useEffect(() => {
    if (tool.id !== "svg-optimizer") return;
    sanitizeSvgToString(optimizedSvg)
      .then(setSanitizedSvgPreview)
      .catch(() => setSanitizedSvgPreview(""));
  }, [optimizedSvg, tool.id]);

  // QR Payload
  const qrPayload = React.useMemo(() => {
    if (tool.id === "utm-builder") {
      const built = buildUtmUrl({
        baseUrl: utmBase,
        source: utmSource,
        medium: utmMedium,
        campaign: utmCampaign,
        term: utmTerm,
        content: utmContent,
      });
      return built.valid ? built.url ?? "" : "";
    }
    if (qrKind === "wifi") {
      return `WIFI:T:${wifiAuth};S:${wifiSsid};P:${wifiPass};;`;
    }
    if (qrKind === "email") return `mailto:${qrValue}`;
    if (qrKind === "phone") return `tel:${qrValue}`;
    return qrValue;
  }, [qrKind, qrValue, tool.id, utmBase, utmCampaign, utmContent, utmMedium, utmSource, utmTerm, wifiAuth, wifiPass, wifiSsid]);

  React.useEffect(() => {
    if (tool.id !== "qr-code-generator" && tool.id !== "utm-builder") return;
    if (!qrPayload.trim()) return;
    let active = true;
    import("qrcode")
      .then((QRCode) =>
        QRCode.toString(qrPayload, {
          type: "svg",
          errorCorrectionLevel: qrEc,
          margin: qrMargin,
          color: { dark: qrFg, light: qrBg },
        }),
      )
      .then(async (svg) => {
        const clean = await sanitizeSvgToString(svg);
        if (active) setQrSvgMarkup(clean);
      })
      .catch(() => {
        if (active) setQrSvgMarkup("");
      });
    return () => {
      active = false;
    };
  }, [qrBg, qrEc, qrFg, qrMargin, qrPayload, tool.id]);

  const effectiveQrSvgMarkup = qrPayload.trim() ? qrSvgMarkup : "";

  if (tool.id === "color-picker") {
    const rgba = parseHexColor(hex) ?? { r: 29, g: 78, b: 216, a: 1 };
    const hsl = rgbToHsl(rgba);
    const hsv = rgbToHsv(rgba);
    const harmonies = getColorHarmonies(hex);
    const scale = generateColorScale(hex);

    return (
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <h2 className="text-sm font-semibold">Color Controls</h2>
              <Button
                size="sm"
                variant="subtle"
                onClick={() => {
                  const rand = `#${Math.floor(Math.random() * 0xffffff)
                    .toString(16)
                    .padStart(6, "0")
                    .toUpperCase()}`;
                  setHex(rand);
                }}
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Random</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  aria-label="Pick color"
                  value={hex.length === 7 ? hex : "#1D4ED8"}
                  onChange={(e) => setHex(e.target.value.toUpperCase())}
                  className="h-14 w-20 cursor-pointer rounded border border-[var(--border-control)]"
                />
                <div className="flex-1">
                  <label htmlFor="color-hex-in" className="block text-xs text-[var(--text-secondary)]">HEX Value</label>
                  <input
                    id="color-hex-in"
                    type="text"
                    value={hex}
                    onChange={(e) => setHex(e.target.value)}
                    className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 text-xs">
                {[
                  ["HEX", hex.toUpperCase()],
                  ["RGB", `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`],
                  ["HSL", `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
                  ["HSV", `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`],
                  ["CSS Var", `--color-accent: ${hex.toUpperCase()};`],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
                    <div>
                      <span className="font-semibold text-[var(--text-muted)]">{label}: </span>
                      <span className="font-mono text-[var(--text-primary)]">{val}</span>
                    </div>
                    <CopyButton text={String(val)} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader><h2 className="text-sm font-semibold">Color Harmonies</h2></CardHeader>
              <CardContent className="space-y-3 text-xs">
                {Object.entries(harmonies).map(([name, swatches]) => (
                  <div key={name} className="space-y-1.5">
                    <div className="font-medium capitalize text-[var(--text-secondary)]">{name}</div>
                    <div className="grid grid-cols-3 gap-2">
                      {swatches.map((sw, idx) => (
                        <button
                          key={`${sw}-${idx}`}
                          type="button"
                          onClick={() => setHex(sw)}
                          className="flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 hover:border-[var(--border-control)]"
                        >
                          <span className="h-5 w-5 rounded border border-[var(--border-subtle)]" style={{ backgroundColor: sw }} />
                          <span className="font-mono">{sw}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><h2 className="text-sm font-semibold">Tints &amp; Shades Scale</h2></CardHeader>
              <CardContent className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
                {scale.map((s) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setHex(s.hex)}
                    title={`${s.step}: ${s.hex}`}
                    className="flex flex-col items-center gap-1 rounded p-1 hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="h-8 w-full rounded border border-[var(--border-subtle)]" style={{ backgroundColor: s.hex }} />
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">{s.step}</span>
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (tool.id === "contrast-checker") {
    const wcag = evaluateWcagContrast(hex, bgHex);
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader><h2 className="text-sm font-semibold">Color Pair</h2></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="wcag-fg" className="block text-xs font-medium text-[var(--text-secondary)]">Foreground Text</label>
                <div className="mt-1 flex gap-2">
                  <input type="color" aria-label="Foreground color picker" value={hex.length === 7 ? hex : "#1D4ED8"} onChange={(e) => setHex(e.target.value.toUpperCase())} className="h-9 w-10 rounded border" />
                  <input id="wcag-fg" type="text" value={hex} onChange={(e) => setHex(e.target.value)} className="min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono text-xs" />
                </div>
              </div>
              <div>
                <label htmlFor="wcag-bg" className="block text-xs font-medium text-[var(--text-secondary)]">Background</label>
                <div className="mt-1 flex gap-2">
                  <input type="color" aria-label="Background color picker" value={bgHex.length === 7 ? bgHex : "#FFFFFF"} onChange={(e) => setBgHex(e.target.value.toUpperCase())} className="h-9 w-10 rounded border" />
                  <input id="wcag-bg" type="text" value={bgHex} onChange={(e) => setBgHex(e.target.value)} className="min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono text-xs" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => { const tmp = hex; setHex(bgHex); setBgHex(tmp); }}>
                Swap Colors
              </Button>
              {!wcag.aaNormal ? (
                <Button size="sm" variant="primary" onClick={() => setHex(suggestAccessibleForeground(hex, bgHex, 4.5))}>
                  Suggest Passing Foreground (≥4.5:1)
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <h2 className="text-sm font-semibold">WCAG 2.2 Contrast Ratio</h2>
            <span className="font-mono text-xl font-bold text-[var(--text-primary)]">{wcag.ratio}:1</span>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-5" style={{ backgroundColor: bgHex, color: hex }}>
              <div className="text-lg font-semibold">Large Text Sample (18pt / 24px)</div>
              <p className="mt-1 text-sm">
                Regular body copy readability test at standard size against selected background.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {[
                ["AA Normal (≥4.5:1)", wcag.aaNormal],
                ["AA Large (≥3.0:1)", wcag.aaLarge],
                ["UI & Icons (≥3.0:1)", wcag.uiComponents],
                ["AAA Normal (≥7.0:1)", wcag.aaaNormal],
                ["AAA Large (≥4.5:1)", wcag.aaaLarge],
              ].map(([label, pass]) => (
                <div key={String(label)} className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
                  <span>{label}</span>
                  <Badge tone={pass ? "success" : "danger"}>{pass ? "PASS" : "FAIL"}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "gradient-generator") {
    const stopsCss = gradStops.map((s) => `${s.color} ${s.pos}%`).join(", ");
    const cssRule =
      gradType === "linear"
        ? `linear-gradient(${gradAngle}deg, ${stopsCss})`
        : gradType === "radial"
          ? `radial-gradient(circle, ${stopsCss})`
          : `conic-gradient(from ${gradAngle}deg, ${stopsCss})`;

    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader><h2 className="text-sm font-semibold">Gradient Stops</h2></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <select aria-label="Gradient type" value={gradType} onChange={(e) => setGradType(e.target.value as typeof gradType)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm">
                <option value="linear">Linear</option>
                <option value="radial">Radial</option>
                <option value="conic">Conic</option>
              </select>
              {gradType !== "radial" ? (
                <input aria-label="Angle degrees" type="number" min={0} max={360} value={gradAngle} onChange={(e) => setGradAngle(Number(e.target.value))} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm" />
              ) : null}
            </div>

            {gradStops.map((stop, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input type="color" aria-label={`Stop ${idx + 1} color`} value={stop.color} onChange={(e) => setGradStops((prev) => prev.map((s, i) => (i === idx ? { ...s, color: e.target.value } : s)))} className="h-9 w-12 rounded border" />
                <input type="range" aria-label={`Stop ${idx + 1} position`} min={0} max={100} value={stop.pos} onChange={(e) => setGradStops((prev) => prev.map((s, i) => (i === idx ? { ...s, pos: Number(e.target.value) } : s)))} className="flex-1" />
                <span className="w-10 font-mono text-xs">{stop.pos}%</span>
              </div>
            ))}

            <div className="flex gap-2">
              {gradStops.length < 6 ? (
                <Button size="sm" variant="secondary" onClick={() => setGradStops((s) => [...s, { color: "#10B981", pos: 100 }])}>
                  + Add Stop
                </Button>
              ) : null}
              <CopyButton text={`background: ${cssRule};`} label="Copy CSS" />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3 lg:col-span-7">
          <div className="h-64 rounded-[var(--radius-lg)] border border-[var(--border-subtle)]" style={{ background: cssRule }} />
          <pre className="overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono text-xs">
            background: {cssRule};
          </pre>
        </div>
      </div>
    );
  }

  if (tool.id === "box-shadow-radius") {
    const shadowCss = `${shadowX}px ${shadowY}px ${shadowBlur}px ${shadowSpread}px rgba(0, 0, 0, ${shadowOpacity})`;
    const radiusCss = `${radiusTL}px ${radiusTR}px ${radiusBR}px ${radiusBL}px`;
    const fullCss = `box-shadow: ${shadowCss};\nborder-radius: ${radiusCss};`;
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader><h2 className="text-sm font-semibold">Shadow &amp; Corner Controls</h2><CopyButton text={fullCss} label="Copy CSS" /></CardHeader>
          <CardContent className="space-y-3 text-xs">
            {(
              [
                ["Offset X", shadowX, setShadowX, -40, 40, 1],
                ["Offset Y", shadowY, setShadowY, -40, 40, 1],
                ["Blur", shadowBlur, setShadowBlur, 0, 80, 1],
                ["Spread", shadowSpread, setShadowSpread, -30, 30, 1],
              ] as const
            ).map(([label, val, setter, min, max, step]) => (
              <div key={label} className="flex items-center gap-3">
                <span className="w-20 text-[var(--text-secondary)]">{label} ({val}px)</span>
                <input type="range" aria-label={label} min={min} max={max} step={step} value={val} onChange={(e) => setter(Number(e.target.value))} className="flex-1" />
              </div>
            ))}
            <div className="flex items-center gap-3">
              <span className="w-20 text-[var(--text-secondary)]">Opacity ({Math.round(shadowOpacity * 100)}%)</span>
              <input type="range" aria-label="Shadow opacity" min={0} max={0.6} step={0.02} value={shadowOpacity} onChange={(e) => setShadowOpacity(Number(e.target.value))} className="flex-1" />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <input aria-label="Top-left radius" type="number" min={0} max={100} value={radiusTL} onChange={(e) => setRadiusTL(Number(e.target.value))} className="min-h-8 rounded border border-[var(--border-control)] px-2" />
              <input aria-label="Top-right radius" type="number" min={0} max={100} value={radiusTR} onChange={(e) => setRadiusTR(Number(e.target.value))} className="min-h-8 rounded border border-[var(--border-control)] px-2" />
              <input aria-label="Bottom-left radius" type="number" min={0} max={100} value={radiusBL} onChange={(e) => setRadiusBL(Number(e.target.value))} className="min-h-8 rounded border border-[var(--border-control)] px-2" />
              <input aria-label="Bottom-right radius" type="number" min={0} max={100} value={radiusBR} onChange={(e) => setRadiusBR(Number(e.target.value))} className="min-h-8 rounded border border-[var(--border-control)] px-2" />
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-10 lg:col-span-7">
          <div
            className="flex h-44 w-64 items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-medium"
            style={{ boxShadow: shadowCss, borderRadius: radiusCss }}
          >
            Preview Surface
          </div>
          <pre className="mt-6 w-full overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono text-xs">
            {fullCss}
          </pre>
        </div>
      </div>
    );
  }

  if (tool.id === "css-layout-playground") {
    const cssSnippet =
      layoutMode === "grid"
        ? `display: grid;\ngrid-template-columns: repeat(${gridCols}, minmax(0, 1fr));\ngap: ${layoutGap}px;`
        : `display: flex;\nflex-wrap: wrap;\njustify-content: ${flexJustify};\nalign-items: ${flexAlign};\ngap: ${layoutGap}px;`;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={layoutMode === "grid" ? "primary" : "secondary"} onClick={() => setLayoutMode("grid")}>CSS Grid</Button>
          <Button size="sm" variant={layoutMode === "flex" ? "primary" : "secondary"} onClick={() => setLayoutMode("flex")}>Flexbox</Button>
          <Button size="sm" variant={layoutMode === "units" ? "primary" : "secondary"} onClick={() => setLayoutMode("units")}>CSS Unit Converter</Button>
        </div>

        {layoutMode === "units" ? (
          <Card>
            <CardContent className="grid gap-4 pt-4 sm:grid-cols-2">
              <div>
                <label htmlFor="px-val" className="block text-xs text-[var(--text-secondary)]">Pixels (px)</label>
                <input id="px-val" type="number" value={unitPx} onChange={(e) => setUnitPx(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
              <div>
                <label htmlFor="root-px" className="block text-xs text-[var(--text-secondary)]">Root Base Font Size (px)</label>
                <input id="root-px" type="number" min={8} value={rootPx} onChange={(e) => setRootPx(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
              <div className="font-mono text-sm sm:col-span-2">
                {unitPx}px = <strong>{(unitPx / Math.max(1, rootPx)).toFixed(4)}rem</strong> = <strong>{(unitPx * 0.75).toFixed(2)}pt</strong>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
              {layoutMode === "grid" ? (
                <label className="flex items-center gap-2">
                  <span>Columns:</span>
                  <input type="number" min={1} max={6} value={gridCols} onChange={(e) => setGridCols(Math.max(1, Math.min(6, Number(e.target.value))))} className="w-16 rounded border border-[var(--border-control)] px-2 py-1" />
                </label>
              ) : (
                <>
                  <select aria-label="Justify content" value={flexJustify} onChange={(e) => setFlexJustify(e.target.value)} className="rounded border border-[var(--border-control)] px-2 py-1">
                    {["flex-start", "center", "flex-end", "space-between", "space-around"].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <select aria-label="Align items" value={flexAlign} onChange={(e) => setFlexAlign(e.target.value)} className="rounded border border-[var(--border-control)] px-2 py-1">
                    {["stretch", "flex-start", "center", "flex-end"].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </>
              )}
              <label className="flex items-center gap-2">
                <span>Gap ({layoutGap}px):</span>
                <input type="range" min={0} max={40} value={layoutGap} onChange={(e) => setLayoutGap(Number(e.target.value))} />
              </label>
              <CopyButton text={cssSnippet} label="Copy CSS" />
            </div>

            <div
              className="min-h-48 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
              style={
                layoutMode === "grid"
                  ? { display: "grid", gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`, gap: `${layoutGap}px` }
                  : { display: "flex", flexWrap: "wrap", justifyContent: flexJustify, alignItems: flexAlign, gap: `${layoutGap}px` }
              }
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="flex h-14 min-w-20 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 font-mono text-xs font-semibold">
                  Item {n}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (tool.id === "design-token-generator") {
    const scale = generateColorScale(hex);
    const cssVars = scale.map((s) => `  --color-primary-${s.step}: ${s.hex};`).join("\n");
    const jsonTokens = JSON.stringify(
      {
        colors: Object.fromEntries(scale.map((s) => [s.step, s.hex])),
        fontSizes: {
          sm: `${Math.round(tokenBaseSize * 0.875)}px`,
          base: `${tokenBaseSize}px`,
          lg: `${Math.round(tokenBaseSize * 1.25)}px`,
          xl: `${Math.round(tokenBaseSize * 1.5)}px`,
        },
      },
      null,
      2,
    );

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input type="color" aria-label="Brand color" value={hex.length === 7 ? hex : "#1D4ED8"} onChange={(e) => setHex(e.target.value.toUpperCase())} className="h-9 w-12 rounded border" />
          <input aria-label="Base font size" type="number" min={12} max={24} value={tokenBaseSize} onChange={(e) => setTokenBaseSize(Number(e.target.value))} className="min-h-9 w-24 rounded border border-[var(--border-control)] px-2 text-sm" />
          <CopyButton text={`:root {\n${cssVars}\n}`} label="Copy CSS Variables" />
          <CopyButton text={jsonTokens} label="Copy JSON Tokens" />
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {scale.map((s) => (
            <div key={s.step} className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded border" style={{ backgroundColor: s.hex }} />
                <div className="font-mono">
                  <div className="font-semibold">{s.step}</div>
                  <div className="text-[var(--text-muted)]">{s.hex}</div>
                </div>
              </div>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">{s.contrastWhite}:1</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tool.id === "svg-optimizer") {
    const savedPct = Math.round(((svgInput.length - optimizedSvg.length) / Math.max(1, svgInput.length)) * 100);
    return (
      <div className="space-y-4">
        <ToolFileDropzone accept=".svg,image/svg+xml" label="Drop an .svg file" onFiles={(f) => { const first = f[0]; if (first) first.text().then(setSvgInput); }} compact />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={svgStripComments} onChange={(e) => setSvgStripComments(e.target.checked)} /> Strip comments</label>
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={svgStripMeta} onChange={(e) => setSvgStripMeta(e.target.checked)} /> Strip metadata &amp; DOCTYPE</label>
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={svgCollapseWs} onChange={(e) => setSvgCollapseWs(e.target.checked)} /> Collapse whitespace</label>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="success">{formatBytes(optimizedSvg.length)} ({savedPct}% smaller)</Badge>
            <CopyButton text={optimizedSvg} label="Copy SVG" />
            <Button size="sm" variant="primary" onClick={() => downloadText(optimizedSvg, "optimized.svg", "image/svg+xml")}>
              Download
            </Button>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <textarea aria-label="SVG source" rows={11} value={svgInput} onChange={(e) => setSvgInput(e.target.value)} className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-xs" />
          <div className="flex min-h-60 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6">
            {sanitizedSvgPreview ? (
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitizedSvgPreview)}`}
                alt="Sanitized SVG preview"
                className="max-h-52 max-w-full object-contain"
              />
            ) : (
              <span className="text-xs text-[var(--text-muted)]">Enter valid SVG markup to preview.</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (tool.id === "favicon-generator") {
    const generateBundle = async () => {
      const sizes = [16, 32, 180, 192, 512];
      const entries: Array<{ path: string; data: Blob | string }> = [];
      let sourceImg: ImageBitmap | null = null;
      if (faviconFile) {
        sourceImg = await createImageBitmap(faviconFile);
      }

      for (const size of sizes) {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d")!;
        if (sourceImg) {
          ctx.drawImage(sourceImg, 0, 0, size, size);
        } else {
          const r = (size * faviconRadius) / 100;
          ctx.fillStyle = faviconBg;
          ctx.beginPath();
          ctx.roundRect(0, 0, size, size, r);
          ctx.fill();
          ctx.fillStyle = faviconFg;
          ctx.font = `700 ${Math.round(size * 0.56)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText((faviconChar || "N").slice(0, 2), size / 2, size / 2 + size * 0.03);
        }
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas failed"))), "image/png"),
        );
        entries.push({ path: `icon-${size}.png`, data: blob });
      }
      sourceImg?.close();

      entries.push({
        path: "manifest-snippet.json",
        data: JSON.stringify(
          {
            icons: [
              { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
              { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
            ],
          },
          null,
          2,
        ),
      });

      const zip = await createZipArchive(entries);
      downloadBlob(zip, "favicons-bundle.zip");
      notify("Generated favicon & PWA icon ZIP", "success");
    };

    return (
      <div className="space-y-4">
        <ToolFileDropzone accept="image/*" label="Optional: drop square logo image (or use Monogram below)" onFiles={(f) => setFaviconFile(f[0] ?? null)} compact />
        <Card>
          <CardContent className="grid gap-4 pt-4 sm:grid-cols-4">
            <div>
              <label htmlFor="fav-char" className="block text-xs text-[var(--text-secondary)]">Monogram Text</label>
              <input id="fav-char" type="text" maxLength={2} value={faviconChar} onChange={(e) => setFaviconChar(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] px-2.5 text-sm" />
            </div>
            <div>
              <label htmlFor="fav-bg" className="block text-xs text-[var(--text-secondary)]">Background</label>
              <input id="fav-bg" type="color" value={faviconBg} onChange={(e) => setFaviconBg(e.target.value)} className="mt-1 h-9 w-full rounded border" />
            </div>
            <div>
              <label htmlFor="fav-fg" className="block text-xs text-[var(--text-secondary)]">Text Color</label>
              <input id="fav-fg" type="color" value={faviconFg} onChange={(e) => setFaviconFg(e.target.value)} className="mt-1 h-9 w-full rounded border" />
            </div>
            <div>
              <label htmlFor="fav-rad" className="block text-xs text-[var(--text-secondary)]">Corner Radius ({faviconRadius}%)</label>
              <input id="fav-rad" type="range" min={0} max={50} value={faviconRadius} onChange={(e) => setFaviconRadius(Number(e.target.value))} className="mt-2.5 w-full" />
            </div>
          </CardContent>
        </Card>
        <Button variant="primary" onClick={() => void generateBundle()}>
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Generate &amp; Download Icon Pack (ZIP)</span>
        </Button>
      </div>
    );
  }

  if (tool.id === "og-image-generator") {
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader><h2 className="text-sm font-semibold">Open Graph Card Settings</h2></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <label htmlFor="og-badge" className="block text-xs text-[var(--text-secondary)]">Category / Eyebrow</label>
              <input id="og-badge" type="text" value={ogBadge} onChange={(e) => setOgBadge(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
            </div>
            <div>
              <label htmlFor="og-title" className="block text-xs text-[var(--text-secondary)]">Headline</label>
              <input id="og-title" type="text" value={ogTitle} onChange={(e) => setOgTitle(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
            </div>
            <div>
              <label htmlFor="og-sub" className="block text-xs text-[var(--text-secondary)]">Subtitle</label>
              <textarea id="og-sub" rows={2} value={ogSubtitle} onChange={(e) => setOgSubtitle(e.target.value)} className="mt-1 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="og-dom" className="block text-xs text-[var(--text-secondary)]">Domain</label>
                <input id="og-dom" type="text" value={ogDomain} onChange={(e) => setOgDomain(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              </div>
              <div>
                <label htmlFor="og-theme" className="block text-xs text-[var(--text-secondary)]">Theme</label>
                <select id="og-theme" value={ogTheme} onChange={(e) => setOgTheme(e.target.value as typeof ogTheme)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm">
                  <option value="indigo">Indigo Gradient</option>
                  <option value="dark">Dark Slate</option>
                  <option value="light">Clean Light</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                variant="primary"
                onClick={async () => {
                  const blob = await renderOgCardBlob({ title: ogTitle, subtitle: ogSubtitle, badge: ogBadge, domain: ogDomain, theme: ogTheme }, "image/png");
                  downloadBlob(blob, "og-image-1200x630.png");
                }}
              >
                Download 1200×630 PNG
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-7">
          <div
            className="flex aspect-[1200/630] flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8"
            style={{
              background:
                ogTheme === "dark"
                  ? "#111111"
                  : ogTheme === "light"
                    ? "#FAFAFA"
                    : "linear-gradient(135deg, #1E1B4B, #1D4ED8)",
              color: ogTheme === "light" ? "#171717" : "#FAFAFA",
            }}
          >
            <div>
              {ogBadge ? (
                <span className="inline-block rounded bg-blue-500/20 px-2.5 py-1 text-xs font-semibold tracking-wider">
                  {ogBadge}
                </span>
              ) : null}
              <h2 className="mt-4 text-2xl font-bold leading-tight sm:text-3xl">{ogTitle}</h2>
              <p className="mt-2 text-sm opacity-80">{ogSubtitle}</p>
            </div>
            <div className="font-mono text-xs opacity-75">{ogDomain}</div>
          </div>
        </div>
      </div>
    );
  }

  // QR Code Generator & UTM Builder
  const utmResult = tool.id === "utm-builder"
    ? buildUtmUrl({
        baseUrl: utmBase,
        source: utmSource,
        medium: utmMedium,
        campaign: utmCampaign,
        term: utmTerm,
        content: utmContent,
      })
    : null;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-6">
        <CardHeader>
          <h2 className="text-sm font-semibold">
            {tool.id === "utm-builder" ? "UTM Campaign Parameters" : "QR Payload & Style"}
          </h2>
        </CardHeader>
        <CardContent className="space-y-3">
          {tool.id === "utm-builder" ? (
            <>
              <div>
                <label htmlFor="utm-base" className="block text-xs font-medium text-[var(--text-secondary)]">Destination URL *</label>
                <input id="utm-base" type="url" value={utmBase} onChange={(e) => setUtmBase(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="utm-src" className="block text-xs text-[var(--text-secondary)]">Source (`utm_source`)</label>
                  <input id="utm-src" type="text" value={utmSource} onChange={(e) => setUtmSource(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="utm-med" className="block text-xs text-[var(--text-secondary)]">Medium (`utm_medium`)</label>
                  <input id="utm-med" type="text" value={utmMedium} onChange={(e) => setUtmMedium(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="utm-camp" className="block text-xs text-[var(--text-secondary)]">Campaign (`utm_campaign`)</label>
                  <input id="utm-camp" type="text" value={utmCampaign} onChange={(e) => setUtmCampaign(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="utm-term" className="block text-xs text-[var(--text-secondary)]">Term (optional)</label>
                  <input id="utm-term" type="text" value={utmTerm} onChange={(e) => setUtmTerm(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="utm-cont" className="block text-xs text-[var(--text-secondary)]">Content (optional)</label>
                  <input id="utm-cont" type="text" value={utmContent} onChange={(e) => setUtmContent(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                </div>
              </div>
              {utmResult && !utmResult.valid ? (
                <p role="alert" className="text-xs text-[var(--danger)]">{utmResult.error}</p>
              ) : (
                <div className="space-y-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <div className="break-all font-mono text-xs">{utmResult?.url}</div>
                  <CopyButton text={utmResult?.url ?? ""} label="Copy Campaign URL" />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qr-type" className="block text-xs text-[var(--text-secondary)]">Type</label>
                  <select id="qr-type" value={qrKind} onChange={(e) => setQrKind(e.target.value as typeof qrKind)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm">
                    <option value="url">Link / URL</option>
                    <option value="text">Plain Text</option>
                    <option value="wifi">Wi-Fi Network</option>
                    <option value="email">Email</option>
                    <option value="phone">Phone</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="qr-ec" className="block text-xs text-[var(--text-secondary)]">Error Correction</label>
                  <select id="qr-ec" value={qrEc} onChange={(e) => setQrEc(e.target.value as typeof qrEc)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm">
                    <option value="L">L (7%)</option>
                    <option value="M">M (15%)</option>
                    <option value="Q">Q (25%)</option>
                    <option value="H">H (30%)</option>
                  </select>
                </div>
              </div>

              {qrKind === "wifi" ? (
                <div className="grid grid-cols-3 gap-2">
                  <input aria-label="Wi-Fi SSID" type="text" value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} placeholder="SSID" className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs" />
                  <input aria-label="Wi-Fi Password" type="text" value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} placeholder="Password" className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs" />
                  <select aria-label="Wi-Fi Auth" value={wifiAuth} onChange={(e) => setWifiAuth(e.target.value as typeof wifiAuth)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs">
                    <option value="WPA">WPA/WPA2</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">Open</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="qr-val" className="block text-xs text-[var(--text-secondary)]">Content</label>
                  <input id="qr-val" type="text" value={qrValue} onChange={(e) => setQrValue(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qr-fg" className="block text-xs text-[var(--text-secondary)]">Foreground</label>
                  <input id="qr-fg" type="color" value={qrFg} onChange={(e) => setQrFg(e.target.value)} className="mt-1 h-9 w-full rounded border" />
                </div>
                <div>
                  <label htmlFor="qr-bg" className="block text-xs text-[var(--text-secondary)]">Background</label>
                  <input id="qr-bg" type="color" value={qrBg} onChange={(e) => setQrBg(e.target.value)} className="mt-1 h-9 w-full rounded border" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qr-margin" className="block text-xs text-[var(--text-secondary)]">Quiet Zone ({qrMargin})</label>
                  <input id="qr-margin" type="range" min={0} max={10} value={qrMargin} onChange={(e) => setQrMargin(Number(e.target.value))} className="mt-2 w-full" />
                </div>
                <div>
                  <label htmlFor="qr-size" className="block text-xs text-[var(--text-secondary)]">PNG Size ({qrPngSize}px)</label>
                  <input id="qr-size" type="range" min={128} max={1024} step={64} value={qrPngSize} onChange={(e) => setQrPngSize(Number(e.target.value))} className="mt-2 w-full" />
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-6">
        <CardHeader>
          <h2 className="text-sm font-semibold">Live QR Preview</h2>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={!effectiveQrSvgMarkup}
              onClick={() => downloadText(effectiveQrSvgMarkup, "qrcode.svg", "image/svg+xml")}
            >
              SVG
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!qrPayload}
              onClick={async () => {
                const QRCode = await import("qrcode");
                const dataUrl = await QRCode.toDataURL(qrPayload, {
                  width: qrPngSize,
                  errorCorrectionLevel: qrEc,
                  margin: qrMargin,
                  color: { dark: qrFg, light: qrBg },
                });
                const res = await fetch(dataUrl);
                downloadBlob(await res.blob(), "qrcode.png");
              }}
            >
              PNG
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex min-h-72 flex-col items-center justify-center gap-3">
          {effectiveQrSvgMarkup ? (
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(effectiveQrSvgMarkup)}`}
              alt={`QR code encoding ${qrPayload}`}
              className="h-56 w-56 rounded border border-[var(--border-subtle)] bg-white p-2"
            />
          ) : (
            <span className="text-xs text-[var(--text-muted)]">Enter valid content to render QR code.</span>
          )}
          <span className="font-mono text-xs text-[var(--text-muted)]">
            {new TextEncoder().encode(qrPayload).length} bytes payload
          </span>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import * as React from "react";
import { CheckCircle2, Globe, Lock, ShieldCheck, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { siteConfig } from "@/config/site";

interface CapabilityCheck {
  label: string;
  supported: boolean;
  detail: string;
}

const emptySubscribe = () => () => {};

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export default function PrivacyPage() {
  const isClient = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const online = React.useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

  const checks: CapabilityCheck[] = React.useMemo(() => {
    if (!isClient) return [];
    return [
      {
        label: "Web Crypto API (crypto.subtle & CSPRNG)",
        supported:
          Boolean(window.crypto?.subtle) &&
          typeof window.crypto?.getRandomValues === "function",
        detail: "Powers SHA-256/512 hashing, HMAC, file checksums, and unbiased passwords.",
      },
      {
        label: "IndexedDB Local Persistence",
        supported: typeof indexedDB !== "undefined",
        detail: "Stores favorites, recent tool history, and saved workflows locally.",
      },
      {
        label: "Web Audio API (AudioContext)",
        supported: typeof AudioContext !== "undefined",
        detail: "Enables local waveform inspection, trimming, and PCM WAV export.",
      },
      {
        label: "HTML5 Canvas / ImageBitmap",
        supported:
          typeof HTMLCanvasElement !== "undefined" && typeof createImageBitmap === "function",
        detail: "Enables local image compression, resizing, cropping, and palette extraction.",
      },
      {
        label: "Web Workers",
        supported: typeof Worker !== "undefined",
        detail: "Supports background offloading for large client-side workloads.",
      },
      {
        label: "Service Worker (Offline Shell)",
        supported: "serviceWorker" in navigator,
        detail: "Caches static assets in production builds for offline availability.",
      },
    ];
  }, [isClient]);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-2 border-b border-[var(--border-subtle)] pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="success">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Privacy-First Architecture</span>
          </Badge>
          <Badge tone={online ? "neutral" : "warning"}>
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{online ? "Browser Online" : "Offline Mode Active"}</span>
          </Badge>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Privacy Policy, Security &amp; Architecture
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {siteConfig.name} is engineered so your files, code, credentials, and financial numbers stay on your own computer.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Lock className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />
              <span>Local-First Execution</span>
            </h2>
          </CardHeader>
          <CardContent className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <p>
              Image transformations, PDF assembly/splitting, ZIP compression/extraction, CSV/Excel analysis, code formatting, cryptographic hashing, and media decoding execute directly in your browser using standard Web APIs.
            </p>
            <p>
              Dropped files are read via `File.slice()` and `ArrayBuffer` in RAM and released when cleared or closed.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Zero Telemetry &amp; Honest Badges</span>
            </h2>
          </CardHeader>
          <CardContent className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <p>
              {siteConfig.name} embeds zero third-party analytics scripts, advertising trackers, or error telemetry beacons.
            </p>
            <p>
              Tools that offer an optional external lookup—such as Currency Converter fetching live European Central Bank rates via `api.frankfurter.app`—display an explicit <strong>Hybrid</strong> badge and perform the request only when you click the fetch button.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Security Safeguards &amp; Honest Limitations
        </h2>
        <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm leading-relaxed text-[var(--text-secondary)]">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Untrusted Input Handling:</strong> Markdown and SVG previews sanitize HTML/SVG payloads before rendering (`setHTML` / DOMPurify) to block embedded scripts and event handlers.
            </li>
            <li>
              <strong>No Dynamic Code Evaluation:</strong> Expressions in the Scientific Calculator use a recursive-descent parser; workflow configs are declarative JSON—never `eval()` or `new Function()`.
            </li>
            <li>
              <strong>Magic-Byte Verification:</strong> Universal file detection inspects leading file bytes rather than trusting browser MIME strings or file extensions.
            </li>
            <li>
              <strong>ZIP Bomb Protection:</strong> Archive extraction enforces strict maximum entry counts ({siteConfig.limits.maxZipExtractEntries}) and decompressed byte ceilings ({siteConfig.limits.maxZipExtractMb} MB).
            </li>
            <li>
              <strong>Cryptographic Honesty:</strong> Decoding a JWT or X.509 certificate inspects structure only and never implies trust chain verification without external cryptographic verification.
            </li>
          </ul>
        </div>
      </section>

      <section id="diagnostics" className="space-y-3">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Live Browser Capabilities Check
        </h2>
        <div className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {checks.map((check) => (
            <div key={check.label} className="flex items-start justify-between gap-4 px-4 py-3">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">{check.label}</div>
                <div className="text-xs text-[var(--text-secondary)]">{check.detail}</div>
              </div>
              {check.supported ? (
                <Badge tone="success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Available</span>
                </Badge>
              ) : (
                <Badge tone="danger">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unavailable</span>
                </Badge>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

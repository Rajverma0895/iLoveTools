"use client";

import * as React from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  auditSecurityHeadersText,
  computeTextHashes,
  estimatePasswordStrength,
  generatePassphrase,
  generatePassword,
  generateRandomBytesHex,
  parsePemCertificate,
  redactSensitiveText,
  secureRandomInt,
} from "@/tools/security/security-engine";
import { utf8ToBase64 } from "@/tools/developer/dev-engine";
import type { ToolWorkspaceProps } from "@/types/tools";

function buildBatchList(opts: {
  mode: "password" | "passphrase" | "hex";
  len: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  noLook: boolean;
  count: number;
}): Array<{ value: string; entropy: number }> {
  const count = Math.max(1, Math.min(20, opts.count));
  const list: Array<{ value: string; entropy: number }> = [];
  for (let i = 0; i < count; i += 1) {
    if (opts.mode === "password") {
      try {
        const g = generatePassword({
          length: opts.len,
          lowercase: opts.lower,
          uppercase: opts.upper,
          digits: opts.digits,
          symbols: opts.symbols,
          avoidLookalikes: opts.noLook,
        });
        list.push({ value: g.password, entropy: g.entropyBits });
      } catch {
        list.push({ value: "Select at least one character set", entropy: 0 });
        break;
      }
    } else if (opts.mode === "passphrase") {
      const g = generatePassphrase(Math.max(3, Math.min(10, Math.round(opts.len / 4))), "-", true);
      list.push({ value: g.passphrase, entropy: g.entropyBits });
    } else {
      const bytes = Math.max(8, Math.min(64, opts.len));
      list.push({ value: generateRandomBytesHex(bytes), entropy: bytes * 8 });
    }
  }
  return list;
}

export default function SecurityWorkspace({ tool, initialText }: ToolWorkspaceProps) {
  // Password Generator
  const [pwMode, setPwMode] = React.useState<"password" | "passphrase" | "hex">("password");
  const [pwLen, setPwLen] = React.useState(20);
  const [pwLower, setPwLower] = React.useState(true);
  const [pwUpper, setPwUpper] = React.useState(true);
  const [pwDigits, setPwDigits] = React.useState(true);
  const [pwSymbols, setPwSymbols] = React.useState(true);
  const [pwNoLook, setPwNoLook] = React.useState(true);
  const [pwCount, setPwCount] = React.useState(5);
  const [pwBatch, setPwBatch] = React.useState<Array<{ value: string; entropy: number }>>([]);

  React.useEffect(() => {
    if (tool.id !== "password-generator") return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setPwBatch(
        buildBatchList({
          mode: "password",
          len: 20,
          lower: true,
          upper: true,
          digits: true,
          symbols: true,
          noLook: true,
          count: 5,
        }),
      );
    });
    return () => {
      active = false;
    };
  }, [tool.id]);

  // Password Strength
  const [testPassword, setTestPassword] = React.useState("");
  const [showTestPw, setShowTestPw] = React.useState(false);

  // Hash & HMAC
  const [hashInput, setHashInput] = React.useState(initialText || "nexus");
  const [hashEncoding, setHashEncoding] = React.useState<"hex" | "base64">("hex");
  const [hashUpper, setHashUpper] = React.useState(false);
  const [hmacSecret, setHmacSecret] = React.useState("");
  const [digests, setDigests] = React.useState<Array<{ algorithm: string; digest: string }>>([]);

  // CSP & Headers
  const [cspDefault, setCspDefault] = React.useState("'self'");
  const [cspScript, setCspScript] = React.useState("'self'");
  const [cspImg, setCspImg] = React.useState("'self' blob: data:");
  const [cspFrame, setCspFrame] = React.useState("'none'");
  const [rawHeadersInput, setRawHeadersInput] = React.useState(
    "Content-Security-Policy: default-src 'self'; frame-ancestors 'none'\nX-Content-Type-Options: nosniff\nReferrer-Policy: strict-origin-when-cross-origin",
  );

  // Redaction
  const [redactInput, setRedactInput] = React.useState(
    initialText || "User alice@example.com logged in from 192.168.1.45 using key sk_test_1234567890abcdef",
  );
  const [redEmails, setRedEmails] = React.useState(true);
  const [redPhones, setRedPhones] = React.useState(true);
  const [redIpv4, setRedIpv4] = React.useState(true);
  const [redSecrets, setRedSecrets] = React.useState(true);
  const [redCards, setRedCards] = React.useState(true);
  const [redPartial, setRedPartial] = React.useState(false);

  // PEM Certificate
  const [pemInput, setPemInput] = React.useState("");

  // Random & Data URI
  const [randMin, setRandMin] = React.useState(1);
  const [randMax, setRandMax] = React.useState(100);
  const [randDraw, setRandDraw] = React.useState<number | null>(null);
  const [dataUriText, setDataUriText] = React.useState("Hello NEXUS");
  const [dataUriMime, setDataUriMime] = React.useState("text/plain;charset=utf-8");

  const regeneratePasswords = React.useCallback(
    (overrides?: Partial<Parameters<typeof buildBatchList>[0]>) => {
      setPwBatch(
        buildBatchList({
          mode: overrides?.mode ?? pwMode,
          len: overrides?.len ?? pwLen,
          lower: overrides?.lower ?? pwLower,
          upper: overrides?.upper ?? pwUpper,
          digits: overrides?.digits ?? pwDigits,
          symbols: overrides?.symbols ?? pwSymbols,
          noLook: overrides?.noLook ?? pwNoLook,
          count: overrides?.count ?? pwCount,
        }),
      );
    },
    [pwCount, pwDigits, pwLen, pwLower, pwMode, pwNoLook, pwSymbols, pwUpper],
  );

  React.useEffect(() => {
    if (tool.id !== "hash-hmac-generator") return;
    let active = true;
    computeTextHashes(hashInput, {
      encoding: hashEncoding,
      uppercase: hashUpper,
      hmacSecret: hmacSecret || undefined,
    })
      .then((res) => {
        if (active) setDigests(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hashEncoding, hashInput, hashUpper, hmacSecret, tool.id]);

  if (tool.id === "password-generator") {
    const primary = pwBatch[0];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={pwMode === "password" ? "primary" : "secondary"} onClick={() => { setPwMode("password"); regeneratePasswords({ mode: "password" }); }}>Password</Button>
          <Button size="sm" variant={pwMode === "passphrase" ? "primary" : "secondary"} onClick={() => { setPwMode("passphrase"); regeneratePasswords({ mode: "passphrase" }); }}>Passphrase</Button>
          <Button size="sm" variant={pwMode === "hex" ? "primary" : "secondary"} onClick={() => { setPwMode("hex"); regeneratePasswords({ mode: "hex" }); }}>Random Hex Key</Button>
        </div>

        <Card>
          <CardContent className="space-y-4 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="min-w-0 flex-1 break-all font-mono text-lg font-semibold text-[var(--text-primary)]">
                {primary?.value}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge tone="success">{primary?.entropy ?? 0} bits entropy</Badge>
                <CopyButton text={primary?.value ?? ""} />
                <Button size="sm" variant="primary" onClick={() => regeneratePasswords()}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New</span>
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pw-len" className="block text-xs text-[var(--text-secondary)]">
                  {pwMode === "hex" ? `Bytes (${pwLen})` : `Length (${pwLen})`}
                </label>
                <input id="pw-len" type="range" min={8} max={64} value={pwLen} onChange={(e) => { const v = Number(e.target.value); setPwLen(v); regeneratePasswords({ len: v }); }} className="mt-2 w-full" />
              </div>
              <div>
                <label htmlFor="pw-cnt" className="block text-xs text-[var(--text-secondary)]">Batch Count</label>
                <input id="pw-cnt" type="number" min={1} max={20} value={pwCount} onChange={(e) => { const v = Number(e.target.value); setPwCount(v); regeneratePasswords({ count: v }); }} className="mt-1 min-h-9 w-24 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm" />
              </div>
            </div>

            {pwMode === "password" ? (
              <div className="flex flex-wrap gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={pwLower} onChange={(e) => { setPwLower(e.target.checked); regeneratePasswords({ lower: e.target.checked }); }} /> Lowercase (a-z)</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={pwUpper} onChange={(e) => { setPwUpper(e.target.checked); regeneratePasswords({ upper: e.target.checked }); }} /> Uppercase (A-Z)</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={pwDigits} onChange={(e) => { setPwDigits(e.target.checked); regeneratePasswords({ digits: e.target.checked }); }} /> Digits (0-9)</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={pwSymbols} onChange={(e) => { setPwSymbols(e.target.checked); regeneratePasswords({ symbols: e.target.checked }); }} /> Symbols (!@#)</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={pwNoLook} onChange={(e) => { setPwNoLook(e.target.checked); regeneratePasswords({ noLook: e.target.checked }); }} /> Avoid lookalikes (Il1O0)</label>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {pwBatch.length > 1 ? (
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Batch Generated ({pwBatch.length})</h2>
              <CopyButton text={pwBatch.map((p) => p.value).join("\n")} label="Copy All" />
            </CardHeader>
            <ul className="divide-y divide-[var(--border-subtle)] font-mono text-xs">
              {pwBatch.map((item, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2 px-4 py-2">
                  <span className="break-all">{item.value}</span>
                  <CopyButton text={item.value} />
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
    );
  }

  if (tool.id === "password-strength-estimator") {
    const res = estimatePasswordStrength(testPassword);
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-secondary)]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
          <span>
            Evaluated purely locally in transient state. Entropy scores are heuristic estimates—not guarantees against compromised breach lists.
          </span>
        </div>
        <div className="flex gap-2">
          <input
            aria-label="Password to test"
            type={showTestPw ? "text" : "password"}
            value={testPassword}
            onChange={(e) => setTestPassword(e.target.value)}
            placeholder="Type a password to estimate local entropy…"
            className="min-h-10 flex-1 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 font-mono text-sm"
          />
          <Button size="sm" variant="secondary" onClick={() => setShowTestPw((v) => !v)}>
            {showTestPw ? "Hide" : "Show"}
          </Button>
        </div>
        <Card>
          <CardContent className="space-y-3 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{res.label}</span>
              <Badge tone={res.score >= 3 ? "success" : res.score === 2 ? "warning" : "danger"}>
                ~{res.estimatedEntropyBits} bits
              </Badge>
            </div>
            {res.warnings.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--warning)]">
                {res.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "hash-hmac-generator") {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="hash-in" className="block text-xs font-medium text-[var(--text-secondary)]">
              Input Text (UTF-8)
            </label>
            <textarea
              id="hash-in"
              rows={5}
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              className="mt-1 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-sm"
            />
          </div>
          <div className="space-y-3">
            <div>
              <label htmlFor="hmac-sec" className="block text-xs font-medium text-[var(--text-secondary)]">
                Optional HMAC Secret Key
              </label>
              <input
                id="hmac-sec"
                type="password"
                value={hmacSecret}
                onChange={(e) => setHmacSecret(e.target.value)}
                placeholder="Leave blank for standard unkeyed hashes…"
                className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <select aria-label="Digest encoding" value={hashEncoding} onChange={(e) => setHashEncoding(e.target.value as "hex" | "base64")} className="min-h-8 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2">
                <option value="hex">Hex</option>
                <option value="base64">Base64</option>
              </select>
              {hashEncoding === "hex" ? (
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={hashUpper} onChange={(e) => setHashUpper(e.target.checked)} />
                  <span>Uppercase</span>
                </label>
              ) : null}
              <Badge tone="neutral">{new TextEncoder().encode(hashInput).length} bytes (UTF-8)</Badge>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {digests.map((d) => (
            <div key={d.algorithm} className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[var(--text-muted)]">{d.algorithm}</div>
                <div className="break-all font-mono text-xs text-[var(--text-primary)]">{d.digest}</div>
              </div>
              <CopyButton text={d.digest} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tool.id === "csp-header-builder") {
    const builtCsp = `default-src ${cspDefault}; script-src ${cspScript}; img-src ${cspImg}; frame-ancestors ${cspFrame}; object-src 'none'; base-uri 'self'`;
    const findings = auditSecurityHeadersText(rawHeadersInput);
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><h2 className="text-sm font-semibold">CSP Policy Builder</h2><CopyButton text={`Content-Security-Policy: ${builtCsp}`} label="Copy Header" /></CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div><label htmlFor="csp-def" className="text-[var(--text-secondary)]">default-src</label><input id="csp-def" type="text" value={cspDefault} onChange={(e) => setCspDefault(e.target.value)} className="mt-1 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono" /></div>
            <div><label htmlFor="csp-scr" className="text-[var(--text-secondary)]">script-src</label><input id="csp-scr" type="text" value={cspScript} onChange={(e) => setCspScript(e.target.value)} className="mt-1 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono" /></div>
            <div><label htmlFor="csp-img" className="text-[var(--text-secondary)]">img-src</label><input id="csp-img" type="text" value={cspImg} onChange={(e) => setCspImg(e.target.value)} className="mt-1 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono" /></div>
            <div><label htmlFor="csp-frm" className="text-[var(--text-secondary)]">frame-ancestors</label><input id="csp-frm" type="text" value={cspFrame} onChange={(e) => setCspFrame(e.target.value)} className="mt-1 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono" /></div>
            <pre className="whitespace-pre-wrap rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono">{builtCsp}</pre>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Paste HTTP Response Headers to Audit</h2></CardHeader>
          <CardContent className="space-y-3">
            <textarea aria-label="HTTP headers" rows={5} value={rawHeadersInput} onChange={(e) => setRawHeadersInput(e.target.value)} className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2.5 font-mono text-xs" />
            <div className="space-y-1.5 text-xs">
              {findings.map((f) => (
                <div key={f.header} className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] p-2">
                  <div>
                    <div className="font-semibold">{f.header}</div>
                    <div className="text-[var(--text-secondary)]">{f.note}</div>
                  </div>
                  <Badge tone={f.status === "pass" ? "success" : f.status === "warn" ? "warning" : "danger"}>{f.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "text-redaction") {
    const res = redactSensitiveText(redactInput, {
      emails: redEmails,
      phones: redPhones,
      ipv4: redIpv4,
      secretsAndTokens: redSecrets,
      creditCards: redCards,
      partialMask: redPartial,
    });
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={redEmails} onChange={(e) => setRedEmails(e.target.checked)} /> Emails</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={redPhones} onChange={(e) => setRedPhones(e.target.checked)} /> Phones</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={redIpv4} onChange={(e) => setRedIpv4(e.target.checked)} /> IPv4</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={redSecrets} onChange={(e) => setRedSecrets(e.target.checked)} /> JWT / API Keys</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={redCards} onChange={(e) => setRedCards(e.target.checked)} /> Card Digits</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={redPartial} onChange={(e) => setRedPartial(e.target.checked)} /> Partial mask</label>
          <Badge tone="accent">{res.redactionCount} redacted</Badge>
          <CopyButton text={res.output} label="Copy Redacted" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <textarea aria-label="Sensitive text input" rows={10} value={redactInput} onChange={(e) => setRedactInput(e.target.value)} className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-xs" />
          <textarea readOnly aria-label="Redacted output" rows={10} value={res.output} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-xs" />
        </div>
      </div>
    );
  }

  if (tool.id === "certificate-inspector") {
    let parsed = null;
    let err = "";
    if (pemInput.trim()) {
      try {
        parsed = parsePemCertificate(pemInput);
      } catch (e) {
        err = e instanceof Error ? e.message : "Could not parse PEM certificate.";
      }
    }
    return (
      <div className="space-y-4">
        <div className="rounded border border-[var(--warning)] bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning)]">
          Parses X.509 PEM fields locally. Parsing does not validate CA trust chains or certificate revocation.
        </div>
        <textarea
          aria-label="X.509 PEM Certificate"
          rows={8}
          value={pemInput}
          onChange={(e) => setPemInput(e.target.value)}
          placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
          className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-xs"
        />
        {err ? <p role="alert" className="text-xs text-[var(--danger)]">{err}</p> : null}
        {parsed ? (
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Parsed X.509 Certificate</h2>
              <Badge tone={parsed.isExpired ? "danger" : "success"}>{parsed.isExpired ? "Expired" : "Within Validity Window"}</Badge>
            </CardHeader>
            <CardContent className="space-y-2 font-mono text-xs">
              <div><strong>Serial:</strong> {parsed.serialHex}</div>
              <div><strong>Not Before:</strong> {parsed.notBefore}</div>
              <div><strong>Not After:</strong> {parsed.notAfter}</div>
              <div><strong>Strings (Subject/Issuer):</strong> {parsed.commonNames.join(" · ") || "None"}</div>
              {parsed.dnsNames.length > 0 ? <div><strong>SAN DNS Names:</strong> {parsed.dnsNames.join(", ")}</div> : null}
            </CardContent>
          </Card>
        ) : null}
      </div>
    );
  }

  // Random Generator & Data URI Lab
  const dataUriResult = `data:${dataUriMime};base64,${utf8ToBase64(dataUriText)}`;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader><h2 className="text-sm font-semibold">Cryptographic Random Integer</h2></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label htmlFor="r-min" className="text-xs text-[var(--text-secondary)]">Min (inclusive)</label><input id="r-min" type="number" value={randMin} onChange={(e) => setRandMin(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" /></div>
            <div><label htmlFor="r-max" className="text-xs text-[var(--text-secondary)]">Max (inclusive)</label><input id="r-max" type="number" value={randMax} onChange={(e) => setRandMax(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" /></div>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              const lo = Math.min(randMin, randMax);
              const hi = Math.max(randMin, randMax);
              setRandDraw(lo + secureRandomInt(hi - lo + 1));
            }}
          >
            Draw Random Integer
          </Button>
          {randDraw !== null ? (
            <div className="rounded bg-[var(--bg-subtle)] p-4 font-mono text-2xl font-bold text-[var(--accent-text)]">
              {randDraw}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><h2 className="text-sm font-semibold">Data URI Encoder</h2><CopyButton text={dataUriResult} /></CardHeader>
        <CardContent className="space-y-3">
          <input aria-label="MIME Type" type="text" value={dataUriMime} onChange={(e) => setDataUriMime(e.target.value)} className="min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 font-mono text-xs" />
          <textarea aria-label="Payload text" rows={3} value={dataUriText} onChange={(e) => setDataUriText(e.target.value)} className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2.5 text-xs" />
          <textarea readOnly aria-label="Encoded Data URI" rows={3} value={dataUriResult} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono text-xs" />
        </CardContent>
      </Card>
    </div>
  );
}

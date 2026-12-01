const PASSPHRASE_WORDS = [
  "anchor", "beacon", "breeze", "canyon", "cedar", "cipher", "cloud", "cobalt",
  "compass", "copper", "coral", "crest", "delta", "ember", "falcon", "fjord",
  "flint", "forest", "fossil", "glacier", "granite", "harbor", "hazel", "horizon",
  "indigo", "island", "jasper", "kestrel", "lagoon", "lantern", "larch", "linen",
  "marble", "meadow", "meteor", "mineral", "nebula", "nectar", "nordic", "oak",
  "obsidian", "ochre", "olive", "onyx", "orchid", "osprey", "pebble", "phoenix",
  "pine", "planet", "plume", "prism", "quartz", "quill", "raven", "redwood",
  "ridge", "river", "saffron", "sage", "sequoia", "shadow", "sierra", "silver",
  "slate", "solstice", "spruce", "summit", "timber", "topaz", "tundra", "valley",
  "velvet", "vermilion", "vertex", "voyage", "walnut", "willow", "zephyr", "zenith",
];

/**
 * Unbiased CSPRNG integer in [0, maxExclusive) using rejection sampling.
 */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error("Upper bound must be a positive integer.");
  }
  if (maxExclusive === 1) return 0;
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - (maxUint32 % maxExclusive);
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    const val = buf[0] ?? 0;
    if (val < limit) return val % maxExclusive;
  }
}

export function generatePassword(options: {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
  avoidLookalikes: boolean;
}): { password: string; entropyBits: number; poolSize: number } {
  let lower = "abcdefghijklmnopqrstuvwxyz";
  let upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let nums = "0123456789";
  const syms = "!@#$%^&*()-_=+[]{};:,.?";

  if (options.avoidLookalikes) {
    lower = lower.replace(/[lo]/g, "");
    upper = upper.replace(/[IO]/g, "");
    nums = nums.replace(/[01]/g, "");
  }

  let pool = "";
  const requiredChars: string[] = [];
  if (options.lowercase) {
    pool += lower;
    requiredChars.push(lower[secureRandomInt(lower.length)] ?? "a");
  }
  if (options.uppercase) {
    pool += upper;
    requiredChars.push(upper[secureRandomInt(upper.length)] ?? "A");
  }
  if (options.digits) {
    pool += nums;
    requiredChars.push(nums[secureRandomInt(nums.length)] ?? "2");
  }
  if (options.symbols) {
    pool += syms;
    requiredChars.push(syms[secureRandomInt(syms.length)] ?? "!");
  }

  if (!pool) {
    throw new Error("Select at least one character set.");
  }

  const len = Math.max(4, Math.min(128, Math.round(options.length)));
  const chars: string[] = [];
  for (let i = 0; i < len; i += 1) {
    chars.push(pool[secureRandomInt(pool.length)] ?? "a");
  }
  // Inject required character classes cleanly at randomized indices
  for (let i = 0; i < requiredChars.length && i < len; i += 1) {
    const pos = secureRandomInt(len);
    chars[pos] = requiredChars[i] ?? chars[pos] ?? "a";
  }

  const entropyBits = Math.round(len * Math.log2(pool.length) * 10) / 10;
  return {
    password: chars.join(""),
    entropyBits,
    poolSize: pool.length,
  };
}

export function generatePassphrase(wordCount = 5, separator = "-", capitalize = false): {
  passphrase: string;
  entropyBits: number;
} {
  const count = Math.max(3, Math.min(12, Math.round(wordCount)));
  const words = Array.from({ length: count }, () => {
    const w = PASSPHRASE_WORDS[secureRandomInt(PASSPHRASE_WORDS.length)] ?? "anchor";
    return capitalize ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  });
  return {
    passphrase: words.join(separator),
    entropyBits: Math.round(count * Math.log2(PASSPHRASE_WORDS.length) * 10) / 10,
  };
}

export function generateRandomBytesHex(byteLength = 32): string {
  const safe = Math.max(4, Math.min(256, Math.round(byteLength)));
  const bytes = new Uint8Array(safe);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function estimatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  estimatedEntropyBits: number;
  warnings: string[];
} {
  if (!password) {
    return { score: 0, label: "Empty", estimatedEntropyBits: 0, warnings: [] };
  }
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^A-Za-z0-9]/.test(password)) pool += 32;

  let bits = password.length * Math.log2(Math.max(1, pool));
  const warnings: string[] = [];

  if (password.length < 10) warnings.push("Short length (< 10 characters).");
  if (/(.)\1{2,}/.test(password)) {
    bits *= 0.78;
    warnings.push("Contains repeated identical characters.");
  }
  if (/0123|1234|2345|3456|4567|5678|6789|abcd|qwerty|asdf|password/i.test(password)) {
    bits *= 0.55;
    warnings.push("Contains a common sequence or predictable pattern.");
  }
  if (/^(19|20)\d{2}/.test(password)) {
    bits *= 0.85;
    warnings.push("Starts with a year-like number pattern.");
  }

  const rounded = Math.max(0, Math.round(bits * 10) / 10);
  let score: 0 | 1 | 2 | 3 | 4 = 1;
  let label = "Weak (Heuristic)";
  if (rounded >= 80) {
    score = 4;
    label = "Strong (Heuristic)";
  } else if (rounded >= 56) {
    score = 3;
    label = "Good (Heuristic)";
  } else if (rounded >= 36) {
    score = 2;
    label = "Fair (Heuristic)";
  }

  return { score, label, estimatedEntropyBits: rounded, warnings };
}

export async function computeTextHashes(
  input: string,
  options: { encoding: "hex" | "base64"; uppercase: boolean; hmacSecret?: string },
): Promise<Array<{ algorithm: string; digest: string }>> {
  const enc = new TextEncoder();
  const data = enc.encode(input);
  const algos = ["SHA-256", "SHA-384", "SHA-512", "SHA-1"] as const;

  const formatDigest = (buf: ArrayBuffer) => {
    const bytes = new Uint8Array(buf);
    if (options.encoding === "base64") {
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      return btoa(bin);
    }
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return options.uppercase ? hex.toUpperCase() : hex;
  };

  if (options.hmacSecret !== undefined && options.hmacSecret.length > 0) {
    const secretBytes = enc.encode(options.hmacSecret);
    return Promise.all(
      algos.map(async (algo) => {
        const key = await crypto.subtle.importKey(
          "raw",
          secretBytes,
          { name: "HMAC", hash: algo },
          false,
          ["sign"],
        );
        const sig = await crypto.subtle.sign("HMAC", key, data);
        return { algorithm: `HMAC-${algo}`, digest: formatDigest(sig) };
      }),
    );
  }

  return Promise.all(
    algos.map(async (algo) => {
      const digest = await crypto.subtle.digest(algo, data);
      return {
        algorithm: algo === "SHA-1" ? "SHA-1 (legacy)" : algo,
        digest: formatDigest(digest),
      };
    }),
  );
}

export interface RedactionRules {
  emails: boolean;
  phones: boolean;
  ipv4: boolean;
  secretsAndTokens: boolean;
  creditCards: boolean;
  partialMask: boolean;
  customRegex?: string;
}

export function redactSensitiveText(input: string, rules: RedactionRules): {
  output: string;
  redactionCount: number;
  error?: string;
} {
  let out = input;
  let redactionCount = 0;

  const replaceWithCount = (regex: RegExp, replacer: (match: string) => string) => {
    out = out.replace(regex, (m) => {
      redactionCount += 1;
      return replacer(m);
    });
  };

  if (rules.secretsAndTokens) {
    // JWTs & common Bearer/API key shapes
    replaceWithCount(/\b[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\b/g, () => "[REDACTED_JWT]");
    replaceWithCount(/\b(?:sk_live|sk_test|ghp|xoxb|AIza)[A-Za-z0-9_-]{12,}\b/g, () => "[REDACTED_KEY]");
  }
  if (rules.emails) {
    replaceWithCount(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (m) => {
      if (!rules.partialMask) return "[REDACTED_EMAIL]";
      const [local, domain] = m.split("@");
      return `${(local ?? "").slice(0, 1)}***@${domain ?? "***"}`;
    });
  }
  if (rules.ipv4) {
    replaceWithCount(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, () => "[REDACTED_IP]");
  }
  if (rules.creditCards) {
    replaceWithCount(/\b(?:\d[ -]*?){13,16}\b/g, (m) => {
      const digits = m.replace(/\D/g, "");
      if (digits.length < 13 || digits.length > 16) return m;
      return rules.partialMask ? `****-****-****-${digits.slice(-4)}` : "[REDACTED_CARD]";
    });
  }
  if (rules.phones) {
    replaceWithCount(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g, () => "[REDACTED_PHONE]");
  }

  if (rules.customRegex?.trim()) {
    try {
      const custom = new RegExp(rules.customRegex, "g");
      replaceWithCount(custom, () => "[REDACTED]");
    } catch (err) {
      return {
        output: out,
        redactionCount,
        error: err instanceof Error ? err.message : "Invalid custom regex.",
      };
    }
  }

  return { output: out, redactionCount };
}

export interface HeaderAuditFinding {
  header: string;
  status: "pass" | "warn" | "missing";
  note: string;
}

export function auditSecurityHeadersText(rawHeaders: string): HeaderAuditFinding[] {
  const lines = rawHeaders.split(/\r?\n/);
  const map = new Map<string, string>();
  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();
    map.set(key, val);
  }

  const findings: HeaderAuditFinding[] = [];
  const csp = map.get("content-security-policy");
  findings.push(
    !csp
      ? { header: "Content-Security-Policy", status: "missing", note: "Missing CSP header." }
      : /unsafe-eval|\*/.test(csp)
        ? { header: "Content-Security-Policy", status: "warn", note: "Present, but uses broad wildcard or 'unsafe-eval'." }
        : { header: "Content-Security-Policy", status: "pass", note: "Present without 'unsafe-eval'." },
  );

  const hsts = map.get("strict-transport-security");
  findings.push(
    !hsts
      ? { header: "Strict-Transport-Security", status: "missing", note: "Missing HSTS header." }
      : /max-age=\d+/.test(hsts)
        ? { header: "Strict-Transport-Security", status: "pass", note: `Configured (${hsts}).` }
        : { header: "Strict-Transport-Security", status: "warn", note: "Malformed HSTS max-age." },
  );

  const xcto = map.get("x-content-type-options");
  findings.push(
    xcto?.toLowerCase() === "nosniff"
      ? { header: "X-Content-Type-Options", status: "pass", note: "nosniff enabled." }
      : { header: "X-Content-Type-Options", status: "missing", note: "Recommended: nosniff." },
  );

  const xfo = map.get("x-frame-options");
  const hasFrameAncestors = Boolean(csp && /frame-ancestors/i.test(csp));
  findings.push(
    xfo || hasFrameAncestors
      ? { header: "Clickjacking Defense", status: "pass", note: `Protected (${hasFrameAncestors ? "CSP frame-ancestors" : xfo}).` }
      : { header: "Clickjacking Defense", status: "missing", note: "Add CSP frame-ancestors 'none' or X-Frame-Options." },
  );

  const ref = map.get("referrer-policy");
  findings.push(
    ref
      ? { header: "Referrer-Policy", status: "pass", note: ref }
      : { header: "Referrer-Policy", status: "warn", note: "Recommended: strict-origin-when-cross-origin." },
  );

  return findings;
}

export interface ParsedPemCertificate {
  serialHex: string;
  notBefore: string;
  notAfter: string;
  isExpired: boolean;
  commonNames: string[];
  dnsNames: string[];
  rawByteLength: number;
}

// Minimal deterministic ASN.1 DER traversal for X.509 v1/v3 certificates
export function parsePemCertificate(pem: string): ParsedPemCertificate {
  const match = /-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/.exec(pem);
  if (!match) {
    throw new Error("Expected PEM block wrapped in -----BEGIN CERTIFICATE----- markers.");
  }
  const b64 = (match[1] ?? "").replace(/\s+/g, "");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);

  interface DerNode {
    tag: number;
    contentStart: number;
    contentEnd: number;
    children: DerNode[];
  }

  const readNode = (offset: number, limit: number): DerNode => {
    const tag = bytes[offset] ?? 0;
    const lenByte = bytes[offset + 1] ?? 0;
    let cursor = offset + 2;
    let length = 0;
    if (lenByte < 0x80) {
      length = lenByte;
    } else {
      const octets = lenByte & 0x7f;
      if (octets === 0 || octets > 4) throw new Error("Unsupported ASN.1 DER length encoding.");
      for (let i = 0; i < octets; i += 1) {
        length = (length << 8) | (bytes[cursor++] ?? 0);
      }
    }
    const contentStart = cursor;
    const contentEnd = Math.min(limit, contentStart + length);
    const children: DerNode[] = [];
    const constructed = (tag & 0x20) !== 0;
    if (constructed) {
      let c = contentStart;
      while (c < contentEnd) {
        const child = readNode(c, contentEnd);
        children.push(child);
        c = child.contentEnd;
      }
    }
    return { tag, contentStart, contentEnd, children };
  };

  const root = readNode(0, bytes.length);
  const tbs = root.children[0];
  if (!tbs || tbs.children.length < 6) {
    throw new Error("Unrecognized X.509 TBSCertificate structure.");
  }

  // Optional [0] explicit version tag at index 0
  const idx = tbs.children[0]?.tag === 0xa0 ? 1 : 0;
  const serialNode = tbs.children[idx];
  const serialHex = serialNode
    ? Array.from(bytes.subarray(serialNode.contentStart, serialNode.contentEnd))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join(":")
    : "unknown";

  const validityNode = tbs.children[idx + 3];
  const parseDerTime = (n?: DerNode): Date | null => {
    if (!n) return null;
    const str = String.fromCharCode(...bytes.subarray(n.contentStart, n.contentEnd));
    if (n.tag === 0x17 && str.length >= 12) {
      const yy = Number(str.slice(0, 2));
      const fullYear = yy >= 50 ? 1900 + yy : 2000 + yy;
      return new Date(Date.UTC(fullYear, Number(str.slice(2, 4)) - 1, Number(str.slice(4, 6)), Number(str.slice(6, 8)), Number(str.slice(8, 10)), Number(str.slice(10, 12))));
    }
    if (n.tag === 0x18 && str.length >= 14) {
      return new Date(Date.UTC(Number(str.slice(0, 4)), Number(str.slice(4, 6)) - 1, Number(str.slice(6, 8)), Number(str.slice(8, 10)), Number(str.slice(10, 12)), Number(str.slice(12, 14))));
    }
    return null;
  };

  const notBeforeDate = parseDerTime(validityNode?.children[0]);
  const notAfterDate = parseDerTime(validityNode?.children[1]);

  // Extract printable/UTF8 strings inside Issuer/Subject and IA5 strings in SAN extension
  const commonNames: string[] = [];
  const dnsNames: string[] = [];
  const collectStrings = (node: DerNode) => {
    if (node.tag === 0x0c || node.tag === 0x13 || node.tag === 0x16) {
      const txt = new TextDecoder("utf-8", { fatal: false }).decode(
        bytes.subarray(node.contentStart, node.contentEnd),
      );
      if (txt && txt.length < 120 && !commonNames.includes(txt)) commonNames.push(txt);
    }
    if (node.tag === 0x82) {
      const dns = String.fromCharCode(...bytes.subarray(node.contentStart, node.contentEnd));
      if (dns && !dnsNames.includes(dns)) dnsNames.push(dns);
    }
    for (const c of node.children) collectStrings(c);
  };
  collectStrings(tbs);

  return {
    serialHex,
    notBefore: notBeforeDate ? notBeforeDate.toISOString() : "Unknown",
    notAfter: notAfterDate ? notAfterDate.toISOString() : "Unknown",
    isExpired: notAfterDate ? Date.now() > notAfterDate.getTime() : false,
    commonNames: commonNames.slice(0, 10),
    dnsNames,
    rawByteLength: bytes.length,
  };
}

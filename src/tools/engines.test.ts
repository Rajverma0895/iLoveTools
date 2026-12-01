import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { extractDominantColorsFromRgba } from "@/tools/images/image-engine";
import {
  addPdfPageNumbers,
  getPdfPageCount,
  mergePdfBuffers,
  optimizePdfLossless,
  parsePageRangeExpression,
  readPdfMetadata,
  reorganizePdfBuffer,
  splitPdfBuffer,
  updatePdfMetadata,
  watermarkPdfBuffer,
} from "@/tools/pdf/pdf-engine";
import {
  base64ToUtf8,
  computeDiff,
  convertNumberBase,
  decodeJwtToken,
  evaluateRegex,
  formatSqlString,
  generateBatchIds,
  jsonToYaml,
  parseAndFormatJson,
  parseCronExpression,
  slugifyText,
  utf8ToBase64,
  verifyJwtHmacSignature,
  yamlToJson,
} from "@/tools/developer/dev-engine";
import {
  analyzeTextStats,
  cleanText,
  convertCaseText,
  findAndReplaceText,
  generateLoremIpsum,
  inspectUnicodePoints,
  processLines,
} from "@/tools/text/text-engine";
import {
  cleanDatasetRows,
  compareCsvTables,
  csvTextToJson,
  jsonTextToCsv,
  parseCsvText,
  profileDataset,
} from "@/tools/data/data-engine";
import {
  evaluateWcagContrast,
  generateColorScale,
  optimizeSvgMarkup,
  parseHexColor,
  rgbToHsl,
  suggestAccessibleForeground,
} from "@/tools/design/design-engine";
import {
  applyBatchRenameRules,
  computeCrc32Hex,
  computeFileChecksums,
  createZipArchive,
  formatHexDumpLines,
  inspectZipArchive,
} from "@/tools/files/files-engine";
import {
  calculateBmi,
  calculateCompoundGrowth,
  calculateDateDifference,
  calculateLoanEmi,
  evaluateMathExpression,
  UNIT_CATEGORIES,
} from "@/tools/utilities/utilities-engine";
import {
  calculateBreakEven,
  calculateDepreciationSchedule,
  calculateGst,
  calculateInvoiceTotals,
  calculateProfitMarginMarkup,
  calculateRoiAndCagr,
} from "@/tools/business/business-engine";
import { buildUtmUrl, organizeHashtags, toUnicodeBold } from "@/tools/social/social-engine";
import {
  auditSecurityHeadersText,
  computeTextHashes,
  estimatePasswordStrength,
  generatePassphrase,
  generatePassword,
  redactSensitiveText,
} from "@/tools/security/security-engine";
import { encodeAudioBufferToWavBlob, parseDurationList } from "@/tools/media/media-engine";

describe("Core Processing Engines", () => {
  it("extracts quantized color palette from RGBA buffer", () => {
    const buf = new Uint8ClampedArray(16);
    // 3 blue pixels, 1 red pixel
    buf.set([29, 78, 216, 255, 29, 78, 216, 255, 29, 78, 216, 255, 220, 38, 38, 255]);
    const swatches = extractDominantColorsFromRgba(buf, 4);
    expect(swatches.length).toBeGreaterThanOrEqual(2);
    expect(swatches[0]?.hex).toBe("#1D4ED8");
  });

  it("merges, splits, reorganizes, watermarks, numbers, and updates PDF metadata", async () => {
    const doc1 = await PDFDocument.create();
    doc1.addPage([300, 400]);
    const doc2 = await PDFDocument.create();
    doc2.addPage([300, 400]);
    doc2.addPage([300, 400]);

    const b1 = await doc1.save();
    const b2 = await doc2.save();

    const merged = await mergePdfBuffers([b1, b2]);
    expect(await getPdfPageCount(merged)).toBe(3);

    expect(parsePageRangeExpression("1, 3-2", 3)).toEqual([0, 2, 1]);
    const splitParts = await splitPdfBuffer(merged, "every-page", "");
    expect(splitParts).toHaveLength(3);

    const reorganized = await reorganizePdfBuffer(merged, [
      { originalIndex: 2, rotationDeg: 90 },
      { originalIndex: 0, rotationDeg: 0 },
    ]);
    expect(await getPdfPageCount(reorganized)).toBe(2);

    const metaUpdated = await updatePdfMetadata(reorganized, {
      title: "NEXUS Test PDF",
      author: "QA",
      subject: "Integration",
      keywords: "pdf, test",
      creator: "NEXUS",
      producer: "pdf-lib",
    });
    const readBack = await readPdfMetadata(metaUpdated);
    expect(readBack.title).toBe("NEXUS Test PDF");
    expect(readBack.pageCount).toBe(2);

    const watermarked = await watermarkPdfBuffer(metaUpdated, "CONFIDENTIAL", {
      opacity: 0.3,
      fontSize: 28,
      angleDeg: 45,
      colorHex: "#ff0000",
    });
    const numbered = await addPdfPageNumbers(watermarked, {
      position: "bottom-center",
      template: "Page {n} of {total}",
      fontSize: 10,
      skipFirstPage: false,
      startNumber: 1,
    });
    const optimized = await optimizePdfLossless(numbered);
    expect(await getPdfPageCount(optimized)).toBe(2);
  });

  it("formats JSON with line/col error reporting, YAML, SQL, Regex, Cron, and JWT", async () => {
    const ok = parseAndFormatJson('{"b":1,"a":2}', 2, true);
    expect(ok.valid).toBe(true);
    expect(ok.formatted).toContain('"a": 2');

    const bad = parseAndFormatJson('{\n  "a": \n}', 2);
    expect(bad.valid).toBe(false);
    expect(bad.error).toBeTruthy();

    const diffRes = computeDiff('{"b":1,"a":2}', '{"a":2,"b":3}', true);
    expect(diffRes.addedLines).toBeGreaterThan(0);

    const yamlText = jsonToYaml('{"name":"nexus"}');
    expect(yamlText).toContain("name: nexus");
    expect(JSON.parse(yamlToJson(yamlText))).toEqual({ name: "nexus" });

    expect(formatSqlString("select id,name from users where active=1")).toContain("SELECT");

    const reg = evaluateRegex("(\\w+)-(\\d+)", "g", "item-10 item-20");
    expect(reg.valid).toBe(true);
    expect(reg.matches).toHaveLength(2);
    expect(reg.matches[0]?.groups).toEqual(["item", "10"]);

    const cron = parseCronExpression("*/15 9 * * 1-5", new Date("2026-01-05T08:00:00Z"), 4);
    expect(cron.valid).toBe(true);
    expect(cron.nextRuns).toHaveLength(4);

    // Base64 UTF-8 + BigInt Base + Slug
    const b64 = utf8ToBase64("Hello NEXUS 🚀");
    expect(base64ToUtf8(b64)).toBe("Hello NEXUS 🚀");
    expect(convertNumberBase("255", 10)).toEqual({
      bin: "11111111",
      oct: "377",
      dec: "255",
      hex: "FF",
    });
    expect(slugifyText("Crème Brûlée — Guide 2026!")).toBe("creme-brulee-guide-2026");

    expect(generateBatchIds("uuid", 3)).toHaveLength(3);
    expect(generateBatchIds("ulid", 2)).toHaveLength(2);

    // JWT sign & verify via Web Crypto
    const header = utf8ToBase64('{"alg":"HS256","typ":"JWT"}').replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
    const payload = utf8ToBase64('{"sub":"123","exp":4102444800}').replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("top-secret"),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${header}.${payload}`));
    const sigBytes = new Uint8Array(sigBuf);
    let sigBin = "";
    for (const b of sigBytes) sigBin += String.fromCharCode(b);
    const sigB64 = btoa(sigBin).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
    const decoded = decodeJwtToken(`${header}.${payload}.${sigB64}`);
    expect(decoded.payload.sub).toBe("123");
    const check = await verifyJwtHmacSignature(decoded, "top-secret");
    expect(check.verified).toBe(true);
  });

  it("analyzes text stats, case transforms, cleaning, lines, find/replace, unicode, and lorem", () => {
    const stats = analyzeTextStats("Hello world. Hello NEXUS!");
    expect(stats.words).toBe(4);
    expect(stats.sentences).toBe(2);
    expect(stats.topWords[0]).toEqual({ word: "hello", count: 2 });

    expect(convertCaseText("hello_world_test", "camel", false)).toBe("helloWorldTest");
    expect(convertCaseText("helloWorld", "kebab", false)).toBe("hello-world");

    const cleaned = cleanText("  café   \n\n\n  world ", {
      trimLines: true,
      collapseSpaces: true,
      removeBlankLines: false,
      collapseBlankLines: true,
      normalizeQuotes: true,
      stripAccents: true,
    });
    expect(cleaned).toBe("cafe\n\nworld");

    const deduped = processLines("b\na\nb\nc", "dedupe");
    expect(deduped.output).toBe("b\na\nc");

    const replaced = findAndReplaceText("foo 123 foo 456", "(\\d+)", "#$1", {
      useRegex: true,
      caseSensitive: true,
      wholeWord: false,
    });
    expect(replaced.count).toBe(2);
    expect(replaced.output).toBe("foo #123 foo #456");

    expect(inspectUnicodePoints("A\u200B")[1]?.categoryHint).toContain("Zero-Width");
    expect(generateLoremIpsum("words", 7).split(" ")).toHaveLength(7);
  });

  it("parses, profiles, cleans, compares, and converts CSV/JSON data", async () => {
    const csv = "id,name,score\n1,Alice,90\n2,Bob,80\n2,Bob,80";
    const parsed = parseCsvText(csv);
    expect(parsed.headers).toEqual(["id", "name", "score"]);
    expect(parsed.rows).toHaveLength(3);

    const jsonStr = csvTextToJson(csv);
    expect(JSON.parse(jsonStr)).toHaveLength(3);
    expect(jsonTextToCsv(jsonStr)).toContain("Alice");

    const cleaned = cleanDatasetRows(parsed.headers, parsed.rows, {
      dedupeKeys: ["id"],
      sortColumn: "score",
      sortDir: "asc",
    });
    expect(cleaned.removedDuplicates).toBe(1);
    expect(cleaned.rows[0]?.name).toBe("Bob");

    const profile = await profileDataset(parsed.headers, cleaned.rows);
    expect(profile.rowCount).toBe(2);
    const scoreCol = profile.columns.find((c) => c.name === "score");
    expect(scoreCol?.inferredType).toBe("number");
    expect(scoreCol?.mean).toBe(85);

    const diff = compareCsvTables(
      parseCsvText("id,val\n1,A\n2,B"),
      parseCsvText("id,val\n1,A\n2,C\n3,D"),
      "id",
    );
    expect(diff.added).toHaveLength(1);
    expect(diff.modified).toHaveLength(1);
  });

  it("evaluates exact WCAG contrast, color conversions, scales, and SVG optimization", () => {
    expect(parseHexColor("#1d4ed8")).toEqual({ r: 29, g: 78, b: 216, a: 1 });
    expect(rgbToHsl({ r: 255, g: 0, b: 0, a: 1 })).toEqual({ h: 0, s: 100, l: 50 });

    const wcag = evaluateWcagContrast("#171717", "#FFFFFF");
    expect(wcag.ratio).toBeGreaterThan(15);
    expect(wcag.aaaNormal).toBe(true);

    const suggested = suggestAccessibleForeground("#AAAAAA", "#FFFFFF", 4.5);
    expect(evaluateWcagContrast(suggested, "#FFFFFF").aaNormal).toBe(true);

    expect(generateColorScale("#1D4ED8")).toHaveLength(11);
    const cleanSvg = optimizeSvgMarkup('<!-- c --><svg><metadata>x</metadata><rect width="10" /></svg>', {
      removeComments: true,
      removeMetadata: true,
      collapseWhitespace: true,
    });
    expect(cleanSvg).toBe('<svg><rect width="10" /></svg>');
  });

  it("creates and inspects ZIP archives, computes checksums, hex dumps, and batch renames", async () => {
    const data = new TextEncoder().encode("hello nexus");
    expect(computeCrc32Hex(data)).toHaveLength(8);
    const checks = await computeFileChecksums(data.buffer);
    expect(checks.sha256).toHaveLength(64);

    const zipBlob = await createZipArchive([
      { path: "notes/hello.txt", data: "hello nexus" },
      { path: "count.txt", data: "123" },
    ]);
    const zipBuf = await zipBlob.arrayBuffer();
    const inspected = await inspectZipArchive(zipBuf);
    expect(inspected.entries.filter((e) => !e.dir)).toHaveLength(2);
    expect(inspected.exceedsSafetyLimits).toBe(false);

    expect(formatHexDumpLines(data)[0]?.ascii.trimEnd()).toBe("hello nexus");
    expect(
      applyBatchRenameRules(["My Photo.JPG"], {
        find: "Photo",
        replace: "Shot",
        prefix: "web-",
        suffix: "",
        numbering: true,
        startIndex: 1,
        caseTransform: "slug",
      }),
    ).toEqual(["web-my-shot-001.JPG"]);
  });

  it("evaluates safe math expressions, unit conversions, dates, loans, compound interest, and BMI", () => {
    expect(evaluateMathExpression("2 + 3 * 4^2 - sqrt(16)")).toBe(46);
    expect(evaluateMathExpression("sin(30)", "deg")).toBeCloseTo(0.5, 6);
    expect(() => evaluateMathExpression("process.exit()")).toThrow();
    expect(() => evaluateMathExpression("1 / 0")).toThrow();

    const temp = UNIT_CATEGORIES.find((c) => c.id === "temperature")!;
    const c = temp.units.find((u) => u.id === "c")!;
    const f = temp.units.find((u) => u.id === "f")!;
    expect(f.fromBase(c.toBase(100))).toBeCloseTo(212, 4);

    const diff = calculateDateDifference("2024-02-28", "2024-03-01");
    expect(diff.totalDays).toBe(2); // 2024 leap year

    const loan = calculateLoanEmi(100000, 0, 10);
    expect(loan.monthlyEmi).toBe(10000);

    const growth = calculateCompoundGrowth({
      principal: 10000,
      annualRatePct: 10,
      years: 5,
      monthlyContribution: 0,
      compoundingPerYear: 1,
      mode: "compound",
    });
    expect(growth.finalBalance).toBeCloseTo(16105.1, 0);

    expect(calculateBmi(70, 175)).toEqual({ bmi: 22.9, category: "Normal weight" });
  });

  it("computes invoices, GST, margins, break-even, ROI/CAGR, depreciation, social UTMs, security, and media", async () => {
    const inv = calculateInvoiceTotals({
      items: [{ id: "1", description: "Design", quantity: 2, unitPrice: 500 }],
      discountValue: 10,
      discountType: "percent",
      taxRatePct: 18,
      shippingAmount: 50,
    });
    expect(inv.subtotal).toBe(1000);
    expect(inv.discountAmount).toBe(100);
    expect(inv.taxAmount).toBe(162);
    expect(inv.total).toBe(1112);

    const gst = calculateGst({ amount: 1180, gstRatePct: 18, discountPct: 0, mode: "inclusive" });
    expect(gst.baseAmount).toBeCloseTo(1000, 2);
    expect(gst.cgst).toBeCloseTo(90, 2);

    expect(calculateProfitMarginMarkup(80, 100).marginPct).toBeCloseTo(20, 2);
    expect(calculateBreakEven(1000, 20, 45).breakEvenUnits).toBe(40);
    expect(calculateRoiAndCagr(100, 400, 2).cagrPct).toBeCloseTo(100, 2);
    expect(calculateDepreciationSchedule(10000, 2000, 4, "straight-line")[0]?.depreciation).toBe(2000);

    const tags = organizeHashtags("NextJS, #nextjs react  #TypeScript", {
      casing: "lower",
      sort: true,
    });
    expect(tags.tags).toEqual(["#nextjs", "#react", "#typescript"]);
    expect(tags.duplicateCount).toBe(1);

    const utm = buildUtmUrl({
      baseUrl: "https://example.com/launch?ref=1",
      source: "newsletter",
      medium: "email",
      campaign: "spring",
    });
    expect(utm.valid).toBe(true);
    expect(utm.url).toContain("utm_source=newsletter");
    expect(toUnicodeBold("Hi")).not.toBe("Hi");

    const pw = generatePassword({
      length: 20,
      lowercase: true,
      uppercase: true,
      digits: true,
      symbols: true,
      avoidLookalikes: true,
    });
    expect(pw.password).toHaveLength(20);
    expect(pw.entropyBits).toBeGreaterThan(100);
    expect(generatePassphrase(4).passphrase.split("-")).toHaveLength(4);
    expect(estimatePasswordStrength("password123").warnings.length).toBeGreaterThan(0);

    const hashes = await computeTextHashes("nexus", { encoding: "hex", uppercase: false });
    expect(hashes.find((h) => h.algorithm === "SHA-256")?.digest).toHaveLength(64);

    const redacted = redactSensitiveText("Contact alice@example.com from 192.168.1.50", {
      emails: true,
      phones: false,
      ipv4: true,
      secretsAndTokens: true,
      creditCards: true,
      partialMask: false,
    });
    expect(redacted.redactionCount).toBe(2);
    expect(redacted.output).toContain("[REDACTED_EMAIL]");

    expect(auditSecurityHeadersText("X-Content-Type-Options: nosniff").find((f) => f.header === "X-Content-Type-Options")?.status).toBe("pass");

    expect(parseDurationList("01:30\n02:30\n1:00:00").totalSeconds).toBe(3840);
    const mockAudio = {
      numberOfChannels: 1,
      sampleRate: 44100,
      length: 100,
      getChannelData: () => new Float32Array(100),
    } as unknown as AudioBuffer;
    const wav = encodeAudioBufferToWavBlob(mockAudio);
    expect(wav.size).toBe(44 + 200);
  });
});

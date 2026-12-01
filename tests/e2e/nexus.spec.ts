import fs from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

function trackRuntimeErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      errors.push(`console.error: ${text}`);
    }
  });
  return errors;
}

async function createSamplePngBuffer(page: Page, width = 120, height = 120): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ w, h }) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(16, 16, w - 32, h - 32);
      const dataUrl = canvas.toDataURL("image/png");
      return dataUrl.split(",")[1] ?? "";
    },
    { w: width, h: height },
  );
  return Buffer.from(base64, "base64");
}

async function readDownloadBuffer(download: { path(): Promise<string | null> }): Promise<Buffer> {
  const filePath = await download.path();
  if (!filePath) throw new Error("Expected download path to be available.");
  return fs.readFile(filePath);
}

test.describe("NEXUS E2E & Accessibility Suite", () => {
  test("passes WCAG 2.2 AA accessibility and responsive overflow checks across core routes in light and dark themes", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const routes = [
      "/",
      "/explore",
      "/categories/images",
      "/tools/image-compressor",
      "/tools/json-formatter",
      "/workflows",
      "/privacy",
      "/settings",
    ];

    for (const route of routes) {
      await page.goto(route, { waitUntil: "networkidle" });

      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth - document.documentElement.clientWidth;
      });
      expect(overflow, `Horizontal overflow detected on ${route}`).toBeLessThanOrEqual(1);

      const a11yResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      expect(
        a11yResults.violations,
        `Accessibility violations on ${route} (light): ${JSON.stringify(a11yResults.violations, null, 2)}`,
      ).toEqual([]);
    }

    // Switch to dark theme via Settings and re-scan key routes
    await page.goto("/settings", { waitUntil: "networkidle" });
    await page.getByRole("radio", { name: /Dark/i }).click();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "dark");

    for (const darkRoute of ["/", "/tools/image-compressor", "/tools/csv-viewer"]) {
      await page.goto(darkRoute, { waitUntil: "networkidle" });
      await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "dark");
      const a11yDark = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        a11yDark.violations,
        `Accessibility violations on ${darkRoute} (dark): ${JSON.stringify(a11yDark.violations, null, 2)}`,
      ).toEqual([]);
    }

    expect(errors).toEqual([]);
  });

  test("discovers Image Compressor via search palette, compresses PNG to WebP, and downloads valid WebP", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto("/", { waitUntil: "networkidle" });

    await page.getByRole("banner").getByRole("button", { name: /Search tools/i }).click();
    const searchInput = page.getByPlaceholder(/Search tools, formats/i);
    await expect(searchInput).toBeVisible();
    await searchInput.fill("make image smaller");

    await page.getByRole("option", { name: /Image Compressor/i }).click();
    await expect(page).toHaveURL(/\/tools\/image-compressor/);

    const pngBuf = await createSamplePngBuffer(page, 240, 240);
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: "hero-banner.png",
      mimeType: "image/png",
      buffer: pngBuf,
    });

    await expect(page.getByText("hero-banner.png")).toBeVisible();
    await page.locator("#img-out-fmt").selectOption("image/webp");
    await page.getByRole("button", { name: /Process Image/i }).click();

    const downloadBtn = page.getByRole("button", { name: "Download", exact: true });
    await expect(downloadBtn).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent("download"), downloadBtn.click()]);
    expect(download.suggestedFilename()).toBe("hero-banner.webp");

    const bytes = await readDownloadBuffer(download);
    expect(bytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(bytes.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(errors).toEqual([]);
  });

  test("merges two uploaded multi-page PDFs after reordering and verifies merged PDF page count & sizes", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    const pdfA = await PDFDocument.create();
    pdfA.addPage([400, 400]);
    pdfA.addPage([400, 400]);
    const bufA = Buffer.from(await pdfA.save());

    const pdfB = await PDFDocument.create();
    pdfB.addPage([600, 800]);
    const bufB = Buffer.from(await pdfB.save());

    await page.goto("/tools/pdf-merge", { waitUntil: "networkidle" });
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles([
      { name: "alpha-two-pages.pdf", mimeType: "application/pdf", buffer: bufA },
      { name: "beta-one-page.pdf", mimeType: "application/pdf", buffer: bufB },
    ]);

    await expect(page.getByText("Document Queue (2)")).toBeVisible();
    await page.getByRole("button", { name: "Move beta-one-page.pdf up" }).click();

    await page.getByRole("button", { name: /Run PDF Merge/i }).click();
    const dlBtn = page.getByRole("button", { name: /Download .*\.pdf/i });
    await expect(dlBtn).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent("download"), dlBtn.click()]);
    const mergedBytes = await readDownloadBuffer(download);
    const mergedDoc = await PDFDocument.load(mergedBytes);

    expect(mergedDoc.getPageCount()).toBe(3);
    expect(Math.round(mergedDoc.getPage(0).getWidth())).toBe(600);
    expect(Math.round(mergedDoc.getPage(1).getWidth())).toBe(400);
    expect(Math.round(mergedDoc.getPage(2).getWidth())).toBe(400);
    expect(errors).toEqual([]);
  });

  test("organizes, rotates, reorders, and exports PDF pages cleanly from homepage staging or direct upload without page refresh", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    const doc = await PDFDocument.create();
    doc.addPage([300, 400]);
    doc.addPage([500, 400]);
    const pdfBuf = Buffer.from(await doc.save());

    // 1) Upload via homepage UniversalDropzone -> route to PDF Page Organizer
    await page.goto("/", { waitUntil: "networkidle" });
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "staged.pdf",
      mimeType: "application/pdf",
      buffer: pdfBuf,
    });
    await page.getByRole("button", { name: /PDF Page Organizer/i }).click();
    await page.waitForURL(/\/tools\/pdf-page-organizer/);

    await expect(page.getByText("staged.pdf")).toBeVisible();
    await expect(page.locator('img[alt^="Thumbnail"]')).toHaveCount(2);

    // Ensure no document reload occurs during page manipulation & processing
    let unexpectedNavs = 0;
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) unexpectedNavs += 1;
    });

    await page.getByRole("button", { name: "Rotate page 1 90 degrees" }).click();
    await page.getByRole("button", { name: "Move page 2 earlier" }).click();
    await page.getByRole("button", { name: /Run PDF Page Organizer/i }).click();

    const dlBtn = page.getByRole("button", { name: "Download staged-organized.pdf" });
    await expect(dlBtn).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent("download"), dlBtn.click()]);
    expect(download.suggestedFilename()).toBe("staged-organized.pdf");

    const outBytes = await readDownloadBuffer(download);
    const outDoc = await PDFDocument.load(outBytes);
    expect(outDoc.getPageCount()).toBe(2);
    expect(Math.round(outDoc.getPage(0).getWidth())).toBe(500);
    expect(Math.round(outDoc.getPage(1).getWidth())).toBe(300);
    expect(outDoc.getPage(1).getRotation().angle).toBe(90);

    const swCount = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return 0;
      const regs = await navigator.serviceWorker.getRegistrations();
      return regs.length;
    });
    expect(swCount).toBe(0);
    expect(unexpectedNavs).toBe(0);
    expect(errors).toEqual([]);
  });

  test("executes JSON Formatter, Word Counter, QR Generator, CSV Viewer, Password Generator, and Invoice Generator", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    // 1) JSON Formatter
    await page.goto("/tools/json-formatter", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Minify", exact: true }).click();
    await expect(page.getByText(/Valid JSON/i)).toBeVisible();
    const editor = page.getByRole("textbox", { name: "JSON input editor" });
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type('{"broken":');
    await expect(page.locator('[role="alert"]', { hasText: /Invalid JSON/i })).toBeVisible();

    // 2) Word Counter
    await page.goto("/tools/word-counter", { waitUntil: "networkidle" });
    const wcBox = page.getByLabel("Text to analyze");
    await wcBox.fill("Hello NEXUS. NEXUS runs locally.");
    await expect(page.getByText("Words", { exact: true }).locator("..")).toContainText("5");
    await expect(page.getByText("Unique words", { exact: true }).locator("..")).toContainText("4");

    // 3) QR Code Generator
    await page.goto("/tools/qr-code-generator", { waitUntil: "networkidle" });
    await page.locator("#qr-val").fill("https://nexus.local/audit");
    const [svgDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "SVG", exact: true }).click(),
    ]);
    const svgText = (await readDownloadBuffer(svgDownload)).toString("utf8");
    expect(svgText).toContain("<svg");

    const [pngDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "PNG", exact: true }).click(),
    ]);
    const pngBytes = await readDownloadBuffer(pngDownload);
    expect(Array.from(pngBytes.subarray(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);

    // 4) CSV Viewer
    await page.goto("/tools/csv-viewer", { waitUntil: "networkidle" });
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "team.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("name,role,city\nAsha,Architect,Pune\nRohan,Designer,Delhi\nMia,Engineer,Austin\n"),
    });
    await expect(page.getByText("3 rows × 3 cols")).toBeVisible();
    await page.getByLabel("Filter table rows").fill("Architect");
    await expect(page.getByText("1 rows × 3 cols")).toBeVisible();

    // 5) Password Generator
    await page.goto("/tools/password-generator", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Passphrase" }).click();
    await expect(page.getByText(/bits entropy/i)).toBeVisible();
    await page.getByRole("button", { name: "New" }).click();

    // 6) Invoice Generator
    await page.goto("/tools/invoice-generator", { waitUntil: "networkidle" });
    const initialRows = await page.getByLabel("Unit price").count();
    await page.getByLabel("Unit price").first().fill("500");
    await page.getByRole("button", { name: "Add Item" }).click();
    const [invDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "JSON", exact: true }).click(),
    ]);
    const invJson = JSON.parse((await readDownloadBuffer(invDownload)).toString("utf8"));
    expect(invJson.items.length).toBe(initialRows + 1);

    expect(errors).toEqual([]);
  });

  test("executes multi-step Workflow Builder, persists favorites/history/theme, erases all local data, and renders 404 cleanly", async ({
    page,
    isMobile,
  }) => {
    const errors = trackRuntimeErrors(page);

    // Responsive mobile drawer check when running on mobile-chrome project
    if (isMobile) {
      await page.goto("/", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Open navigation menu" }).click();
      await expect(page.getByRole("dialog", { name: "Mobile navigation drawer" })).toBeVisible();
      await page.keyboard.press("Escape");
    }

    // 1) Workflows execution
    await page.goto("/workflows", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Preset: CSV to Formatted JSON" }).click();
    await page.getByLabel("Workflow text input").fill("name,role\nAlice,Architect\nBob,Designer");
    await page.getByRole("button", { name: /Run Workflow/i }).click();
    await expect(page.getByText(/Outputs \(1\)/)).toBeVisible();

    const [wfDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download", exact: true }).click(),
    ]);
    const wfOutputText = (await readDownloadBuffer(wfDownload)).toString("utf8");
    const parsedWfJson = JSON.parse(wfOutputText);
    expect(parsedWfJson).toEqual([
      { name: "Alice", role: "Architect" },
      { name: "Bob", role: "Designer" },
    ]);

    // 2) Favorites + Recent History persistence
    await page.goto("/tools/image-compressor", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Favorite$/i }).click();
    await expect(page.getByText("Added to favorites").first()).toBeVisible();
    await page.goto("/favorites", { waitUntil: "networkidle" });
    await expect(page.getByRole("main").getByText("Image Compressor")).toBeVisible();

    await page.goto("/recent", { waitUntil: "networkidle" });
    await expect(page.getByRole("main").getByText("Image Compressor").first()).toBeVisible();

    // 3) Theme reload persistence & Erase All Local Data
    await page.goto("/settings", { waitUntil: "networkidle" });
    await page.getByRole("radio", { name: /Dark/i }).click();
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "dark");

    await page.getByRole("button", { name: /Erase All Local Data/i }).click();
    const confirmDialog = page.getByRole("dialog", { name: /Erase all local workspace data\?/i });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole("button", { name: /Erase Everything/i }).click();
    await expect(page.getByText("All local workspace data cleared").first()).toBeVisible();

    await page.goto("/favorites", { waitUntil: "networkidle" });
    await expect(page.getByRole("main").getByText("Image Compressor")).toHaveCount(0);

    expect(errors).toEqual([]);

    // 4) 404 route check (must load cleanly with HTTP 404 and zero hydration errors)
    const notFoundResp = await page.goto("/tools/nonexistent-tool-check-404", {
      waitUntil: "networkidle",
    });
    expect(notFoundResp?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const unexpectedErrors = errors.filter((e) => !e.includes("status of 404"));
    expect(unexpectedErrors).toEqual([]);
  });
});

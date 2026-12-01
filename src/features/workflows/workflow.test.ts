import { describe, expect, it } from "vitest";
import {
  runWorkflowPipeline,
  SerializedWorkflowSchema,
  validateWorkflowChain,
} from "./workflow-engine";

describe("Workflow Engine", () => {
  it("validates step compatibility and rejects mismatched chains", () => {
    const ok = validateWorkflowChain("image", [
      { id: "1", operationId: "img-resize", config: { width: 800, height: 800 } },
      { id: "2", operationId: "img-convert", config: { format: "image/webp", quality: 80 } },
      { id: "3", operationId: "pkg-zip", config: { archiveName: "out.zip" } },
    ]);
    expect(ok.valid).toBe(true);
    expect(ok.outputType).toBe("zip");

    const bad = validateWorkflowChain("image", [
      { id: "1", operationId: "pdf-merge", config: {} },
    ]);
    expect(bad.valid).toBe(false);
    expect(bad.errors[0]).toContain("accepts [pdf]");
  });

  it("executes a multi-step text/data workflow cleanly and validates schema imports", async () => {
    const parsed = SerializedWorkflowSchema.safeParse({
      name: "CSV -> Formatted JSON",
      inputType: "text",
      steps: [
        { id: "1", operationId: "csv-to-json", config: {} },
        { id: "2", operationId: "json-format", config: { minify: false } },
      ],
    });
    expect(parsed.success).toBe(true);

    const ac = new AbortController();
    const out = await runWorkflowPipeline(
      "text",
      parsed.data!.steps,
      { files: [], text: "name,score\nAlice,95\nBob,88" },
      { signal: ac.signal, onProgress: () => {} },
    );
    expect(out).toHaveLength(1);
    const jsonText = await out[0]!.blob.text();
    expect(JSON.parse(jsonText)).toEqual([
      { name: "Alice", score: 95 },
      { name: "Bob", score: 88 },
    ]);
  });
});

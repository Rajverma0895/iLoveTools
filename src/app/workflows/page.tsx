"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Play,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ToolFileDropzone } from "@/components/file-upload/ToolFileDropzone";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import {
  getAllWorkflows,
  saveWorkflowRecord,
  deleteWorkflowRecord,
  type WorkflowRecord,
} from "@/lib/storage/db";
import {
  runWorkflowPipeline,
  SerializedWorkflowSchema,
  validateWorkflowChain,
  WORKFLOW_OPERATIONS,
  WORKFLOW_PRESETS,
  type WorkflowArtifact,
  type WorkflowStep,
} from "@/features/workflows/workflow-engine";
import { downloadBlob, downloadText } from "@/lib/processing/file-io";
import { formatBytes } from "@/lib/utils/format";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";

export default function WorkflowsPage() {
  const notify = useWorkspaceStore((s) => s.notify);

  const [workflowName, setWorkflowName] = React.useState("Optimize Web Images");
  const [inputType, setInputType] = React.useState<"image" | "pdf" | "text">("image");
  const [steps, setSteps] = React.useState<WorkflowStep[]>(WORKFLOW_PRESETS[0]!.steps);
  const [files, setFiles] = React.useState<File[]>([]);
  const [textInput, setTextInput] = React.useState("");

  const [savedWorkflows, setSavedWorkflows] = React.useState<WorkflowRecord[]>([]);
  const [running, setRunning] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [statusLabel, setStatusLabel] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState("");
  const [artifacts, setArtifacts] = React.useState<WorkflowArtifact[]>([]);
  const [textPreview, setTextPreview] = React.useState("");
  const abortRef = React.useRef<AbortController | null>(null);

  const loadSaved = React.useCallback(async () => {
    const list = await getAllWorkflows().catch(() => []);
    setSavedWorkflows(list);
  }, []);

  React.useEffect(() => {
    let active = true;
    getAllWorkflows()
      .then((list) => {
        if (active) setSavedWorkflows(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const validation = React.useMemo(
    () => validateWorkflowChain(inputType, steps),
    [inputType, steps],
  );

  const availableOps = React.useMemo(
    () =>
      WORKFLOW_OPERATIONS.filter((op) =>
        op.accepts.includes(validation.outputType === "zip" ? "image" : validation.outputType),
      ),
    [validation.outputType],
  );

  const addStep = (operationId: string) => {
    const spec = WORKFLOW_OPERATIONS.find((o) => o.id === operationId);
    if (!spec) return;
    setSteps((prev) => [
      ...prev,
      {
        id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        operationId: spec.id,
        config: { ...spec.defaultConfig },
      },
    ]);
  };

  const moveStep = (idx: number, delta: -1 | 1) => {
    setSteps((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      if (item) next.splice(target, 0, item);
      return next;
    });
  };

  const handleRun = async () => {
    setErrorMsg("");
    setArtifacts([]);
    setTextPreview("");
    setRunning(true);
    setProgress(0);
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const out = await runWorkflowPipeline(
        inputType,
        steps,
        { files, text: textInput },
        {
          signal: ac.signal,
          onProgress: (pct, lbl) => {
            setProgress(pct);
            setStatusLabel(lbl);
          },
        },
      );
      setArtifacts(out);
      if (out[0]?.mimeType === "text/plain") {
        setTextPreview(await out[0].blob.text());
      }
      notify("Workflow completed", "success");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Workflow execution failed.");
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  };

  const handleSave = async () => {
    const id = workflowName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || `wf-${Date.now()}`;
    await saveWorkflowRecord({
      id,
      name: workflowName.trim() || "Untitled Workflow",
      description: inputType,
      steps,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await loadSaved();
    notify("Saved workflow locally to IndexedDB", "success");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const parsed = SerializedWorkflowSchema.parse(JSON.parse(await file.text()));
      setWorkflowName(parsed.name);
      setInputType(parsed.inputType);
      setSteps(parsed.steps);
      notify("Imported validated workflow definition", "success");
    } catch {
      notify("Invalid workflow JSON schema. Only declarative NEXUS definitions are accepted.", "error");
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Workflow Builder
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Chain multiple local operations into a single reproducible pipeline with step validation and cancellation.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {WORKFLOW_PRESETS.map((preset) => (
            <Button
              key={preset.name}
              size="sm"
              variant="subtle"
              onClick={() => {
                setWorkflowName(preset.name);
                setInputType(preset.inputType);
                setSteps(preset.steps);
                setFiles([]);
                setArtifacts([]);
                setErrorMsg("");
              }}
            >
              Preset: {preset.name}
            </Button>
          ))}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Pipeline Builder */}
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <div className="flex flex-1 flex-wrap items-center gap-3">
                <input
                  aria-label="Workflow name"
                  type="text"
                  value={workflowName}
                  onChange={(e) => setWorkflowName(e.target.value)}
                  className="min-h-9 flex-1 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm font-medium"
                />
                <select
                  aria-label="Input payload type"
                  value={inputType}
                  onChange={(e) => {
                    setInputType(e.target.value as typeof inputType);
                    setFiles([]);
                    setArtifacts([]);
                  }}
                  className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                >
                  <option value="image">Input: Image(s)</option>
                  <option value="pdf">Input: PDF(s)</option>
                  <option value="text">Input: Text / CSV / JSON</option>
                </select>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => void handleSave()}>
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    downloadText(
                      JSON.stringify({ name: workflowName, description: "", inputType, steps }, null, 2),
                      "nexus-workflow.json",
                      "application/json",
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export</span>
                </Button>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-subtle)]">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import</span>
                  <input type="file" accept=".json" className="visually-hidden" onChange={handleImportJson} />
                </label>
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {steps.map((step, idx) => {
                const spec = WORKFLOW_OPERATIONS.find((o) => o.id === step.operationId);
                return (
                  <div
                    key={step.id}
                    className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge tone="accent">Step {idx + 1}</Badge>
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          {spec?.name ?? step.operationId}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" aria-label="Move step up" disabled={idx === 0} onClick={() => moveStep(idx, -1)}>
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button size="icon" variant="ghost" aria-label="Move step down" disabled={idx === steps.length - 1} onClick={() => moveStep(idx, 1)}>
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button size="icon" variant="ghost" aria-label="Remove step" onClick={() => setSteps((s) => s.filter((x) => x.id !== step.id))}>
                          <X className="h-3.5 w-3.5 text-[var(--danger)]" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {spec && spec.fields.length > 0 ? (
                      <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                        {spec.fields.map((field) => {
                          const fieldId = `wf-${step.id}-${field.key}`;
                          return (
                          <div key={field.key}>
                            {field.type === "boolean" ? (
                              <label className="inline-flex cursor-pointer items-center gap-1.5 pt-4 text-xs">
                                <input
                                  type="checkbox"
                                  checked={Boolean(step.config[field.key])}
                                  onChange={(e) =>
                                    setSteps((prev) =>
                                      prev.map((s) =>
                                        s.id === step.id
                                          ? { ...s, config: { ...s.config, [field.key]: e.target.checked } }
                                          : s,
                                      ),
                                    )
                                  }
                                />
                                <span>{field.label}</span>
                              </label>
                            ) : field.type === "select" ? (
                              <>
                                <label htmlFor={fieldId} className="block text-[11px] text-[var(--text-muted)]">{field.label}</label>
                                <select
                                  id={fieldId}
                                  value={String(step.config[field.key] ?? "")}
                                  onChange={(e) =>
                                    setSteps((prev) =>
                                      prev.map((s) =>
                                        s.id === step.id
                                          ? { ...s, config: { ...s.config, [field.key]: e.target.value } }
                                          : s,
                                      ),
                                    )
                                  }
                                  className="mt-0.5 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 text-xs"
                                >
                                  {field.options?.map((opt) => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                  ))}
                                </select>
                              </>
                            ) : (
                              <>
                                <label htmlFor={fieldId} className="block text-[11px] text-[var(--text-muted)]">{field.label}</label>
                                <input
                                  id={fieldId}
                                  type={field.type === "number" ? "number" : "text"}
                                  min={field.min}
                                  max={field.max}
                                  value={String(step.config[field.key] ?? "")}
                                  onChange={(e) =>
                                    setSteps((prev) =>
                                      prev.map((s) =>
                                        s.id === step.id
                                          ? {
                                              ...s,
                                              config: {
                                                ...s.config,
                                                [field.key]:
                                                  field.type === "number" ? Number(e.target.value) : e.target.value,
                                              },
                                            }
                                          : s,
                                      ),
                                    )
                                  }
                                  className="mt-0.5 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 text-xs"
                                />
                              </>
                            )}
                          </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {/* Add Compatible Step */}
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Add Step:</span>
                {availableOps.map((op) => (
                  <Button key={op.id} size="sm" variant="subtle" onClick={() => addStep(op.id)}>
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>{op.name}</span>
                  </Button>
                ))}
              </div>

              {!validation.valid ? (
                <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
                  {validation.errors.map((err, i) => <div key={i}>{err}</div>)}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Right: Inputs, Run & Outputs */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader><h2 className="text-sm font-semibold">Input &amp; Execute</h2></CardHeader>
            <CardContent className="space-y-4">
              {inputType === "text" ? (
                <textarea
                  aria-label="Workflow text input"
                  rows={6}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Paste CSV, JSON, or text (or drop a file below)…"
                  className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2.5 font-mono text-xs"
                />
              ) : null}

              <ToolFileDropzone
                accept={inputType === "image" ? "image/*" : inputType === "pdf" ? "application/pdf,.pdf" : ".txt,.csv,.json"}
                multiple={inputType !== "text"}
                label={`Drop ${inputType.toUpperCase()} input file(s)`}
                onFiles={setFiles}
                compact
              />

              {files.length > 0 ? (
                <div className="text-xs text-[var(--text-secondary)]">
                  Loaded: {files.map((f) => f.name).join(", ")}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  disabled={running || !validation.valid}
                  onClick={() => void handleRun()}
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>{running ? `${statusLabel || "Running"} (${progress}%)` : "Run Workflow"}</span>
                </Button>
                {running ? (
                  <Button variant="danger" size="sm" onClick={() => abortRef.current?.abort()}>
                    Cancel
                  </Button>
                ) : null}
              </div>

              {errorMsg ? <p role="alert" className="text-xs text-[var(--danger)]">{errorMsg}</p> : null}

              {artifacts.length > 0 ? (
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  <div className="text-xs font-semibold text-[var(--success)]">Outputs ({artifacts.length})</div>
                  {artifacts.map((art, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
                      <span className="truncate font-mono">{art.name} ({formatBytes(art.blob.size)})</span>
                      <Button size="sm" variant="secondary" onClick={() => downloadBlob(art.blob, art.name)}>
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download</span>
                      </Button>
                    </div>
                  ))}
                  {textPreview ? (
                    <pre className="max-h-48 overflow-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono text-xs">
                      {textPreview}
                    </pre>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {savedWorkflows.length > 0 ? (
            <Card>
              <CardHeader><h2 className="text-sm font-semibold">Saved Local Workflows</h2></CardHeader>
              <ul className="divide-y divide-[var(--border-subtle)] text-xs">
                {savedWorkflows.map((wf) => (
                  <li key={wf.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setWorkflowName(wf.name);
                        setInputType((wf.description as "image" | "pdf" | "text") || "image");
                        setSteps(wf.steps);
                      }}
                      className="text-left font-medium text-[var(--accent-text)] hover:underline"
                    >
                      {wf.name} ({wf.steps.length} steps)
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${wf.name}`}
                      onClick={async () => {
                        await deleteWorkflowRecord(wf.id);
                        await loadSaved();
                      }}
                      className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

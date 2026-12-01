"use client";

import * as React from "react";
import { ArrowDownUp, Download, Table as TableIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  AreaChart,
  Area,
} from "recharts";
import { ToolFileDropzone } from "@/components/file-upload/ToolFileDropzone";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  buildExcelBuffer,
  cleanDatasetRows,
  compareCsvTables,
  csvTextToJson,
  jsonTextToCsv,
  parseCsvText,
  profileDataset,
  readExcelWorkbook,
  serializeTableToCsv,
  type ColumnProfile,
  type WorkbookSheetData,
} from "@/tools/data/data-engine";
import { downloadBlob, downloadText } from "@/lib/processing/file-io";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { ToolWorkspaceProps } from "@/types/tools";

const SAMPLE_CSV = `month,revenue,expenses,users\nJan,12400,7200,410\nFeb,14800,7800,520\nMar,16100,8100,615\nApr,19500,8900,790\nMay,22400,9400,940`;
const CHART_COLORS = ["#1D4ED8", "#0F766E", "#D97706", "#7C3AED", "#DC2626"];

function JsonTreeNode({
  name,
  value,
  path,
  depth = 0,
}: {
  name: string;
  value: unknown;
  path: string;
  depth?: number;
}) {
  const [open, setOpen] = React.useState(depth < 2);
  const isObj = value !== null && typeof value === "object";
  const isArr = Array.isArray(value);

  if (!isObj) {
    return (
      <div className="flex items-center justify-between gap-2 py-0.5 pl-4 font-mono text-xs">
        <span>
          <span className="text-[var(--accent-text)]">{name}</span>:{" "}
          <span className="text-[var(--text-primary)]">{JSON.stringify(value)}</span>
        </span>
        <CopyButton text={path} label={path} size="sm" variant="ghost" />
      </div>
    );
  }

  const entries = isArr
    ? (value as unknown[]).map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div className="pl-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 py-0.5 font-mono text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)]"
      >
        <span>{open ? "▾" : "▸"}</span>
        <span>{name}</span>
        <Badge tone="neutral">{isArr ? `[${entries.length}]` : `{${entries.length}}`}</Badge>
      </button>
      {open ? (
        <div className="border-l border-[var(--border-subtle)] pl-2">
          {entries.slice(0, 200).map(([k, v]) => (
            <JsonTreeNode
              key={k}
              name={k}
              value={v}
              path={isArr ? `${path}[${k}]` : `${path}.${k}`}
              depth={depth + 1}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function DataWorkspace({ tool, initialText, initialFiles }: ToolWorkspaceProps) {
  const notify = useWorkspaceStore((s) => s.notify);

  const [rawText, setRawText] = React.useState<string>(() => {
    if (initialText) return initialText;
    if (tool.id === "json-tree-viewer") {
      return JSON.stringify(
        {
          workspace: "NEXUS",
          stats: { local: true, categories: 12 },
          formats: ["CSV", "JSON", "XLSX"],
        },
        null,
        2,
      );
    }
    return SAMPLE_CSV;
  });

  const [secondaryText, setSecondaryText] = React.useState<string>(
    "month,revenue,expenses,users\nJan,12400,7200,410\nFeb,15200,7800,520\nJun,24100,9900,1040",
  );
  const [errorMsg, setErrorMsg] = React.useState("");

  // Table Studio state
  const [filterText, setFilterText] = React.useState("");
  const [sortCol, setSortCol] = React.useState("");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc");
  const [page, setPage] = React.useState(0);
  const [editableRows, setEditableRows] = React.useState<Record<string, string>[] | null>(null);

  // CSV <-> JSON
  const [convDir, setConvDir] = React.useState<"csv-to-json" | "json-to-csv">("csv-to-json");
  const [convOutput, setConvOutput] = React.useState("");

  // Profiler
  const [profile, setProfile] = React.useState<{
    rowCount: number;
    columnCount: number;
    missingCells: number;
    columns: ColumnProfile[];
  } | null>(null);

  // Cleaner
  const [dedupeKeys, setDedupeKeys] = React.useState<string[]>([]);
  const [filterCol, setFilterCol] = React.useState("");
  const [filterVal, setFilterVal] = React.useState("");

  // Diff
  const [diffKeyCol, setDiffKeyCol] = React.useState("month");

  // Chart Generator
  const [chartType, setChartType] = React.useState<"bar" | "line" | "area" | "pie">("bar");
  const [xCol, setXCol] = React.useState("month");
  const [yCol, setYCol] = React.useState("revenue");
  const [showChartTable, setShowChartTable] = React.useState(false);

  // Excel XLSX
  const [sheets, setSheets] = React.useState<WorkbookSheetData[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = React.useState(0);

  const loadFiles = React.useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      setErrorMsg("");

      if (/\.xlsx$/i.test(f.name) || tool.id === "spreadsheet-preview") {
        if (/\.xlsx$/i.test(f.name)) {
          try {
            const buf = await f.arrayBuffer();
            const loaded = await readExcelWorkbook(buf);
            setSheets(loaded);
            setActiveSheetIdx(0);
            if (loaded[0]) {
              setRawText(serializeTableToCsv(loaded[0].headers, loaded[0].rows));
            }
            return;
          } catch (e) {
            setErrorMsg(e instanceof Error ? e.message : "Could not read XLSX file.");
            return;
          }
        }
      }

      const txt = await f.text();
      setRawText(txt);
      setEditableRows(null);
      setPage(0);
    },
    [tool.id],
  );

  React.useEffect(() => {
    if (!initialFiles || initialFiles.length === 0) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadFiles(initialFiles);
    });
    return () => {
      active = false;
    };
  }, [initialFiles, loadFiles]);

  const parsedTable = React.useMemo(() => {
    if (tool.id === "json-tree-viewer") return { headers: [], rows: [], delimiter: "," };
    const t = rawText.trim();
    if (t.startsWith("[") || t.startsWith("{")) {
      try {
        return parseCsvText(jsonTextToCsv(t));
      } catch {
        return parseCsvText(rawText);
      }
    }
    return parseCsvText(rawText);
  }, [rawText, tool.id]);

  // Run dataset profiler cleanly
  React.useEffect(() => {
    if (tool.id !== "dataset-statistics" || parsedTable.headers.length === 0) return;
    let active = true;
    profileDataset(parsedTable.headers, parsedTable.rows)
      .then((res) => {
        if (active) setProfile(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [parsedTable, tool.id]);

  const effectiveProfile = parsedTable.headers.length > 0 ? profile : null;
  const effectiveXCol = parsedTable.headers.includes(xCol) ? xCol : (parsedTable.headers[0] ?? "");
  const effectiveYCol = parsedTable.headers.includes(yCol)
    ? yCol
    : (parsedTable.headers[1] ?? parsedTable.headers[0] ?? "");
  const effectiveDiffKeyCol = parsedTable.headers.includes(diffKeyCol) ? diffKeyCol : "";

  if (tool.id === "json-tree-viewer") {
    let parsed: unknown = null;
    let err = "";
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      err = e instanceof Error ? e.message : "Invalid JSON";
    }
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="tree-json-in" className="text-xs font-medium text-[var(--text-secondary)]">
            JSON Input
          </label>
          <textarea
            id="tree-json-in"
            rows={14}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-xs"
          />
        </div>
        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Interactive JSON Tree</h2></CardHeader>
          <CardContent className="max-h-96 overflow-auto">
            {err ? (
              <p role="alert" className="text-xs text-[var(--danger)]">{err}</p>
            ) : (
              <JsonTreeNode name="$" value={parsed} path="$" />
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "csv-json-converter") {
    const runConvert = () => {
      setErrorMsg("");
      try {
        setConvOutput(
          convDir === "csv-to-json" ? csvTextToJson(rawText, 2) : jsonTextToCsv(rawText),
        );
      } catch (e) {
        setErrorMsg(e instanceof Error ? e.message : "Conversion failed.");
      }
    };

    return (
      <div className="space-y-4">
        <ToolFileDropzone accept=".csv,.tsv,.json" label="Drop CSV or JSON file" onFiles={(f) => void loadFiles(f)} compact />
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant={convDir === "csv-to-json" ? "primary" : "secondary"} onClick={() => setConvDir("csv-to-json")}>
            CSV → JSON
          </Button>
          <Button size="sm" variant={convDir === "json-to-csv" ? "primary" : "secondary"} onClick={() => setConvDir("json-to-csv")}>
            JSON → CSV
          </Button>
          <Button size="sm" variant="primary" onClick={runConvert}>Convert</Button>
          <CopyButton text={convOutput} />
          <Button
            size="sm"
            variant="secondary"
            disabled={!convOutput}
            onClick={() => downloadText(convOutput, convDir === "csv-to-json" ? "converted.json" : "converted.csv")}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download</span>
          </Button>
        </div>
        {errorMsg ? <p role="alert" className="text-xs text-[var(--danger)]">{errorMsg}</p> : null}
        <div className="grid gap-4 lg:grid-cols-2">
          <textarea aria-label="Source CSV or JSON" rows={12} value={rawText} onChange={(e) => setRawText(e.target.value)} className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-xs" />
          <textarea readOnly aria-label="Converted output" rows={12} value={convOutput} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-xs" />
        </div>
      </div>
    );
  }

  if (tool.id === "dataset-statistics") {
    return (
      <div className="space-y-4">
        <ToolFileDropzone accept=".csv,.tsv,.json" label="Drop CSV or JSON array to profile" onFiles={(f) => void loadFiles(f)} compact />
        <textarea aria-label="Dataset input" rows={5} value={rawText} onChange={(e) => setRawText(e.target.value)} className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-xs" />

        {effectiveProfile ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Badge tone="accent">{effectiveProfile.rowCount} rows</Badge>
              <Badge tone="neutral">{effectiveProfile.columnCount} columns</Badge>
              <Badge tone={effectiveProfile.missingCells > 0 ? "warning" : "success"}>
                {effectiveProfile.missingCells} missing cells
              </Badge>
              <CopyButton text={JSON.stringify(effectiveProfile, null, 2)} label="Copy Profile JSON" />
            </div>

            <div className="responsive-table-wrap rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <table className="w-full text-left text-xs">
                <caption className="visually-hidden">Column statistics profile</caption>
                <thead className="bg-[var(--bg-subtle)]">
                  <tr>
                    <th scope="col" className="px-3 py-2">Column</th>
                    <th scope="col" className="px-3 py-2">Type</th>
                    <th scope="col" className="px-3 py-2">Non-Null</th>
                    <th scope="col" className="px-3 py-2">Unique</th>
                    <th scope="col" className="px-3 py-2">Min / Max</th>
                    <th scope="col" className="px-3 py-2">Mean / Median</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                  {effectiveProfile.columns.map((c) => (
                    <tr key={c.name}>
                      <th scope="row" className="px-3 py-2 font-sans font-medium">{c.name}</th>
                      <td className="px-3 py-2"><Badge tone="neutral">{c.inferredType}</Badge></td>
                      <td className="px-3 py-2">{c.nonEmptyCount}</td>
                      <td className="px-3 py-2">{c.uniqueCount}</td>
                      <td className="px-3 py-2">
                        {c.min !== undefined ? `${c.min} / ${c.max}` : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {c.mean !== undefined ? `${c.mean.toFixed(2)} / ${c.median?.toFixed(2)}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  if (tool.id === "csv-compare") {
    const leftTable = parseCsvText(rawText);
    const rightTable = parseCsvText(secondaryText);
    const diff = compareCsvTables(leftTable, rightTable, effectiveDiffKeyCol || undefined);
    return (
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="csv-cmp-left" className="block text-xs font-medium text-[var(--text-secondary)]">Baseline CSV</label>
            <textarea id="csv-cmp-left" rows={7} value={rawText} onChange={(e) => setRawText(e.target.value)} className="mt-1 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs" />
          </div>
          <div>
            <label htmlFor="csv-cmp-right" className="block text-xs font-medium text-[var(--text-secondary)]">Updated CSV</label>
            <textarea id="csv-cmp-right" rows={7} value={secondaryText} onChange={(e) => setSecondaryText(e.target.value)} className="mt-1 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="diff-key-col" className="text-xs font-medium text-[var(--text-secondary)]">Match Key Column:</label>
          <select id="diff-key-col" value={effectiveDiffKeyCol} onChange={(e) => setDiffKeyCol(e.target.value)} className="min-h-8 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 text-xs">
            <option value="">Row Position</option>
            {leftTable.headers.map((h) => <option key={h} value={h}>{h}</option>)}
          </select>
          <Badge tone="success">+{diff.added.length} added</Badge>
          <Badge tone="danger">-{diff.removed.length} removed</Badge>
          <Badge tone="warning">{diff.modified.length} modified</Badge>
          <Badge tone="neutral">{diff.unchangedCount} unchanged</Badge>
        </div>

        {diff.modified.length > 0 ? (
          <Card>
            <CardHeader><h2 className="text-sm font-semibold">Modified Rows</h2></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {diff.modified.map((m, i) => (
                <div key={i} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono">
                  <div className="font-semibold text-[var(--text-primary)]">Key: {m.key}</div>
                  {m.changedFields.map((f) => (
                    <div key={f} className="text-[var(--text-secondary)]">
                      {f}: <span className="text-[var(--danger)]">{m.before[f]}</span> → <span className="text-[var(--success)]">{m.after[f]}</span>
                    </div>
                  ))}
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>
    );
  }

  if (tool.id === "data-chart-generator") {
    const chartData = parsedTable.rows.slice(0, 60).map((r) => ({
      ...r,
      [effectiveYCol]: Number(r[effectiveYCol]) || 0,
    }));

    return (
      <div className="space-y-4">
        <ToolFileDropzone accept=".csv,.json" label="Drop CSV or JSON array to chart" onFiles={(f) => void loadFiles(f)} compact />
        <div className="grid gap-3 sm:grid-cols-4">
          <select aria-label="Chart Type" value={chartType} onChange={(e) => setChartType(e.target.value as typeof chartType)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-sm">
            <option value="bar">Bar Chart</option>
            <option value="line">Line Chart</option>
            <option value="area">Area Chart</option>
            <option value="pie">Pie Chart</option>
          </select>
          <select aria-label="Category / X-Axis" value={effectiveXCol} onChange={(e) => setXCol(e.target.value)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-sm">
            {parsedTable.headers.map((h) => <option key={h} value={h}>X: {h}</option>)}
          </select>
          <select aria-label="Value / Y-Axis" value={effectiveYCol} onChange={(e) => setYCol(e.target.value)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-sm">
            {parsedTable.headers.map((h) => <option key={h} value={h}>Y: {h}</option>)}
          </select>
          <Button size="sm" variant="secondary" onClick={() => setShowChartTable((v) => !v)}>
            <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showChartTable ? "Hide Table" : "Accessible Table"}</span>
          </Button>
        </div>

        <Card>
          <CardContent className="h-80 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === "bar" ? (
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey={effectiveXCol} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey={effectiveYCol} fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : chartType === "line" ? (
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey={effectiveXCol} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey={effectiveYCol} stroke="#1D4ED8" strokeWidth={2} />
                </LineChart>
              ) : chartType === "area" ? (
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey={effectiveXCol} />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey={effectiveYCol} stroke="#1D4ED8" fill="#1D4ED8" fillOpacity={0.2} />
                </AreaChart>
              ) : (
                <PieChart>
                  <Tooltip />
                  <Legend />
                  <Pie data={chartData} dataKey={effectiveYCol} nameKey={effectiveXCol} cx="50%" cy="50%" outerRadius={100} label>
                    {chartData.map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              )}
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {showChartTable ? (
          <div className="responsive-table-wrap rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <caption className="p-2 text-left font-medium text-[var(--text-secondary)]">Plotted chart dataset</caption>
              <thead className="bg-[var(--bg-subtle)]">
                <tr>
                  <th scope="col" className="px-3 py-2">{effectiveXCol}</th>
                  <th scope="col" className="px-3 py-2">{effectiveYCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {chartData.map((r, i) => (
                  <tr key={i}>
                    <td className="px-3 py-1.5">{String(r[effectiveXCol] ?? "")}</td>
                    <td className="px-3 py-1.5 font-mono">{String(r[effectiveYCol] ?? "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    );
  }

  // CSV Viewer/Editor, Data Cleaner, Spreadsheet Preview
  const activeRows = editableRows ?? parsedTable.rows;
  let displayRows = activeRows;

  if (tool.id === "data-cleaner") {
    const cleaned = cleanDatasetRows(parsedTable.headers, activeRows, {
      dedupeKeys,
      filterColumn: filterCol || undefined,
      filterContains: filterVal,
      sortColumn: sortCol || undefined,
      sortDir,
    });
    displayRows = cleaned.rows;
  } else {
    if (filterText.trim()) {
      const q = filterText.trim().toLowerCase();
      displayRows = displayRows.filter((r) =>
        parsedTable.headers.some((h) => (r[h] ?? "").toLowerCase().includes(q)),
      );
    }
    if (sortCol) {
      const dir = sortDir === "desc" ? -1 : 1;
      displayRows = [...displayRows].sort((a, b) => {
        const va = a[sortCol] ?? "";
        const vb = b[sortCol] ?? "";
        const na = Number(va);
        const nb = Number(vb);
        if (va !== "" && vb !== "" && !Number.isNaN(na) && !Number.isNaN(nb)) {
          return (na - nb) * dir;
        }
        return va.localeCompare(vb) * dir;
      });
    }
  }

  const pageSize = 50;
  const pageCount = Math.max(1, Math.ceil(displayRows.length / pageSize));
  const pagedRows = displayRows.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <div className="space-y-4">
      <ToolFileDropzone
        accept={tool.id === "spreadsheet-preview" ? ".xlsx,.csv,.json" : ".csv,.tsv,.json"}
        label={
          tool.id === "spreadsheet-preview"
            ? "Drop an Excel (.xlsx), CSV, or JSON file"
            : "Drop a CSV or TSV file"
        }
        onFiles={(f) => void loadFiles(f)}
        compact
      />

      {errorMsg ? <p role="alert" className="text-xs text-[var(--danger)]">{errorMsg}</p> : null}

      {sheets.length > 1 ? (
        <div className="flex flex-wrap gap-1.5">
          {sheets.map((s, idx) => (
            <Button
              key={s.name}
              size="sm"
              variant={idx === activeSheetIdx ? "primary" : "secondary"}
              onClick={() => {
                setActiveSheetIdx(idx);
                setRawText(serializeTableToCsv(s.headers, s.rows));
              }}
            >
              {s.name}
            </Button>
          ))}
        </div>
      ) : null}

      {tool.id === "data-cleaner" && parsedTable.headers.length > 0 ? (
        <Card>
          <CardContent className="space-y-3 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-[var(--text-secondary)]">Dedupe keys:</span>
              {parsedTable.headers.map((h) => (
                <label key={h} className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1">
                  <input
                    type="checkbox"
                    checked={dedupeKeys.includes(h)}
                    onChange={(e) =>
                      setDedupeKeys((prev) =>
                        e.target.checked ? [...prev, h] : prev.filter((k) => k !== h),
                      )
                    }
                  />
                  <span>{h}</span>
                </label>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <select aria-label="Filter column" value={filterCol} onChange={(e) => setFilterCol(e.target.value)} className="min-h-8 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2">
                <option value="">No row filter</option>
                {parsedTable.headers.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
              <input aria-label="Filter contains" type="text" value={filterVal} onChange={(e) => setFilterVal(e.target.value)} placeholder="Contains value…" className="min-h-8 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" />
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Filter table rows"
            value={filterText}
            onChange={(e) => {
              setFilterText(e.target.value);
              setPage(0);
            }}
            placeholder="Search rows…"
            className="min-h-8 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-xs"
          />
          <Badge tone="neutral">{displayRows.length} rows × {parsedTable.headers.length} cols</Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => downloadText(serializeTableToCsv(parsedTable.headers, displayRows), "dataset.csv", "text/csv")}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => downloadText(JSON.stringify(displayRows, null, 2), "dataset.json", "application/json")}
          >
            JSON
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={async () => {
              const bytes = await buildExcelBuffer("Sheet1", parsedTable.headers, displayRows);
              downloadBlob(
                new Blob([bytes.buffer as ArrayBuffer], {
                  type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                }),
                "dataset.xlsx",
              );
              notify("Exported Excel (.xlsx)", "success");
            }}
          >
            Export XLSX
          </Button>
        </div>
      </div>

      {parsedTable.headers.length > 0 ? (
        <div className="responsive-table-wrap max-h-[460px] rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="visually-hidden">Interactive data table</caption>
            <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)]">
              <tr>
                {parsedTable.headers.map((h) => (
                  <th key={h} scope="col" className="border-b border-[var(--border-subtle)] px-3 py-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (sortCol === h) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                        else {
                          setSortCol(h);
                          setSortDir("asc");
                        }
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                    >
                      <span>{h}</span>
                      <ArrowDownUp className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {pagedRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-[var(--bg-canvas)]">
                  {parsedTable.headers.map((h) => (
                    <td key={h} className="px-3 py-1.5 font-mono">
                      {tool.id === "csv-viewer" ? (
                        <input
                          type="text"
                          aria-label={`${h} row ${rIdx + 1}`}
                          value={row[h] ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            const base = editableRows ? [...editableRows] : [...parsedTable.rows];
                            const targetIndex = page * pageSize + rIdx;
                            if (base[targetIndex]) {
                              base[targetIndex] = { ...base[targetIndex], [h]: val };
                              setEditableRows(base);
                            }
                          }}
                          className="w-full min-w-20 bg-transparent focus:bg-[var(--bg-surface)] focus:outline-none"
                        />
                      ) : (
                        <span>{row[h] ?? ""}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {pageCount > 1 ? (
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
          <span>Page {page + 1} of {pageCount}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button size="sm" variant="secondary" disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

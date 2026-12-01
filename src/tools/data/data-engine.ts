import Papa from "papaparse";

export interface ParsedTable {
  headers: string[];
  rows: Record<string, string>[];
  delimiter: string;
}

export function parseCsvText(input: string): ParsedTable {
  const trimmed = input.trim();
  if (!trimmed) {
    return { headers: [], rows: [], delimiter: "," };
  }

  const res = Papa.parse<Record<string, string>>(trimmed, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  const headers = res.meta.fields ?? [];
  const rows = (res.data ?? []).map((row) => {
    const clean: Record<string, string> = {};
    for (const h of headers) {
      clean[h] = row[h] !== undefined && row[h] !== null ? String(row[h]) : "";
    }
    return clean;
  });

  return {
    headers,
    rows,
    delimiter: res.meta.delimiter || ",",
  };
}

export function serializeTableToCsv(
  headers: string[],
  rows: Record<string, unknown>[],
  delimiter = ",",
): string {
  return Papa.unparse(
    {
      fields: headers,
      data: rows.map((r) => headers.map((h) => r[h] ?? "")),
    },
    { delimiter },
  );
}

export function flattenObjectForCsv(obj: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  if (obj === null || obj === undefined) return out;
  if (typeof obj !== "object" || Array.isArray(obj)) {
    out[prefix || "value"] = Array.isArray(obj) ? JSON.stringify(obj) : String(obj);
    return out;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      Object.assign(out, flattenObjectForCsv(v, key));
    } else if (Array.isArray(v)) {
      out[key] = JSON.stringify(v);
    } else {
      out[key] = v === null || v === undefined ? "" : String(v);
    }
  }
  return out;
}

export function jsonTextToCsv(jsonText: string, delimiter = ","): string {
  const parsed: unknown = JSON.parse(jsonText);
  const items = Array.isArray(parsed) ? parsed : [parsed];
  const flattened = items.map((item) => flattenObjectForCsv(item));
  const headerSet = new Set<string>();
  for (const row of flattened) {
    for (const key of Object.keys(row)) headerSet.add(key);
  }
  const headers = Array.from(headerSet);
  return serializeTableToCsv(headers, flattened, delimiter);
}

export function csvTextToJson(csvText: string, indent = 2): string {
  const table = parseCsvText(csvText);
  const typedRows = table.rows.map((row) => {
    const obj: Record<string, string | number | boolean | null> = {};
    for (const h of table.headers) {
      const val = row[h] ?? "";
      if (val === "") obj[h] = "";
      else if (val === "true") obj[h] = true;
      else if (val === "false") obj[h] = false;
      else if (/^-?\d+(\.\d+)?$/.test(val) && val.length < 16) obj[h] = Number(val);
      else obj[h] = val;
    }
    return obj;
  });
  return JSON.stringify(typedRows, null, indent);
}

export interface ColumnProfile {
  name: string;
  inferredType: "number" | "boolean" | "date" | "string";
  nonEmptyCount: number;
  nullCount: number;
  uniqueCount: number;
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  stdDev?: number;
  sampleValues: string[];
}

export async function profileDataset(
  headers: string[],
  rows: Record<string, unknown>[],
): Promise<{ rowCount: number; columnCount: number; missingCells: number; columns: ColumnProfile[] }> {
  // Dynamically leverage arquero for structured column table projection when available
  const aq = await import("arquero");
  const table = aq.from(rows);
  const rowCount = table.numRows();
  let missingCells = 0;

  const columns: ColumnProfile[] = headers.map((colName) => {
    let nullCount = 0;
    const rawVals: string[] = [];
    const distinct = new Set<string>();
    const nums: number[] = [];
    let boolHits = 0;
    let dateHits = 0;

    for (let i = 0; i < rows.length; i += 1) {
      const raw = rows[i]?.[colName];
      const str = raw === null || raw === undefined ? "" : String(raw).trim();
      if (!str) {
        nullCount += 1;
        missingCells += 1;
      } else {
        rawVals.push(str);
        distinct.add(str);
        if (str === "true" || str === "false") boolHits += 1;
        else if (/^-?\d+(\.\d+)?$/.test(str)) nums.push(Number(str));
        else if (!Number.isNaN(Date.parse(str)) && /[-/:]/.test(str)) dateHits += 1;
      }
    }

    const nonEmptyCount = rawVals.length;
    let inferredType: ColumnProfile["inferredType"] = "string";
    if (nonEmptyCount > 0) {
      if (nums.length === nonEmptyCount) inferredType = "number";
      else if (boolHits === nonEmptyCount) inferredType = "boolean";
      else if (dateHits === nonEmptyCount) inferredType = "date";
    }

    let min: number | undefined;
    let max: number | undefined;
    let mean: number | undefined;
    let median: number | undefined;
    let stdDev: number | undefined;

    if (inferredType === "number" && nums.length > 0) {
      const sorted = [...nums].sort((a, b) => a - b);
      min = sorted[0];
      max = sorted[sorted.length - 1];
      const sum = nums.reduce((acc, v) => acc + v, 0);
      mean = sum / nums.length;
      const mid = Math.floor(sorted.length / 2);
      median =
        sorted.length % 2 === 0
          ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2
          : sorted[mid];
      const variance =
        nums.reduce((acc, v) => acc + Math.pow(v - (mean ?? 0), 2), 0) / nums.length;
      stdDev = Math.sqrt(variance);
    }

    return {
      name: colName,
      inferredType,
      nonEmptyCount,
      nullCount,
      uniqueCount: distinct.size,
      min,
      max,
      mean,
      median,
      stdDev,
      sampleValues: Array.from(distinct).slice(0, 3),
    };
  });

  return {
    rowCount,
    columnCount: headers.length,
    missingCells,
    columns,
  };
}

export function cleanDatasetRows(
  headers: string[],
  rows: Record<string, string>[],
  options: {
    dedupeKeys: string[];
    filterColumn?: string;
    filterContains?: string;
    sortColumn?: string;
    sortDir?: "asc" | "desc";
  },
): { rows: Record<string, string>[]; removedDuplicates: number } {
  let working = [...rows];

  if (options.filterColumn && options.filterContains?.trim()) {
    const q = options.filterContains.trim().toLowerCase();
    const col = options.filterColumn;
    working = working.filter((r) => (r[col] ?? "").toLowerCase().includes(q));
  }

  let removedDuplicates = 0;
  if (options.dedupeKeys.length > 0) {
    const seen = new Set<string>();
    const deduped: Record<string, string>[] = [];
    for (const r of working) {
      const key = options.dedupeKeys.map((k) => r[k] ?? "").join("\u0000");
      if (seen.has(key)) {
        removedDuplicates += 1;
      } else {
        seen.add(key);
        deduped.push(r);
      }
    }
    working = deduped;
  }

  if (options.sortColumn && headers.includes(options.sortColumn)) {
    const col = options.sortColumn;
    const dir = options.sortDir === "desc" ? -1 : 1;
    working.sort((a, b) => {
      const va = a[col] ?? "";
      const vb = b[col] ?? "";
      const na = Number(va);
      const nb = Number(vb);
      if (va !== "" && vb !== "" && !Number.isNaN(na) && !Number.isNaN(nb)) {
        return (na - nb) * dir;
      }
      return va.localeCompare(vb) * dir;
    });
  }

  return { rows: working, removedDuplicates };
}

export interface CsvDiffSummary {
  added: Record<string, string>[];
  removed: Record<string, string>[];
  modified: Array<{ key: string; before: Record<string, string>; after: Record<string, string>; changedFields: string[] }>;
  unchangedCount: number;
}

export function compareCsvTables(
  left: ParsedTable,
  right: ParsedTable,
  keyColumn?: string,
): CsvDiffSummary {
  const allHeaders = Array.from(new Set([...left.headers, ...right.headers]));
  const getKey = (row: Record<string, string>, idx: number) =>
    keyColumn && keyColumn in row ? `${row[keyColumn] ?? ""}` : `row#${idx + 1}`;

  const leftMap = new Map<string, Record<string, string>>();
  left.rows.forEach((r, idx) => {
    const baseKey = getKey(r, idx);
    let uniqueKey = baseKey;
    let dup = 1;
    while (leftMap.has(uniqueKey)) {
      uniqueKey = `${baseKey} (${++dup})`;
    }
    leftMap.set(uniqueKey, r);
  });

  const rightMap = new Map<string, Record<string, string>>();
  right.rows.forEach((r, idx) => {
    const baseKey = getKey(r, idx);
    let uniqueKey = baseKey;
    let dup = 1;
    while (rightMap.has(uniqueKey)) {
      uniqueKey = `${baseKey} (${++dup})`;
    }
    rightMap.set(uniqueKey, r);
  });

  const added: Record<string, string>[] = [];
  const removed: Record<string, string>[] = [];
  const modified: CsvDiffSummary["modified"] = [];
  let unchangedCount = 0;

  for (const [k, lRow] of leftMap.entries()) {
    const rRow = rightMap.get(k);
    if (!rRow) {
      removed.push(lRow);
    } else {
      const changedFields = allHeaders.filter((h) => (lRow[h] ?? "") !== (rRow[h] ?? ""));
      if (changedFields.length === 0) unchangedCount += 1;
      else modified.push({ key: k, before: lRow, after: rRow, changedFields });
    }
  }

  for (const [k, rRow] of rightMap.entries()) {
    if (!leftMap.has(k)) added.push(rRow);
  }

  return { added, removed, modified, unchangedCount };
}

export interface WorkbookSheetData {
  name: string;
  headers: string[];
  rows: Record<string, string>[];
}

export async function readExcelWorkbook(buffer: ArrayBuffer): Promise<WorkbookSheetData[]> {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheets: WorkbookSheetData[] = [];

  workbook.eachSheet((sheet) => {
    const matrix: string[][] = [];
    sheet.eachRow((row) => {
      const vals = Array.isArray(row.values) ? row.values.slice(1) : [];
      matrix.push(
        vals.map((cell) => {
          if (cell === null || cell === undefined) return "";
          if (typeof cell === "object" && "result" in cell) {
            return String((cell as { result: unknown }).result ?? "");
          }
          if (typeof cell === "object" && "text" in cell) {
            return String((cell as { text: unknown }).text ?? "");
          }
          if (cell instanceof Date) return cell.toISOString();
          return String(cell);
        }),
      );
    });

    if (matrix.length === 0) {
      sheets.push({ name: sheet.name, headers: [], rows: [] });
      return;
    }

    const rawHeaders = matrix[0] ?? [];
    const colCount = Math.max(rawHeaders.length, ...matrix.map((r) => r.length));
    const headers = Array.from({ length: colCount }, (_, i) => {
      const h = (rawHeaders[i] ?? "").trim();
      return h || `Column ${i + 1}`;
    });

    const rows = matrix.slice(1).map((r) => {
      const rec: Record<string, string> = {};
      headers.forEach((h, i) => {
        rec[h] = r[i] ?? "";
      });
      return rec;
    });

    sheets.push({ name: sheet.name, headers, rows });
  });

  return sheets;
}

export async function buildExcelBuffer(
  sheetName: string,
  headers: string[],
  rows: Record<string, unknown>[],
): Promise<Uint8Array> {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31) || "Sheet1");
  sheet.addRow(headers);
  for (const r of rows) {
    sheet.addRow(headers.map((h) => r[h] ?? ""));
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}

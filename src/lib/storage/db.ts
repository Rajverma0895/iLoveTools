import Dexie, { type Table } from "dexie";
import { siteConfig } from "@/config/site";

export interface FavoriteRecord {
  toolId: string;
  addedAt: number;
}

export interface HistoryRecord {
  id?: number;
  toolId: string;
  usedAt: number;
  fileCount?: number;
  summary?: string;
}

export interface RecentSearchRecord {
  id?: number;
  query: string;
  searchedAt: number;
}

export interface StoredWorkflowStep {
  id: string;
  operationId: string;
  config: Record<string, string | number | boolean>;
}

export interface WorkflowRecord {
  id: string;
  name: string;
  description: string;
  steps: StoredWorkflowStep[];
  createdAt: number;
  updatedAt: number;
}

export interface UserPreferences {
  defaultImageQuality: number;
  defaultExportFormat: "png" | "jpg" | "webp";
  defaultPdfPageSize: "a4" | "letter";
  sidebarCollapsed: boolean;
  trackHistory: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultImageQuality: siteConfig.defaults.imageQuality,
  defaultExportFormat: siteConfig.defaults.exportFormat,
  defaultPdfPageSize: siteConfig.defaults.pdfPageSize,
  sidebarCollapsed: false,
  trackHistory: true,
};

const PREFS_STORAGE_KEY = "nexus-preferences-v1";

class NexusDatabase extends Dexie {
  favorites!: Table<FavoriteRecord, string>;
  history!: Table<HistoryRecord, number>;
  recentSearches!: Table<RecentSearchRecord, number>;
  workflows!: Table<WorkflowRecord, string>;

  constructor() {
    super("nexus_workspace_db");
    this.version(1).stores({
      favorites: "toolId, addedAt",
      history: "++id, toolId, usedAt",
      recentSearches: "++id, query, searchedAt",
      workflows: "id, updatedAt",
    });
  }
}

let dbInstance: NexusDatabase | null = null;

export function getDb(): NexusDatabase | null {
  if (typeof indexedDB === "undefined") return null;
  if (!dbInstance) {
    dbInstance = new NexusDatabase();
  }
  return dbInstance;
}

export function loadPreferences(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      defaultImageQuality:
        typeof parsed.defaultImageQuality === "number"
          ? Math.min(100, Math.max(10, parsed.defaultImageQuality))
          : DEFAULT_PREFERENCES.defaultImageQuality,
      defaultExportFormat:
        parsed.defaultExportFormat === "png" ||
        parsed.defaultExportFormat === "jpg" ||
        parsed.defaultExportFormat === "webp"
          ? parsed.defaultExportFormat
          : DEFAULT_PREFERENCES.defaultExportFormat,
      defaultPdfPageSize:
        parsed.defaultPdfPageSize === "a4" || parsed.defaultPdfPageSize === "letter"
          ? parsed.defaultPdfPageSize
          : DEFAULT_PREFERENCES.defaultPdfPageSize,
      sidebarCollapsed:
        typeof parsed.sidebarCollapsed === "boolean"
          ? parsed.sidebarCollapsed
          : DEFAULT_PREFERENCES.sidebarCollapsed,
      trackHistory:
        typeof parsed.trackHistory === "boolean"
          ? parsed.trackHistory
          : DEFAULT_PREFERENCES.trackHistory,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or blocked storage errors.
  }
}

export async function getAllFavorites(): Promise<string[]> {
  const db = getDb();
  if (!db) return [];
  const rows = await db.favorites.orderBy("addedAt").reverse().toArray();
  return rows.map((r) => r.toolId);
}

export async function setFavoriteTool(toolId: string, active: boolean): Promise<void> {
  const db = getDb();
  if (!db) return;
  if (active) {
    await db.favorites.put({ toolId, addedAt: Date.now() });
  } else {
    await db.favorites.delete(toolId);
  }
}

export async function getRecentHistory(limit = siteConfig.limits.maxHistoryItems): Promise<HistoryRecord[]> {
  const db = getDb();
  if (!db) return [];
  return db.history.orderBy("usedAt").reverse().limit(limit).toArray();
}

export async function addHistoryEntry(entry: Omit<HistoryRecord, "id">): Promise<void> {
  const db = getDb();
  if (!db) return;
  // Deduplicate immediate consecutive identical tool entries within 2 minutes
  const latest = await db.history.orderBy("usedAt").reverse().first();
  if (latest && latest.toolId === entry.toolId && entry.usedAt - latest.usedAt < 120_000) {
    if (latest.id !== undefined) {
      await db.history.update(latest.id, {
        usedAt: entry.usedAt,
        summary: entry.summary ?? latest.summary,
        fileCount: entry.fileCount ?? latest.fileCount,
      });
    }
    return;
  }
  await db.history.add(entry);
  const count = await db.history.count();
  if (count > siteConfig.limits.maxHistoryItems) {
    const oldest = await db.history
      .orderBy("usedAt")
      .limit(count - siteConfig.limits.maxHistoryItems)
      .toArray();
    const ids = oldest.map((o) => o.id).filter((id): id is number => id !== undefined);
    if (ids.length > 0) {
      await db.history.bulkDelete(ids);
    }
  }
}

export async function clearHistoryStore(): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.history.clear();
}

export async function getRecentSearches(limit = 8): Promise<string[]> {
  const db = getDb();
  if (!db) return [];
  const items = await db.recentSearches.orderBy("searchedAt").reverse().limit(limit).toArray();
  return items.map((i) => i.query);
}

export async function addRecentSearch(query: string): Promise<void> {
  const trimmed = query.trim();
  if (!trimmed) return;
  const db = getDb();
  if (!db) return;
  await db.recentSearches.where("query").equals(trimmed).delete();
  await db.recentSearches.add({ query: trimmed, searchedAt: Date.now() });
}

export async function clearRecentSearchesStore(): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.recentSearches.clear();
}

export async function getAllWorkflows(): Promise<WorkflowRecord[]> {
  const db = getDb();
  if (!db) return [];
  return db.workflows.orderBy("updatedAt").reverse().toArray();
}

export async function saveWorkflowRecord(record: WorkflowRecord): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.workflows.put(record);
}

export async function deleteWorkflowRecord(id: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.workflows.delete(id);
}

export async function clearAllWorkspaceData(): Promise<void> {
  const db = getDb();
  if (db) {
    await Promise.all([
      db.favorites.clear(),
      db.history.clear(),
      db.recentSearches.clear(),
      db.workflows.clear(),
    ]);
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(PREFS_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  }
}

export async function estimateWorkspaceUsageBytes(): Promise<number> {
  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === "number") {
        return est.usage;
      }
    } catch {
      // Fallback below
    }
  }
  const db = getDb();
  if (!db) return 0;
  const [favs, hist, searches, wfs] = await Promise.all([
    db.favorites.toArray(),
    db.history.toArray(),
    db.recentSearches.toArray(),
    db.workflows.toArray(),
  ]);
  const serialized = JSON.stringify({ favs, hist, searches, wfs });
  return new TextEncoder().encode(serialized).length;
}

import * as SQLite from "expo-sqlite";

export interface CachedRecord<T> {
  data: T;
  fetchedAtIso: string;
  sourceTimestampIso: string;
  expiresAtIso: string;
  isStale: boolean;
  isOfflineCache: true;
  persistedToSqlite: boolean;
  error?: string;
}

export interface CacheMutationResult<T> extends CachedRecord<T> {
  clearedSqlite?: boolean;
}

export interface CacheClearResult {
  clearedSqlite: boolean;
  error?: string;
}

export interface LocalSavedJourney {
  id: string;
  source: string;
  destination: string;
  travel_date: string;
  departure_time: string;
  vehicle_category: string;
  language: "en" | "hi";
  summary: string;
  source_timestamp_iso: string;
  saved_at_iso: string;
  storage_mode: "LOCAL_DEVICE_ONLY";
  brief: Record<string, unknown>;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
const memoryFallback = new Map<string, { data: unknown; fetchedAtIso: string; sourceTimestampIso: string; expiresAtIso: string }>();
const localJourneysFallback: LocalSavedJourney[] = [];

async function getDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync("fogshield_v5.db").then(async (db) => {
      await db.execAsync(
        `CREATE TABLE IF NOT EXISTS cache_entries (
          cache_key TEXT PRIMARY KEY NOT NULL,
          payload_json TEXT NOT NULL,
          fetched_at_iso TEXT NOT NULL,
          source_timestamp_iso TEXT NOT NULL,
          expires_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS local_saved_journeys (
          id TEXT PRIMARY KEY NOT NULL,
          source TEXT NOT NULL,
          destination TEXT NOT NULL,
          travel_date TEXT NOT NULL,
          departure_time TEXT NOT NULL,
          vehicle_category TEXT NOT NULL,
          language TEXT NOT NULL,
          summary TEXT NOT NULL,
          source_timestamp_iso TEXT NOT NULL,
          saved_at_iso TEXT NOT NULL,
          brief_json TEXT NOT NULL
        );`
      );
      return db;
    });
  }
  return dbPromise;
}

function buildRecord<T>(
  data: T,
  fetchedAtIso: string,
  expiresAtIso: string,
  persistedToSqlite: boolean,
  sourceTimestampIso?: string,
  error?: string
): CachedRecord<T> {
  const isStale = Date.now() > Date.parse(expiresAtIso);
  return {
    data,
    fetchedAtIso,
    sourceTimestampIso: sourceTimestampIso || fetchedAtIso,
    expiresAtIso,
    isStale,
    isOfflineCache: true,
    persistedToSqlite,
    ...(error ? { error } : {}),
  };
}

export async function saveOfflineCacheAsync<T>(
  key: string,
  data: T,
  ttlMinutes = 60,
  sourceTimestampIso?: string
): Promise<CacheMutationResult<T>> {
  const now = Date.now();
  const fetchedAtIso = new Date(now).toISOString();
  const srcIso = sourceTimestampIso || fetchedAtIso;
  const expiresAtIso = new Date(now + ttlMinutes * 60_000).toISOString();
  memoryFallback.set(key, { data, fetchedAtIso, sourceTimestampIso: srcIso, expiresAtIso });
  try {
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO cache_entries (cache_key, payload_json, fetched_at_iso, source_timestamp_iso, expires_at_iso) VALUES (?, ?, ?, ?, ?);",
      key,
      JSON.stringify(data),
      fetchedAtIso,
      srcIso,
      expiresAtIso
    );
    return buildRecord(data, fetchedAtIso, expiresAtIso, true, srcIso);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "SQLite write unavailable; stored in memory fallback";
    return buildRecord(data, fetchedAtIso, expiresAtIso, false, srcIso, message);
  }
}

export async function readOfflineCacheAsync<T>(key: string): Promise<CachedRecord<T> | null> {
  try {
    const db = await getDb();
    const row = await db.getFirstAsync<{
      payload_json: string;
      fetched_at_iso: string;
      source_timestamp_iso?: string;
      expires_at_iso: string;
    }>(
      "SELECT payload_json, fetched_at_iso, source_timestamp_iso, expires_at_iso FROM cache_entries WHERE cache_key = ?;",
      key
    );
    if (row) {
      return buildRecord(
        JSON.parse(row.payload_json) as T,
        row.fetched_at_iso,
        row.expires_at_iso,
        true,
        row.source_timestamp_iso || row.fetched_at_iso
      );
    }
  } catch {
    // Fallback to in-memory cache
  }
  const mem = memoryFallback.get(key);
  return mem ? buildRecord(mem.data as T, mem.fetchedAtIso, mem.expiresAtIso, false, mem.sourceTimestampIso) : null;
}

export async function deleteOfflineCacheAsync(key: string): Promise<CacheClearResult> {
  memoryFallback.delete(key);
  try {
    const db = await getDb();
    await db.runAsync("DELETE FROM cache_entries WHERE cache_key = ?;", key);
    return { clearedSqlite: true };
  } catch (err: unknown) {
    return {
      clearedSqlite: false,
      error: err instanceof Error ? err.message : "SQLite delete unavailable",
    };
  }
}

export async function clearAllOfflineCacheAsync(): Promise<CacheClearResult> {
  memoryFallback.clear();
  localJourneysFallback.length = 0;
  try {
    const db = await getDb();
    await db.runAsync("DELETE FROM cache_entries;");
    await db.runAsync("DELETE FROM local_saved_journeys;");
    return { clearedSqlite: true };
  } catch (err: unknown) {
    return {
      clearedSqlite: false,
      error: err instanceof Error ? err.message : "SQLite clear unavailable",
    };
  }
}

export async function saveLocalJourneyAsync(
  journey: Omit<LocalSavedJourney, "id" | "saved_at_iso" | "storage_mode">
): Promise<{ journey: LocalSavedJourney; persistedToSqlite: boolean; error?: string }> {
  const savedAtIso = new Date().toISOString();
  const id = `journey_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const record: LocalSavedJourney = {
    ...journey,
    id,
    saved_at_iso: savedAtIso,
    storage_mode: "LOCAL_DEVICE_ONLY",
  };
  localJourneysFallback.unshift(record);
  try {
    const db = await getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO local_saved_journeys
      (id, source, destination, travel_date, departure_time, vehicle_category, language, summary, source_timestamp_iso, saved_at_iso, brief_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      record.id,
      record.source,
      record.destination,
      record.travel_date,
      record.departure_time,
      record.vehicle_category,
      record.language,
      record.summary,
      record.source_timestamp_iso,
      record.saved_at_iso,
      JSON.stringify(record.brief)
    );
    return { journey: record, persistedToSqlite: true };
  } catch (err: unknown) {
    return {
      journey: record,
      persistedToSqlite: false,
      error: err instanceof Error ? err.message : "SQLite unavailable; kept in device memory fallback",
    };
  }
}

export async function listLocalJourneysAsync(): Promise<{ items: LocalSavedJourney[]; persistedToSqlite: boolean; error?: string }> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<{
      id: string;
      source: string;
      destination: string;
      travel_date: string;
      departure_time: string;
      vehicle_category: string;
      language: "en" | "hi";
      summary: string;
      source_timestamp_iso: string;
      saved_at_iso: string;
      brief_json: string;
    }>("SELECT * FROM local_saved_journeys ORDER BY saved_at_iso DESC;");
    const items: LocalSavedJourney[] = rows.map((r) => ({
      id: r.id,
      source: r.source,
      destination: r.destination,
      travel_date: r.travel_date,
      departure_time: r.departure_time,
      vehicle_category: r.vehicle_category,
      language: r.language,
      summary: r.summary,
      source_timestamp_iso: r.source_timestamp_iso,
      saved_at_iso: r.saved_at_iso,
      storage_mode: "LOCAL_DEVICE_ONLY",
      brief: JSON.parse(r.brief_json || "{}") as Record<string, unknown>,
    }));
    return { items, persistedToSqlite: true };
  } catch (err: unknown) {
    return {
      items: [...localJourneysFallback],
      persistedToSqlite: false,
      error: err instanceof Error ? err.message : "SQLite read unavailable; using memory fallback",
    };
  }
}

export async function deleteLocalJourneyAsync(id: string): Promise<CacheClearResult> {
  const idx = localJourneysFallback.findIndex((j) => j.id === id);
  if (idx >= 0) localJourneysFallback.splice(idx, 1);
  try {
    const db = await getDb();
    await db.runAsync("DELETE FROM local_saved_journeys WHERE id = ?;", id);
    return { clearedSqlite: true };
  } catch (err: unknown) {
    return {
      clearedSqlite: false,
      error: err instanceof Error ? err.message : "SQLite delete unavailable",
    };
  }
}

export function saveOfflineCache<T>(key: string, data: T, ttlMinutes = 60): CachedRecord<T> {
  const now = Date.now();
  const fetchedAtIso = new Date(now).toISOString();
  const expiresAtIso = new Date(now + ttlMinutes * 60_000).toISOString();
  memoryFallback.set(key, { data, fetchedAtIso, sourceTimestampIso: fetchedAtIso, expiresAtIso });
  void saveOfflineCacheAsync(key, data, ttlMinutes, fetchedAtIso);
  return buildRecord(data, fetchedAtIso, expiresAtIso, false, fetchedAtIso, "Async SQLite persistence pending");
}

export function readOfflineCache<T>(key: string): CachedRecord<T> | null {
  const mem = memoryFallback.get(key);
  return mem ? buildRecord(mem.data as T, mem.fetchedAtIso, mem.expiresAtIso, false, mem.sourceTimestampIso) : null;
}

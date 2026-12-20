import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  classifyBackendEndpoint,
  getApiBaseUrl,
  markSettingsHydrated,
  setApiBaseUrl,
  setOfflineOnlyMode,
} from "../services/api";
import { clearAllOfflineCacheAsync, readOfflineCacheAsync, saveOfflineCacheAsync } from "../services/offlineCache";

export interface AppSettingsState {
  language: "en" | "hi";
  theme: "dark" | "light";
  largeText: boolean;
  notificationsEnabled: boolean;
  offlineOnlyMode: boolean;
  locationPermissionOptIn: boolean;
  speechPermissionOptIn: boolean;
  backendUrl: string;
  onboardingCompleted: boolean;
}

const DEFAULT_SETTINGS: AppSettingsState = {
  language: "en",
  theme: "dark",
  largeText: false,
  notificationsEnabled: false,
  offlineOnlyMode: false,
  locationPermissionOptIn: false,
  speechPermissionOptIn: true,
  backendUrl: getApiBaseUrl(),
  onboardingCompleted: false,
};

export interface AppThemeColors {
  bg: string;
  surface: string;
  surfaceAlt: string;
  accent: string;
  onAccent: string;
  text: string;
  textMuted: string;
  border: string;
  warning: string;
  danger: string;
  success: string;
}

export const DARK_THEME: AppThemeColors = {
  bg: "#0A192F",
  surface: "#1E293B",
  surfaceAlt: "#0F172A",
  accent: "#06B6D4",
  onAccent: "#082033",
  text: "#F8FAFC",
  textMuted: "#94A3B8",
  border: "#334155",
  warning: "#F59E0B",
  danger: "#EF4444",
  success: "#34D399",
};

export const LIGHT_THEME: AppThemeColors = {
  bg: "#F0F9FF",
  surface: "#FFFFFF",
  surfaceAlt: "#E0F2FE",
  accent: "#0369A1",
  onAccent: "#FFFFFF",
  text: "#0F172A",
  textMuted: "#475569",
  border: "#BAE6FD",
  warning: "#B45309",
  danger: "#DC2626",
  success: "#059669",
};

interface AppSettingsContextValue {
  settings: AppSettingsState;
  colors: AppThemeColors;
  fontScale: number;
  hydrated: boolean;
  persistenceStatus: string;
  endpointKind: ReturnType<typeof classifyBackendEndpoint>;
  updateSettings: (patch: Partial<AppSettingsState>) => Promise<void>;
  updateBackendUrl: (url: string) => Promise<{ ok: boolean; error?: string }>;
  clearLocalCacheAndData: () => Promise<{ ok: boolean; error?: string }>;
}

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

export function AppSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettingsState>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [persistenceStatus, setPersistenceStatus] = useState("Pending SQLite hydration");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const cached = await readOfflineCacheAsync<AppSettingsState>("app_settings_v5");
        if (cached?.data) {
          const merged: AppSettingsState = { ...DEFAULT_SETTINGS, ...cached.data };
          try {
            setApiBaseUrl(merged.backendUrl);
          } catch {
            merged.backendUrl = getApiBaseUrl();
          }
          setOfflineOnlyMode(merged.offlineOnlyMode);
          if (active) {
            setSettings(merged);
            setPersistenceStatus(cached.persistedToSqlite ? "Hydrated from SQLite" : "Hydrated from memory");
          }
        } else {
          setOfflineOnlyMode(DEFAULT_SETTINGS.offlineOnlyMode);
          if (active) {
            setPersistenceStatus("Ready (default local preferences)");
          }
        }
      } catch {
        // Fail-closed: if settings restoration fails, block network access until user enables online mode.
        const failClosed: AppSettingsState = { ...DEFAULT_SETTINGS, offlineOnlyMode: true };
        setOfflineOnlyMode(true);
        if (active) {
          setSettings(failClosed);
          setPersistenceStatus("Settings restore failed — Offline-Only Mode enabled for safety");
        }
      } finally {
        markSettingsHydrated(true);
        if (active) {
          setHydrated(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const updateSettings = async (patch: Partial<AppSettingsState>) => {
    const next = { ...settings, ...patch };
    if (typeof patch.offlineOnlyMode === "boolean") {
      setOfflineOnlyMode(patch.offlineOnlyMode);
    }
    setSettings(next);
    const res = await saveOfflineCacheAsync("app_settings_v5", next, 525600);
    setPersistenceStatus(res.persistedToSqlite ? "Saved to SQLite" : res.error || "Memory fallback");
  };

  const updateBackendUrl = async (url: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const normalized = setApiBaseUrl(url);
      await updateSettings({ backendUrl: normalized });
      return { ok: true };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : "Invalid backend URL" };
    }
  };

  const clearLocalCacheAndData = async (): Promise<{ ok: boolean; error?: string }> => {
    const res = await clearAllOfflineCacheAsync();
    if (res.clearedSqlite) {
      setPersistenceStatus("Cleared local SQLite cache & journeys");
      return { ok: true };
    }
    setPersistenceStatus(res.error || "Clear failed");
    return { ok: false, error: res.error || "Failed to clear SQLite cache" };
  };

  const value = useMemo<AppSettingsContextValue>(() => {
    const colors = settings.theme === "light" ? LIGHT_THEME : DARK_THEME;
    const fontScale = settings.largeText ? 1.2 : 1.0;
    return {
      settings,
      colors,
      fontScale,
      hydrated,
      persistenceStatus,
      endpointKind: classifyBackendEndpoint(settings.backendUrl),
      updateSettings,
      updateBackendUrl,
      clearLocalCacheAndData,
    };
  }, [settings, hydrated, persistenceStatus]);

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings() {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) throw new Error("useAppSettings must be used within AppSettingsProvider");
  return ctx;
}

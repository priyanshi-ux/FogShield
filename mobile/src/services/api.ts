import Constants from "expo-constants";
import { Platform } from "react-native";

const envUrl =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined)?.apiBaseUrl;
const DEFAULT_REQUEST_TIMEOUT_MS = 70_000;
const REQUEST_RETRY_DELAY_MS = 1_500;
const MAX_REQUEST_ATTEMPTS = 2;

let runtimeApiBaseUrl =
  envUrl || (Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://localhost:8000");

// Fail-closed defaults: block network access until settings hydration explicitly succeeds.
let runtimeOfflineOnlyMode = true;
let runtimeSettingsHydrated = false;
const activeControllers = new Set<AbortController>();

export const BACKEND_PRESETS = {
  androidEmulator: "http://10.0.2.2:8000",
  localhost: "http://localhost:8000",
  lanExample: "http://192.168.1.50:8000",
  httpsExample: "https://api.fogshield.example.org",
} as const;

export type ApiErrorCode =
  | "OFFLINE_ONLY_BLOCKED"
  | "SETTINGS_NOT_HYDRATED"
  | "REQUEST_CANCELLED_OFFLINE"
  | "REQUEST_CANCELLED"
  | "REQUEST_TIMEOUT"
  | "NETWORK_ERROR"
  | "HTTP_ERROR";

export class OfflineOnlyError extends Error {
  public readonly code: ApiErrorCode = "OFFLINE_ONLY_BLOCKED";
  public readonly endpoint: string;

  constructor(endpoint: string, message?: string) {
    super(
      message ||
        `Network request blocked because Offline-Only Mode is enabled (${endpoint}). Disable Offline-Only Mode in Settings & Privacy to fetch live data.`
    );
    this.name = "OfflineOnlyError";
    this.endpoint = endpoint;
    Object.setPrototypeOf(this, OfflineOnlyError.prototype);
  }
}

export async function fetchReplay() {
  const path = "/api/replay";
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Replay fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export class SettingsNotHydratedError extends Error {
  public readonly code: ApiErrorCode = "SETTINGS_NOT_HYDRATED";
  public readonly endpoint: string;

  constructor(endpoint: string, message?: string) {
    super(
      message ||
        `Network request blocked because app settings have not finished hydrating (${endpoint}).`
    );
    this.name = "SettingsNotHydratedError";
    this.endpoint = endpoint;
    Object.setPrototypeOf(this, SettingsNotHydratedError.prototype);
  }
}

export class ApiRequestError extends Error {
  public readonly code: ApiErrorCode;
  public readonly status?: number;
  public readonly endpoint: string;

  constructor(message: string, code: ApiErrorCode, endpoint: string, status?: number) {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
    this.endpoint = endpoint;
    this.status = status;
    Object.setPrototypeOf(this, ApiRequestError.prototype);
  }
}

export function isOfflineOnlyError(err: unknown): err is OfflineOnlyError {
  return (
    err instanceof OfflineOnlyError ||
    (typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: unknown }).code === "OFFLINE_ONLY_BLOCKED")
  );
}

export function isSettingsNotHydratedError(err: unknown): err is SettingsNotHydratedError {
  return (
    err instanceof SettingsNotHydratedError ||
    (typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: unknown }).code === "SETTINGS_NOT_HYDRATED")
  );
}

export function getApiErrorMessage(err: unknown, language: "en" | "hi" = "en"): string {
  const isHi = language === "hi";
  if (isOfflineOnlyError(err)) {
    return isHi
      ? "ऑफ़लाइन-ओनली मोड चालू है। लाइव डेटा के लिए सेटिंग्स में इसे बंद करें।"
      : "Offline-Only Mode is on. Turn it off in Settings to request live data.";
  }
  if (isSettingsNotHydratedError(err)) {
    return isHi ? "सेटिंग्स अभी लोड हो रही हैं। कृपया थोड़ी देर बाद प्रयास करें।" : "Settings are still loading. Please try again shortly.";
  }
  if (err instanceof ApiRequestError) {
    if (err.code === "REQUEST_TIMEOUT") {
      return isHi ? "अनुरोध में बहुत समय लगा। अपना कनेक्शन जांचें और फिर प्रयास करें।" : "The request timed out. Check your connection and try again.";
    }
    if (err.code === "NETWORK_ERROR") {
      return isHi ? "नेटवर्क से कनेक्ट नहीं हो सका। कनेक्शन जांचें और फिर प्रयास करें।" : "Could not connect. Check your network and try again.";
    }
    if (err.code === "HTTP_ERROR") {
      return isHi ? "सेवा अभी अनुरोध पूरा नहीं कर सकी। कृपया बाद में प्रयास करें।" : "The service could not complete this request. Please try again later.";
    }
    if (err.code === "REQUEST_CANCELLED" || err.code === "REQUEST_CANCELLED_OFFLINE") {
      return isHi ? "अनुरोध रद्द कर दिया गया।" : "The request was cancelled.";
    }
  }
  return isHi ? "डेटा लोड नहीं हो सका। कृपया फिर प्रयास करें।" : "Could not load the data. Please try again.";
}

export function getApiBaseUrl(): string {
  return runtimeApiBaseUrl;
}

export function setApiBaseUrl(url: string): string {
  const cleaned = url.trim().replace(/\/+$/, "");
  if (!cleaned) {
    throw new Error("Backend URL cannot be empty.");
  }
  if (!/^https?:\/\//i.test(cleaned)) {
    throw new Error("Backend URL must start with http:// or https://.");
  }
  runtimeApiBaseUrl = cleaned;
  return runtimeApiBaseUrl;
}

export function isOfflineOnlyMode(): boolean {
  return runtimeOfflineOnlyMode;
}

export function abortActiveRequests(): void {
  for (const controller of activeControllers) {
    controller.abort();
  }
  activeControllers.clear();
}

export function setOfflineOnlyMode(enabled: boolean): void {
  const next = Boolean(enabled);
  runtimeOfflineOnlyMode = next;
  if (next) {
    abortActiveRequests();
  }
}

export function isSettingsHydrated(): boolean {
  return runtimeSettingsHydrated;
}

export function markSettingsHydrated(hydrated = true): void {
  runtimeSettingsHydrated = Boolean(hydrated);
}

export function getActiveRequestCountForTests(): number {
  return activeControllers.size;
}

/**
 * Resets runtime API guard state for deterministic unit/behavioral tests.
 */
export function resetApiGuardStateForTests(): void {
  abortActiveRequests();
  runtimeOfflineOnlyMode = true;
  runtimeSettingsHydrated = false;
  runtimeApiBaseUrl =
    envUrl || (Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://localhost:8000");
}

export function classifyBackendEndpoint(
  url: string
): "EMULATOR_LOOPBACK" | "LOCALHOST" | "HTTPS_HOSTED" | "LAN_OR_HTTP" {
  const lower = url.trim().toLowerCase();
  if (lower.includes("10.0.2.2")) return "EMULATOR_LOOPBACK";
  if (lower.startsWith("https://")) return "HTTPS_HOSTED";
  if (lower.includes("localhost") || lower.includes("127.0.0.1")) return "LOCALHOST";
  return "LAN_OR_HTTP";
}

function assertRequestAllowed(endpoint: string): void {
  if (!runtimeSettingsHydrated) {
    throw new SettingsNotHydratedError(endpoint);
  }
  if (runtimeOfflineOnlyMode) {
    throw new OfflineOnlyError(endpoint);
  }
}

async function fetchWithTimeout(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
  externalSignal?: AbortSignal
): Promise<Response> {
  // Resolve backend URL strictly at request time (after settings hydration).
  const url = `${runtimeApiBaseUrl}${path}`;
  assertRequestAllowed(url);

  for (let attempt = 1; attempt <= MAX_REQUEST_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    activeControllers.add(controller);
    let timedOut = false;
    let externallyCancelled = false;
    const abortFromCaller = () => {
      externallyCancelled = true;
      controller.abort();
    };
    if (externalSignal?.aborted) {
      activeControllers.delete(controller);
      throw new ApiRequestError(`Request cancelled (${url})`, "REQUEST_CANCELLED", url);
    }
    externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
    const id = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      if (
        attempt === MAX_REQUEST_ATTEMPTS ||
        ![502, 503, 504].includes(response.status)
      ) {
        return response;
      }
    } catch (err: unknown) {
      if (isOfflineOnlyError(err) || isSettingsNotHydratedError(err)) {
        throw err;
      }

      let requestError: ApiRequestError;
      if (err instanceof Error && err.name === "AbortError") {
        if (runtimeOfflineOnlyMode && !timedOut) {
          throw new OfflineOnlyError(
            url,
            `In-flight request cancelled because Offline-Only Mode was enabled (${url}).`
          );
        }
        if (timedOut) {
          requestError = new ApiRequestError(
            `Request timed out after ${timeoutMs}ms (${url})`,
            "REQUEST_TIMEOUT",
            url
          );
        } else {
          requestError = new ApiRequestError(
            `Request cancelled (${url})`,
            externallyCancelled ? "REQUEST_CANCELLED" : "REQUEST_CANCELLED_OFFLINE",
            url
          );
        }
      } else {
        requestError = new ApiRequestError(
          err instanceof Error ? err.message : "Network request failed",
          "NETWORK_ERROR",
          url
        );
      }

      if (
        attempt === MAX_REQUEST_ATTEMPTS ||
        !["REQUEST_TIMEOUT", "NETWORK_ERROR"].includes(requestError.code) ||
        externalSignal?.aborted ||
        runtimeOfflineOnlyMode
      ) {
        throw requestError;
      }
    } finally {
      clearTimeout(id);
      externalSignal?.removeEventListener("abort", abortFromCaller);
      activeControllers.delete(controller);
    }

    await new Promise((resolve) => setTimeout(resolve, REQUEST_RETRY_DELAY_MS));
    if (externalSignal?.aborted) {
      throw new ApiRequestError(`Request cancelled (${url})`, "REQUEST_CANCELLED", url);
    }
    assertRequestAllowed(url);
  }

  throw new ApiRequestError("Request failed", "NETWORK_ERROR", url);
}

export async function fetchHealth() {
  const path = "/api/health";
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Health check failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export async function fetchHighways() {
  const path = "/api/highways";
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Highways fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export async function fetchLiveWeather(lat = 26.4499, lon = 80.3319, corridor = "Kanpur-Lucknow (NH-27)") {
  const path = `/api/weather/live?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&corridor=${encodeURIComponent(corridor)}`;
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Weather fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  const data = await res.json();
  if (data?.live_telemetry_connected) return data;
  // The server can be rate limited by Open-Meteo, so the phone asks Open-Meteo itself.
  return { ...data, ...(await fetchOpenMeteoDirect(lat, lon)) };
}

export async function fetchOpenMeteoDirect(lat: number, lon: number) {
  const fields = "temperature_2m,relative_humidity_2m,visibility,wind_speed_10m";
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=${fields}&timezone=Asia%2FKolkata`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new ApiRequestError(`Weather provider failed (${res.status})`, "HTTP_ERROR", url, res.status);
    const c = (await res.json()).current ?? {};
    return {
      live_telemetry_connected: true,
      observation_time: c.time ?? null,
      fetched_at_iso: new Date().toISOString(),
      visibility_m: c.visibility ?? null,
      temperature_c: c.temperature_2m ?? null,
      humidity_pct: c.relative_humidity_2m ?? null,
      wind_speed_kmh: c.wind_speed_10m ?? null,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWarnings(signal?: AbortSignal) {
  const path = "/api/warnings";
  const res = await fetchWithTimeout(path, {}, DEFAULT_REQUEST_TIMEOUT_MS, signal);
  if (!res.ok) throw new ApiRequestError(`Warnings fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export async function fetchSources() {
  const path = "/api/sources";
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Sources fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export async function fetchCompetitors() {
  const path = "/api/competitors";
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Competitors fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export async function fetchAccidents() {
  const path = "/api/accidents";
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Accidents fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export async function fetchIncidents() {
  const path = "/api/incidents";
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Incidents fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export async function fetchEvaluation() {
  const path = "/api/research/evaluation";
  const res = await fetchWithTimeout(path);
  if (!res.ok) throw new ApiRequestError(`Evaluation fetch failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export async function fetchResearchAssessment(payload: {
  visibility_m: number;
  humidity_pct: number;
  wind_speed_kmh: number;
  warning_level: string;
}) {
  const path = "/api/research/assessment";
  const res = await fetchWithTimeout(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new ApiRequestError(`Assessment failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export interface AssistantConversationTurn {
  question: string;
  answer: string;
  domain?: string;
}

export async function explainTopic(
  topic: string,
  language: "en" | "hi",
  conversation: AssistantConversationTurn[] = []
) {
  const path = "/api/assistant/explain";
  const res = await fetchWithTimeout(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic, language, conversation }),
  });
  if (!res.ok) throw new ApiRequestError(`Assistant explanation failed (${res.status})`, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  return res.json();
}

export interface JourneyBriefPayload {
  source: string;
  destination: string;
  travel_date: string;
  departure_time: string;
  vehicle_category: string;
  language: "en" | "hi";
}

export async function createJourneyBrief(payload: JourneyBriefPayload) {
  const path = "/api/journey/brief";
  const res = await fetchWithTimeout(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = `Journey brief failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail?.error) detail = body.detail.error;
      else if (typeof body?.detail === "string") detail = body.detail;
    } catch {
      // ignore parse failure
    }
    throw new ApiRequestError(detail, "HTTP_ERROR", `${runtimeApiBaseUrl}${path}`, res.status);
  }
  return res.json();
}

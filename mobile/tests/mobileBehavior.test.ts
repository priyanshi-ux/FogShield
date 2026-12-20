import {
  ApiRequestError,
  OfflineOnlyError,
  SettingsNotHydratedError,
  classifyBackendEndpoint,
  createJourneyBrief,
  explainTopic,
  fetchAccidents,
  fetchCompetitors,
  fetchEvaluation,
  fetchHealth,
  fetchHighways,
  fetchIncidents,
  fetchLiveWeather,
  fetchResearchAssessment,
  fetchReplay,
  fetchSources,
  fetchWarnings,
  getApiErrorMessage,
  getActiveRequestCountForTests,
  getApiBaseUrl,
  isOfflineOnlyError,
  isOfflineOnlyMode,
  isSettingsHydrated,
  isSettingsNotHydratedError,
  markSettingsHydrated,
  resetApiGuardStateForTests,
  setApiBaseUrl,
  setOfflineOnlyMode,
} from "../src/services/api";

describe("FogShield mobile API offline guard, fail-closed hydration & cancellation", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetApiGuardStateForTests();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: "ok" }),
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("blocks requests immediately with SETTINGS_NOT_HYDRATED when hydration has not completed", async () => {
    expect(isSettingsHydrated()).toBe(false);

    await expect(fetchLiveWeather()).rejects.toThrow(SettingsNotHydratedError);
    try {
      await fetchHealth();
    } catch (err: unknown) {
      expect(isSettingsNotHydratedError(err)).toBe(true);
      if (err instanceof SettingsNotHydratedError) {
        expect(err.code).toBe("SETTINGS_NOT_HYDRATED");
      }
    }
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("defaults to fail-closed offline blocking when settings restoration fails", async () => {
    // Simulates AppSettingsProvider catch block: offlineOnlyMode stays true, hydrated flips true.
    setOfflineOnlyMode(true);
    markSettingsHydrated(true);

    expect(isOfflineOnlyMode()).toBe(true);
    await expect(fetchWarnings()).rejects.toThrow(OfflineOnlyError);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("blocks every API endpoint before calling fetch when offlineOnlyMode is enabled", async () => {
    setOfflineOnlyMode(true);
    markSettingsHydrated(true);

    const calls: Array<() => Promise<unknown>> = [
      () => fetchHealth(),
      () => fetchHighways(),
      () => fetchLiveWeather(),
      () => fetchWarnings(),
      () => fetchSources(),
      () => fetchCompetitors(),
      () => fetchAccidents(),
      () => fetchIncidents(),
      () => fetchEvaluation(),
      () =>
        fetchResearchAssessment({
          visibility_m: 150,
          humidity_pct: 92,
          wind_speed_kmh: 5,
          warning_level: "NONE",
        }),
      () => explainTopic("visibility", "en"),
      () =>
        createJourneyBrief({
          source: "Kanpur",
          destination: "Lucknow",
          travel_date: "2026-12-21",
          departure_time: "06:00",
          vehicle_category: "passenger_car",
          language: "hi",
        }),
    ];

    for (const run of calls) {
      await expect(run()).rejects.toThrow(OfflineOnlyError);
    }
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("cancels active in-flight API requests when offline-only mode is enabled", async () => {
    markSettingsHydrated(true);
    setOfflineOnlyMode(false);

    global.fetch = jest.fn((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => {
            const abortErr = new Error("Aborted");
            abortErr.name = "AbortError";
            reject(abortErr);
          });
        }
      });
    }) as unknown as typeof fetch;

    const inflight = fetchLiveWeather();
    expect(getActiveRequestCountForTests()).toBe(1);

    setOfflineOnlyMode(true);

    await expect(inflight).rejects.toThrow(OfflineOnlyError);
    expect(getActiveRequestCountForTests()).toBe(0);
  });

  it("cancels an alerts request when its screen is no longer active", async () => {
    markSettingsHydrated(true);
    setOfflineOnlyMode(false);

    global.fetch = jest.fn((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      });
    }) as unknown as typeof fetch;

    const controller = new AbortController();
    const request = fetchWarnings(controller.signal);
    controller.abort();

    await expect(request).rejects.toMatchObject({ code: "REQUEST_CANCELLED" });
    expect(getActiveRequestCountForTests()).toBe(0);
  });

  it("loads historical Replay cases from the existing /api/replay contract", async () => {
    markSettingsHydrated(true);
    setOfflineOnlyMode(false);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [{ id: "case-1", timeline: [] }] }),
    }) as unknown as typeof fetch;

    await expect(fetchReplay()).resolves.toEqual({ items: [{ id: "case-1", timeline: [] }] });
    expect(global.fetch).toHaveBeenCalledWith(
      `${getApiBaseUrl()}/api/replay`,
      expect.objectContaining({ signal: expect.anything() })
    );
  });

  it("resolves backend URL after settings hydration", async () => {
    setApiBaseUrl("https://api.fogshield.example.org/");
    markSettingsHydrated(true);
    setOfflineOnlyMode(false);

    await fetchHealth();
    expect(global.fetch).toHaveBeenCalledWith(
      "https://api.fogshield.example.org/api/health",
      expect.objectContaining({ signal: expect.anything() })
    );
  });

  it("retries one transient network failure for a sleeping hosted backend", async () => {
    markSettingsHydrated(true);
    setOfflineOnlyMode(false);
    global.fetch = jest
      .fn()
      .mockRejectedValueOnce(new TypeError("Network unavailable during cold start"))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: "ok" }),
      }) as unknown as typeof fetch;

    await expect(fetchHealth()).resolves.toEqual({ status: "ok" });
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it("retries a transient gateway response during backend wake-up", async () => {
    markSettingsHydrated(true);
    setOfflineOnlyMode(false);
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: "ok" }),
      }) as unknown as typeof fetch;

    await expect(fetchHealth()).resolves.toEqual({ status: "ok" });
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it("throws typed ApiRequestError on HTTP failure", async () => {
    markSettingsHydrated(true);
    setOfflineOnlyMode(false);

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ detail: "Service unavailable" }),
    }) as unknown as typeof fetch;

    await expect(fetchHighways()).rejects.toThrow(ApiRequestError);
  });

  it("exposes isOfflineOnlyError guard and classifies backend URLs", () => {
    const err = new OfflineOnlyError("http://10.0.2.2:8000/api/warnings");
    expect(isOfflineOnlyError(err)).toBe(true);
    expect(getApiBaseUrl()).toContain("http://");

    expect(classifyBackendEndpoint("https://api.fogshield.example.org")).toBe("HTTPS_HOSTED");
    expect(classifyBackendEndpoint("http://10.0.2.2:8000")).toBe("EMULATOR_LOOPBACK");
    expect(classifyBackendEndpoint("http://localhost:8000")).toBe("LOCALHOST");
    expect(classifyBackendEndpoint("http://192.168.1.50:8000")).toBe("LAN_OR_HTTP");
  });

  it("maps API failures to actionable messages without exposing backend URLs", () => {
    const endpoint = "https://private.example.test/api/warnings";
    const offline = new OfflineOnlyError(endpoint);
    const network = new ApiRequestError("raw network failure", "NETWORK_ERROR", endpoint);
    const http = new ApiRequestError("raw server detail", "HTTP_ERROR", endpoint, 503);

    expect(getApiErrorMessage(offline, "en")).toMatch(/Offline-Only Mode/);
    expect(getApiErrorMessage(network, "en")).toMatch(/Check your network/);
    expect(getApiErrorMessage(http, "hi")).toMatch(/सेवा/);
    for (const message of [getApiErrorMessage(offline), getApiErrorMessage(network), getApiErrorMessage(http)]) {
      expect(message).not.toContain(endpoint);
      expect(message).not.toContain("raw server detail");
    }
  });
});

import React, { useEffect, useRef, useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, ActivityIndicator, Linking, RefreshControl, StyleSheet } from "react-native";
import { fetchWarnings, getApiErrorMessage } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface AlertItem {
  id?: string;
  region?: string;
  level?: string;
  message?: string;
  issued_at?: string;
  source?: string;
}

type WarningFeedStatus = "loading" | "available" | "unavailable" | "error";

export function OfficialAlertsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedStatus, setFeedStatus] = useState<WarningFeedStatus>("loading");
  const [cacheNote, setCacheNote] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);

  const load = async () => {
    if (!hydrated) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setError(null);
    setFeedStatus("loading");
    try {
      const res = await fetchWarnings(controller.signal);
      if (controller.signal.aborted) return;
      const list = Array.isArray(res?.items)
        ? res.items
        : Array.isArray(res?.warnings)
          ? res.warnings
          : Array.isArray(res)
            ? res
            : [];
      setAlerts(list);
      setFeedStatus(res?.live_official_feed_connected === true ? "available" : "unavailable");
      setCacheNote(null);
      await saveOfflineCacheAsync("warnings_v5", res, 30);
    } catch (e: unknown) {
      if (controller.signal.aborted) return;
      const cached = await readOfflineCacheAsync<AlertItem[]>("warnings_v5");
      if (cached?.data) {
        const cachedPayload = cached.data as unknown as { items?: AlertItem[]; warnings?: AlertItem[]; live_official_feed_connected?: boolean };
        const cachedList = Array.isArray(cachedPayload.items)
          ? cachedPayload.items
          : Array.isArray(cachedPayload.warnings)
            ? cachedPayload.warnings
            : Array.isArray(cached.data)
              ? cached.data
              : [];
        setAlerts(cachedList);
        setFeedStatus(cachedPayload.live_official_feed_connected === true ? "available" : "unavailable");
        setCacheNote(
          isHi
            ? `सहेजी गई जानकारी • ${cached.sourceTimestampIso}`
            : `Saved data • ${cached.sourceTimestampIso}`
        );
      } else {
        setFeedStatus("error");
      }
      setError(getApiErrorMessage(e, settings.language));
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
  };

  useEffect(() => {
    void load();
    return () => activeRequest.current?.abort();
  }, [hydrated, settings.offlineOnlyMode]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: Math.max(16, insets.top), paddingBottom: Math.max(24, insets.bottom + 16) }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.accent} />}
    >
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "आधिकारिक कोहरा चेतावनियां" : "Official Fog Alerts"}
      </Text>
      <TouchableOpacity
        accessibilityRole="link"
        style={[styles.linkBox, { borderColor: colors.accent, backgroundColor: colors.surface }]}
        onPress={() => void Linking.openURL("https://mausam.imd.gov.in")}
      >
        <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 13 * fontScale }}>
          {isHi ? "आधिकारिक IMD पोर्टल खोलें (mausam.imd.gov.in)" : "Open Official IMD Portal (mausam.imd.gov.in)"}
        </Text>
      </TouchableOpacity>
      {cacheNote ? (
        <Text style={{ color: colors.warning, fontSize: 11 * fontScale, marginBottom: 10 }}>
          {cacheNote}
        </Text>
      ) : null}
      {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 14 }} /> : null}
      {error ? (
        <View style={[styles.card, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.warning, marginBottom: 6 }}>{error}</Text>
          <TouchableOpacity onPress={() => void load()}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "पुनः प्रयास करें" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {!loading && feedStatus === "unavailable" ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.warning }]}>
          <Text style={{ color: colors.warning, fontWeight: "700" }}>
            {isHi
              ? "लाइव आधिकारिक चेतावनी डेटा उपलब्ध नहीं है। इसका अर्थ यह नहीं है कि कोई चेतावनी नहीं है। कृपया IMD पोर्टल देखें।"
              : "Live official warning data is unavailable. This does not confirm that there are no warnings. Please check the IMD portal."}
          </Text>
        </View>
      ) : null}
      {!loading && feedStatus === "available" && alerts.length === 0 ? (
        <Text style={{ color: colors.textMuted }}>
          {isHi ? "स्रोत से कोई सक्रिय चेतावनी प्राप्त नहीं हुई।" : "The connected source returned no active warnings."}
        </Text>
      ) : null}
      {alerts.map((a, i) => (
          <View key={a.id || `${i}`} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.warning, fontWeight: "800" }}>
              {a.level || "ADVISORY"} • {a.region || "Corridor"}
            </Text>
            <Text style={{ color: colors.text, fontSize: 13 * fontScale, marginVertical: 4 }}>{a.message}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale }}>
              {a.source || "IMD"} • {a.issued_at || "n/a"}
            </Text>
          </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 8 },
  linkBox: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12, alignItems: "center" },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
});

export default OfficialAlertsScreen;

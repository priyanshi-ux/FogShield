import React, { useEffect, useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, Share, ActivityIndicator, StyleSheet } from "react-native";
import * as Speech from "expo-speech";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { readOfflineCacheAsync, saveLocalJourneyAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";

export function JourneyBriefScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings } = useAppSettings();
  const isHi = settings.language === "hi";

  const [brief, setBrief] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cacheMeta, setCacheMeta] = useState<{ fetchedAt?: string; sourceTs?: string; isStale?: boolean }>({});
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const loadBrief = async () => {
    setLoading(true);
    setError(null);
    try {
      const cached = await readOfflineCacheAsync<Record<string, unknown>>("active_journey_brief_v5");
      if (cached?.data) {
        setBrief(cached.data);
        setCacheMeta({
          fetchedAt: cached.fetchedAtIso,
          sourceTs: cached.sourceTimestampIso,
          isStale: cached.isStale,
        });
      } else {
        setBrief(null);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to read cached journey brief.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBrief();
    return () => {
      Speech.stop();
    };
  }, []);

  const onSaveLocally = async () => {
    if (!brief) return;
    setSaveMsg(null);
    const route = (brief.route || {}) as Record<string, string>;
    const wx = (brief.weather_forecasts || {}) as Record<string, Record<string, string>>;
    const res = await saveLocalJourneyAsync({
      source: route.source || "Kanpur",
      destination: route.destination || "Lucknow",
      travel_date: route.travel_date || "2026-12-21",
      departure_time: route.departure_time || "06:00",
      vehicle_category: String(brief.vehicle_category || "passenger_car"),
      language: settings.language,
      summary: String(brief.summary || ""),
      source_timestamp_iso: wx.origin?.observation_time || cacheMeta.sourceTs || new Date().toISOString(),
      brief,
    });
    setSaveMsg(
      res.persistedToSqlite
        ? isHi ? "यात्रा डिवाइस के SQLite में निजी रूप से सहेजी गई।" : "Saved privately to local device SQLite."
        : res.error || "Saved to memory fallback."
    );
  };

  const onToggleSpeak = (text: string) => {
    if (!settings.speechPermissionOptIn) {
      setSaveMsg(isHi ? "सेटिंग्स में TTS अनुमति सक्षम करें।" : "Enable TTS speech consent in Settings & Privacy.");
      return;
    }
    if (speaking) {
      Speech.stop();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    Speech.speak(text, {
      language: isHi ? "hi-IN" : "en-IN",
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const onShare = async (summary: string, route: Record<string, string>) => {
    const shareText =
      `FogShield Brief: ${route.source || ""} -> ${route.destination || ""} (${route.travel_date || ""} ${route.departure_time || ""})\n` +
      `${summary}\n` +
      `Timestamp: ${cacheMeta.sourceTs || "unknown"}\n` +
      `Disclaimer: Pre-trip information only. Verify official IMD advisories at mausam.imd.gov.in.`;
    try {
      await Share.share({ message: shareText });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Share failed.");
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={{ color: colors.textMuted, marginTop: 10 }}>{isHi ? "ब्रीफ लोड हो रहा है..." : "Loading Journey Brief..."}</Text>
      </View>
    );
  }

  if (error) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, paddingBottom: Math.max(24, insets.bottom + 16) }}>
        <Text style={{ color: colors.danger, marginBottom: 12 }}>{error}</Text>
        <TouchableOpacity style={[styles.btn, { backgroundColor: colors.accent }]} onPress={() => void loadBrief()}>
          <Text style={[styles.btnText, { color: colors.onAccent }]}>{isHi ? "पुनः प्रयास करें" : "Retry"}</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (!brief) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, paddingBottom: Math.max(24, insets.bottom + 16) }}>
        <Text style={{ color: colors.text, fontSize: 16 * fontScale, marginBottom: 12 }}>
          {isHi ? "अभी कोई सक्रिय यात्रा ब्रीफ नहीं है।" : "No active Journey Brief yet."}
        </Text>
        <TouchableOpacity style={[styles.btn, { backgroundColor: colors.accent }]} onPress={() => router.push("/screens/PlanJourneyScreen")}>
          <Text style={[styles.btnText, { color: colors.onAccent }]}>{isHi ? "यात्रा योजना बनाएं" : "Plan a Journey"}</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  const route = (brief.route || {}) as Record<string, string>;
  const summary = String(brief.summary || "");

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 16) }}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
          {route.source} → {route.destination}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 13 * fontScale, marginBottom: 6 }}>
          {route.travel_date} • {route.departure_time} • {String(brief.vehicle_category || "")}
        </Text>
        <Text style={{ color: cacheMeta.isStale ? colors.warning : colors.textMuted, fontSize: 11 * fontScale, marginBottom: 8 }}>
          {cacheMeta.isStale ? "Stale Cache • " : "Cached • "}Source: {cacheMeta.sourceTs || "n/a"} • Fetched: {cacheMeta.fetchedAt || "n/a"}
        </Text>
        <Text style={{ color: colors.warning, fontSize: 12 * fontScale, marginBottom: 10 }}>
          {isHi
            ? "मॉडल अनुमान (आधिकारिक IMD चेतावनी नहीं)। यात्रा से पहले आधिकारिक निर्देश जांचें।"
            : "Endpoint-only model forecasts (NOT a verified route-wide forecast or official IMD warning)."}
        </Text>
        <Text style={{ color: colors.text, fontSize: 14 * fontScale, lineHeight: 21, marginBottom: 14 }}>
          {summary}
        </Text>

        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.btn, { backgroundColor: colors.accent, marginBottom: 10 }]}
          onPress={() => void onSaveLocally()}
        >
          <Text style={[styles.btnText, { color: colors.onAccent }]}>
            {isHi ? "SQLite में निजी रूप से सहेजें" : "Save Journey Locally (SQLite)"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.outlineBtn, { borderColor: colors.accent, marginBottom: 10 }]}
          onPress={() => onToggleSpeak(summary)}
        >
          <Text style={{ color: colors.accent, fontWeight: "700" }}>
            {speaking
              ? isHi ? "आवाज़ रोकें" : "Stop Voice Playback"
              : isHi ? "सुनें (TTS)" : "Read Aloud (TTS)"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.outlineBtn, { borderColor: colors.border, marginBottom: 10 }]}
          onPress={() => void onShare(summary, route)}
        >
          <Text style={{ color: colors.text, fontWeight: "700" }}>
            {isHi ? "ब्रीफ साझा करें" : "Share Brief"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.outlineBtn, { borderColor: colors.border }]}
          onPress={() => router.push("/screens/SavedJourneysScreen")}
        >
          <Text style={{ color: colors.textMuted, fontWeight: "700" }}>
            {isHi ? "सहेजी गई यात्राएं देखें" : "View Saved Journeys"}
          </Text>
        </TouchableOpacity>

        {saveMsg ? <Text style={{ color: colors.success, marginTop: 10 }}>{saveMsg}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16 },
  title: { fontWeight: "800", marginBottom: 4 },
  btn: { padding: 13, borderRadius: 10, alignItems: "center" },
  outlineBtn: { borderWidth: 1, padding: 12, borderRadius: 10, alignItems: "center" },
  btnText: { fontWeight: "700" },
});

export default JourneyBriefScreen;

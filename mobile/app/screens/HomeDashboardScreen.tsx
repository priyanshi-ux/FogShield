import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchHealth, fetchLiveWeather, fetchWarnings, getApiErrorMessage } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";

interface DashboardState {
  healthStatus: string;
  visibilityM?: number;
  humidityPct?: number;
  windKmh?: number;
  warningCount: number;
  warningsAvailable: boolean;
  sourceTimestamp?: string;
  fromCache: boolean;
}

export function HomeDashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [data, setData] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(null);
    try {
      const [health, weather] = await Promise.all([fetchHealth(), fetchLiveWeather()]);
      let warningsAvailable = false;
      let warningCount = 0;
      try {
        const warnings = await fetchWarnings();
        warningsAvailable = warnings?.live_official_feed_connected === true;
        const warningItems = Array.isArray(warnings?.items)
          ? warnings.items
          : Array.isArray(warnings?.warnings)
            ? warnings.warnings
            : Array.isArray(warnings)
              ? warnings
              : [];
        warningCount = warningItems.length;
      } catch {
        warningsAvailable = false;
      }
      const next: DashboardState = {
        healthStatus: String(health?.status || "ok"),
        visibilityM: weather?.current?.visibility_m ?? weather?.visibility_m,
        humidityPct: weather?.current?.humidity_pct ?? weather?.humidity_pct,
        windKmh: weather?.current?.wind_speed_kmh ?? weather?.wind_speed_kmh,
        warningCount,
        warningsAvailable,
        sourceTimestamp: weather?.observation_time || new Date().toISOString(),
        fromCache: false,
      };
      setData(next);
      await saveOfflineCacheAsync("home_dashboard_v5", next, 30, next.sourceTimestamp);
    } catch (e: unknown) {
      const cached = await readOfflineCacheAsync<DashboardState>("home_dashboard_v5");
      if (cached?.data) {
        setData({ ...cached.data, fromCache: true, sourceTimestamp: cached.sourceTimestampIso });
      }
      setError(getApiErrorMessage(e, settings.language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [hydrated, settings.offlineOnlyMode]);

  const quickLinks = [
    { label: isHi ? "यात्रा योजना" : "Plan journey", route: "/screens/PlanJourneyScreen", icon: "↗" },
    { label: isHi ? "सहायक" : "Ask FogShield", route: "/screens/AssistantScreen", icon: "✦" },
    { label: isHi ? "ऐतिहासिक मामले" : "Replay cases", route: "/screens/FogShieldReplayScreen", icon: "◷" },
    { label: isHi ? "दुर्घटना रुझान" : "Accident trends", route: "/screens/AccidentAnalyticsScreen", icon: "▥" },
    { label: isHi ? "मार्ग मानचित्र" : "Corridor map", route: "/screens/HighwayMapScreen", icon: "⌖" },
    { label: isHi ? "आपातकालीन संपर्क" : "Emergency contacts", route: "/screens/EmergencyInfoScreen", icon: "!" },
  ] as const;
  const tileWidth = Math.min(190, Math.max(0, (width - 44) / 2));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: Math.max(16, insets.top), paddingBottom: Math.max(24, insets.bottom + 16) }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.accent} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heading}>
        <View>
          <Text style={[styles.eyebrow, { color: colors.accent, fontSize: 11 * fontScale }]}>
            {isHi ? "FogShield • शीतकालीन यात्रा" : "FOGSHIELD • WINTER TRAVEL"}
          </Text>
          <Text style={[styles.title, { color: colors.text, fontSize: 23 * fontScale }]}>
            {isHi ? "नमस्ते, यात्री" : "Hello, traveller"}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginTop: 2 }}>
            {isHi ? "कानपुर–लखनऊ • NH-27" : "Kanpur–Lucknow • NH-27"}
          </Text>
        </View>
        {loading ? <ActivityIndicator color={colors.accent} /> : null}
      </View>

      {error ? (
        <View style={[styles.notice, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.warning, fontSize: 12 * fontScale, flex: 1 }}>{error}</Text>
          <TouchableOpacity onPress={() => void load()}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "फिर प्रयास" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={[styles.conditions, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.conditionHeader}>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 * fontScale }}>
            {isHi ? "अभी का मौसम" : "Current conditions"}
          </Text>
          {data ? (
            <Text style={[styles.sourcePill, { color: data.fromCache ? colors.warning : colors.success, fontSize: 10 * fontScale }]}>
              {data.fromCache ? (isHi ? "कैश" : "SAVED") : "OPEN-METEO"}
            </Text>
          ) : null}
        </View>
        <View style={styles.metrics}>
          {[
            { label: isHi ? "दृश्यता" : "Visibility", value: data?.visibilityM, unit: "m" },
            { label: isHi ? "नमी" : "Humidity", value: data?.humidityPct, unit: "%" },
            { label: isHi ? "हवा" : "Wind", value: data?.windKmh, unit: "km/h" },
          ].map((metric) => (
            <View key={metric.label} style={[styles.metric, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={{ color: colors.textMuted, fontSize: 10 * fontScale }}>{metric.label}</Text>
              <Text style={{ color: colors.text, fontSize: 18 * fontScale, fontWeight: "800", marginTop: 2 }}>
                {metric.value ?? "—"}
                <Text style={{ color: colors.textMuted, fontSize: 10 * fontScale }}> {metric.unit}</Text>
              </Text>
            </View>
          ))}
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 10 * fontScale, marginTop: 9 }}>
          {isHi
            ? "मौसम मॉडल अनुमान है, आधिकारिक चेतावनी नहीं।"
            : "Model-based weather estimate; not an official warning."}
        </Text>
      </View>

      <View style={[styles.warningStatus, { borderColor: data?.warningsAvailable ? colors.border : colors.warning, backgroundColor: colors.surface }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 * fontScale }}>
            {data?.warningsAvailable
              ? isHi ? "आधिकारिक चेतावनी स्थिति" : "Official warning status"
              : isHi ? "लाइव चेतावनियां उपलब्ध नहीं" : "Live warnings unavailable"}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 3 }}>
            {data?.warningsAvailable
              ? isHi ? `${data.warningCount} चेतावनियां प्राप्त हुईं` : `${data.warningCount} warnings returned`
              : isHi ? "इसका अर्थ यह नहीं कि कोई चेतावनी नहीं है।" : "This does not confirm there are no warnings."}
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="link"
          onPress={() => void Linking.openURL("https://mausam.imd.gov.in")}
          style={[styles.outlineButton, { borderColor: colors.accent }]}
        >
          <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 11 * fontScale }}>
            {isHi ? "IMD देखें" : "Check IMD"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 * fontScale }}>
          {isHi ? "त्वरित पहुँच" : "Explore"}
        </Text>
        {data?.sourceTimestamp ? (
          <Text style={{ color: colors.textMuted, fontSize: 10 * fontScale }}>
            {new Date(data.sourceTimestamp).toLocaleTimeString(isHi ? "hi-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" })}
          </Text>
        ) : null}
      </View>
      <View style={styles.grid}>
        {quickLinks.map((item) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[styles.tile, { width: tileWidth, backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => router.push(item.route)}
          >
            <Text accessibilityElementsHidden style={{ color: colors.accent, fontSize: 18, fontWeight: "800", marginBottom: 4 }}>{item.icon}</Text>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12 * fontScale }}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity onPress={() => router.push("/screens/AboutFogShieldScreen")} style={styles.about}>
        <Text style={{ color: colors.textMuted, textAlign: "center", fontSize: 11 * fontScale }}>
          {isHi ? "FogShield और इसके डेटा स्रोतों के बारे में" : "About FogShield & its data sources"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  eyebrow: { fontWeight: "800", letterSpacing: 0.8, marginBottom: 3 },
  title: { fontWeight: "900" },
  notice: { borderWidth: 1, borderRadius: 12, padding: 11, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 8 },
  conditions: { borderWidth: 1, borderRadius: 16, padding: 13, marginBottom: 10 },
  conditionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sourcePill: { fontWeight: "800", letterSpacing: 0.4 },
  metrics: { flexDirection: "row", gap: 7, marginTop: 10 },
  metric: { flex: 1, borderRadius: 11, padding: 9 },
  warningStatus: { borderWidth: 1, borderRadius: 13, padding: 11, marginBottom: 18, flexDirection: "row", alignItems: "center", gap: 10 },
  outlineButton: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 9 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  tile: { minHeight: 75, borderWidth: 1, borderRadius: 13, padding: 10, justifyContent: "center" },
  about: { marginTop: 15, paddingVertical: 5 },
});

export default HomeDashboardScreen;

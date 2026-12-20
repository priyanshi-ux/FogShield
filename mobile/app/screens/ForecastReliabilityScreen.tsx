import React, { useEffect, useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, ActivityIndicator, RefreshControl, StyleSheet } from "react-native";
import { fetchEvaluation, getApiErrorMessage } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface EvaluationData {
  status?: string;
  note?: string;
  confidence?: {
    source?: string;
    data_availability?: string;
    uncertainty?: string;
    forecast_validity?: string;
  };
}

export function ForecastReliabilityScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [data, setData] = useState<EvaluationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchEvaluation();
      setData(res);
      await saveOfflineCacheAsync("evaluation_v5", res, 1440);
    } catch (e: unknown) {
      const cached = await readOfflineCacheAsync<EvaluationData>("evaluation_v5");
      if (cached?.data) setData(cached.data);
      setError(getApiErrorMessage(e, settings.language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [hydrated, settings.offlineOnlyMode]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 16) }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.accent} />}
    >
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "पूर्वानुमान विश्वसनीयता" : "Forecast Reliability"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, lineHeight: 18, marginBottom: 12 }}>
        {isHi
          ? "विश्वसनीयता के आंकड़े तभी दिखाए जाते हैं जब पर्याप्त ऐतिहासिक सत्यापन उपलब्ध हो।"
          : "Reliability metrics are shown only when sufficient historical validation is available."}
      </Text>
      {loading ? <ActivityIndicator accessibilityLabel={isHi ? "लोड हो रहा है" : "Loading"} color={colors.accent} style={{ marginVertical: 14 }} /> : null}
      {error ? (
        <View accessibilityLiveRegion="polite" style={[styles.card, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.warning, marginBottom: 8, fontSize: 12 * fontScale }}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => void load()}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "पुनः प्रयास करें" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {!loading && data ? (
        <>
          <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.warning }]}>
            <Text style={{ color: colors.warning, fontSize: 14 * fontScale, fontWeight: "800" }}>
              {isHi ? "सत्यापित मेट्रिक्स अभी उपलब्ध नहीं" : "Verified metrics are not available yet"}
            </Text>
            <Text style={{ color: colors.text, fontSize: 13 * fontScale, lineHeight: 19, marginTop: 7 }}>
              {data.note || (isHi
                ? "प्रशिक्षण डेटा और स्वतंत्र मूल्यांकन उपलब्ध होने तक सटीकता, रिकॉल और F1 प्रकाशित नहीं किए जाएंगे।"
                : "Accuracy, recall, and F1 are withheld until training data and independent evaluation are available.")}
            </Text>
          </View>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 * fontScale, marginBottom: 8 }}>
              {isHi ? "मूल्यांकन स्थिति" : "Evaluation status"}
            </Text>
            <InfoRow label={isHi ? "स्थिति" : "Status"} value={data.status || "Pending audited data"} colors={colors} fontScale={fontScale} />
            {data.confidence?.source ? <InfoRow label={isHi ? "स्रोत" : "Registry"} value={data.confidence.source} colors={colors} fontScale={fontScale} /> : null}
            {data.confidence?.data_availability ? <InfoRow label={isHi ? "डेटा उपलब्धता" : "Data availability"} value={data.confidence.data_availability.replace(/_/g, " ")} colors={colors} fontScale={fontScale} /> : null}
            {data.confidence?.uncertainty ? <InfoRow label={isHi ? "सीमा" : "Limitation"} value={data.confidence.uncertainty} colors={colors} fontScale={fontScale} /> : null}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

function InfoRow({
  label,
  value,
  colors,
  fontScale,
}: {
  label: string;
  value: string;
  colors: ReturnType<typeof useAppSettings>["colors"];
  fontScale: number;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, flex: 1 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 12 * fontScale, fontWeight: "600", flex: 2, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  statusCard: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 12 },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#64748B" },
});

export default ForecastReliabilityScreen;

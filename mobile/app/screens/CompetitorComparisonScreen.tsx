import React, { useEffect, useState } from "react";
import { Alert, Linking, ScrollView, View, Text, TouchableOpacity, ActivityIndicator, RefreshControl, StyleSheet } from "react-native";
import { fetchCompetitors, getApiErrorMessage } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface Competitor {
  name?: string;
  url?: string;
  strengths?: string[];
  limitations?: string[];
}

interface CompetitorData {
  items?: Competitor[];
}

export function CompetitorComparisonScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [data, setData] = useState<CompetitorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCompetitors();
      setData(res);
      await saveOfflineCacheAsync("competitors_v5", res, 1440);
    } catch (e: unknown) {
      const cached = await readOfflineCacheAsync<CompetitorData>("competitors_v5");
      if (cached?.data) setData(cached.data);
      setError(getApiErrorMessage(e, settings.language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [hydrated, settings.offlineOnlyMode]);

  const openSource = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        isHi ? "लिंक नहीं खुला" : "Could not open link",
        isHi ? "इस स्रोत को ब्राउज़र में खोलने का प्रयास करें।" : "Try opening this source in your browser."
      );
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 16) }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.accent} />}
    >
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "प्रतिस्पर्धी तुलना" : "Service Comparison"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, lineHeight: 18, marginBottom: 12 }}>
        {isHi
          ? "यह सुविधा तुलना है, सुरक्षा या सेवा गुणवत्ता की रैंकिंग नहीं।"
          : "This is a feature comparison, not a safety or service-quality ranking."}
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
      {!loading && data?.items?.length ? data.items.map((item, index) => (
        <View key={`${item.name || "service"}-${index}`} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontSize: 16 * fontScale, fontWeight: "800" }}>
            {item.name || (isHi ? `सेवा ${index + 1}` : `Service ${index + 1}`)}
          </Text>
          {item.strengths?.length ? (
            <View style={styles.section}>
              <Text style={{ color: colors.success, fontSize: 12 * fontScale, fontWeight: "800", marginBottom: 4 }}>
                {isHi ? "उपलब्ध सुविधाएं" : "Strengths"}
              </Text>
              {item.strengths.map((strength) => <Bullet key={strength} text={strength} color={colors.text} fontScale={fontScale} />)}
            </View>
          ) : null}
          {item.limitations?.length ? (
            <View style={styles.section}>
              <Text style={{ color: colors.warning, fontSize: 12 * fontScale, fontWeight: "800", marginBottom: 4 }}>
                {isHi ? "सीमाएं" : "Limitations"}
              </Text>
              {item.limitations.map((limitation) => <Bullet key={limitation} text={limitation} color={colors.textMuted} fontScale={fontScale} />)}
            </View>
          ) : null}
          {item.url ? (
            <TouchableOpacity
              accessibilityRole="link"
              accessibilityLabel={isHi ? `${item.name || "सेवा"} की बाहरी वेबसाइट खोलें` : `Open ${item.name || "service"} external website`}
              onPress={() => void openSource(item.url!)}
              style={[styles.linkButton, { borderColor: colors.accent }]}
            >
              <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 12 * fontScale }}>
                {isHi ? "आधिकारिक वेबसाइट खोलें ↗" : "Visit website ↗"}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )) : null}
      {!loading && !error && !data?.items?.length ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, fontSize: 13 * fontScale }}>
            {isHi ? "तुलना डेटा अभी उपलब्ध नहीं है।" : "Comparison data is not available right now."}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function Bullet({ text, color, fontScale }: { text: string; color: string; fontScale: number }) {
  return <Text style={{ color, fontSize: 12 * fontScale, lineHeight: 18, marginTop: 3 }}>• {text}</Text>;
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 6 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  section: { marginTop: 12 },
  linkButton: { alignSelf: "flex-start", borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8, marginTop: 12, minHeight: 40, justifyContent: "center" },
});

export default CompetitorComparisonScreen;

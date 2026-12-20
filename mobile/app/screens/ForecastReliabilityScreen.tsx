import React, { useEffect, useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from "react-native";
import { fetchEvaluation } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";

export function ForecastReliabilityScreen() {
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [data, setData] = useState<Record<string, unknown> | null>(null);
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
      const cached = await readOfflineCacheAsync<Record<string, unknown>>("evaluation_v5");
      if (cached?.data) setData(cached.data);
      setError(e instanceof Error ? e.message : "Failed to load reliability metrics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [hydrated, settings.offlineOnlyMode]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "पूर्वानुमान विश्वसनीयता" : "Forecast Reliability"}
      </Text>
      {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 14 }} /> : null}
      {error ? (
        <View style={[styles.card, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.warning, marginBottom: 6 }}>{error}</Text>
          <TouchableOpacity onPress={() => void load()}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "पुनः प्रयास करें" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {data ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontSize: 13 * fontScale }}>{JSON.stringify(data, null, 2)}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 10 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
});

export default ForecastReliabilityScreen;

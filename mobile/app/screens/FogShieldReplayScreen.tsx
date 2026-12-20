import React, { useEffect, useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, ActivityIndicator, RefreshControl, StyleSheet } from "react-native";
import { fetchReplay, getApiErrorMessage } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface IncidentItem {
  id?: string;
  title?: string;
  corridor_code?: string;
  region?: string;
  season?: string;
  date?: string;
  verification_status?: string;
  original_source_reference?: string;
  timeline?: Array<{
    stage?: string;
    visibility_note?: string;
    data_status?: string;
  }>;
  disclaimer?: string;
}

export function FogShieldReplayScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [items, setItems] = useState<IncidentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchReplay();
      const list = Array.isArray(res?.items) ? res.items : [];
      setItems(list);
      await saveOfflineCacheAsync("replay_v5", list, 1440);
    } catch (e: unknown) {
      const cached = await readOfflineCacheAsync<IncidentItem[]>("replay_v5");
      if (cached?.data) setItems(cached.data);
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
        {isHi ? "FogShield ऐतिहासिक मामले" : "FogShield Historical Cases"}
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
      {items.map((it, i) => (
        <View key={it.id || `${i}`} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 * fontScale, lineHeight: 21 }}>
            {it.title || `${isHi ? "ऐतिहासिक मामला" : "Historical case"} ${i + 1}`}
          </Text>
          <Text style={{ color: colors.accent, fontSize: 12 * fontScale, fontWeight: "700", marginTop: 5 }}>
            {[it.corridor_code, it.region, it.season].filter(Boolean).join(" • ")}
          </Text>
          <Text style={{ color: colors.warning, fontSize: 11 * fontScale, marginTop: 5 }}>
            {isHi ? "सत्यापन स्थिति" : "Verification"}: {(it.verification_status || "UNVERIFIED").replace(/_/g, " ")}
          </Text>
          {it.timeline?.map((stage, stageIndex) => (
            <View key={`${it.id || i}-${stageIndex}`} style={[styles.timelineItem, { borderLeftColor: colors.accent }]}>
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 * fontScale }}>
                {stage.stage || (isHi ? `चरण ${stageIndex + 1}` : `Stage ${stageIndex + 1}`)}
              </Text>
              {stage.visibility_note ? (
                <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, lineHeight: 18, marginTop: 2 }}>
                  {stage.visibility_note}
                </Text>
              ) : null}
              {stage.data_status ? (
                <Text style={{ color: colors.textMuted, fontSize: 10 * fontScale, marginTop: 3 }}>
                  {stage.data_status.replace(/_/g, " ")}
                </Text>
              ) : null}
            </View>
          ))}
          {it.original_source_reference ? (
            <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 8 }}>
              {isHi ? "स्रोत" : "Reference"}: {it.original_source_reference}
            </Text>
          ) : null}
          {it.disclaimer ? (
            <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 6, lineHeight: 16 }}>
              {it.disclaimer}
            </Text>
          ) : null}
        </View>
      ))}
      {!loading && !error && items.length === 0 ? (
        <Text style={{ color: colors.textMuted }}>
          {isHi ? "अभी कोई ऐतिहासिक मामला उपलब्ध नहीं है।" : "No historical case studies are available right now."}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 10 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  timelineItem: { borderLeftWidth: 2, paddingLeft: 10, marginTop: 12, marginLeft: 2 },
});

export default FogShieldReplayScreen;

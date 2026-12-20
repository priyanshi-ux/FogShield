import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { fetchSources, getApiErrorMessage } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface SourceItem {
  name?: string;
  url?: string;
  type?: string;
}

interface SourcesPayload {
  sources?: SourceItem[];
}

export function AboutFogShieldScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [usingCache, setUsingCache] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    setError(null);
    void (async () => {
      try {
        const res = await fetchSources();
        const list = Array.isArray(res?.sources) ? res.sources : [];
        if (active) {
          setSources(list);
          setUsingCache(false);
        }
        await saveOfflineCacheAsync("sources_v5", res, 1440);
      } catch (e: unknown) {
        const cached = await readOfflineCacheAsync<SourcesPayload>("sources_v5");
        if (active && Array.isArray(cached?.data?.sources)) {
          setSources(cached.data.sources);
          setUsingCache(true);
        } else if (active) {
          setError(getApiErrorMessage(e, settings.language));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrated, settings.offlineOnlyMode, retryCount]);

  const openSource = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) throw new Error(isHi ? "स्रोत लिंक नहीं खुल सका।" : "Source link could not be opened.");
      await Linking.openURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : isHi ? "स्रोत लिंक नहीं खुल सका।" : "Could not open source link.");
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 16) }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => setRetryCount((count) => count + 1)} tintColor={colors.accent} />}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.text, fontSize: 21 * fontScale }]}>
        {isHi ? "FogShield के बारे में" : "About FogShield"}
      </Text>
      {usingCache ? (
        <Text style={{ color: colors.warning, fontSize: 11 * fontScale, marginBottom: 8 }}>
          {isHi ? "सहेजे गए स्रोत दिखाए जा रहे हैं।" : "Showing saved source information."}
        </Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontSize: 13 * fontScale, lineHeight: 20 }}>
          {isHi
            ? "FogShield यात्रा से पहले जानकारी देता है, लेकिन आधिकारिक चेतावनियों या सड़क निर्देशों का विकल्प नहीं है।"
            : "FogShield offers pre-trip information, but does not replace official alerts or road instructions."}
        </Text>
      </View>

      <Text style={[styles.sectionTitle, { color: colors.text, fontSize: 15 * fontScale }]}>
        {isHi ? "डेटा स्रोत" : "Data sources"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, lineHeight: 18, marginBottom: 10 }}>
        {isHi
          ? "मौसम मॉडल, आधिकारिक सूचनाओं और ऐतिहासिक आंकड़ों को अलग-अलग पहचानें।"
          : "Weather models, official notices, and historical figures are identified separately."}
      </Text>

      {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 12 }} /> : null}
      {error ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.warning }]}>
          <Text style={{ color: colors.warning, fontSize: 12 * fontScale, marginBottom: 8 }}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => setRetryCount((count) => count + 1)}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "पुनः प्रयास करें" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {sources.map((source, index) => (
        <TouchableOpacity
          key={`${source.url || source.name || "source"}-${index}`}
          accessibilityRole="link"
          style={[styles.sourceCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => source.url && void openSource(source.url)}
          disabled={!source.url}
        >
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 * fontScale }}>
            {source.name || (isHi ? `स्रोत ${index + 1}` : `Source ${index + 1}`)}
          </Text>
          <Text style={{ color: colors.accent, fontSize: 11 * fontScale, marginTop: 4 }}>
            {(source.type || (isHi ? "संदर्भ" : "Reference")).replace(/_/g, " ")}
            {source.url ? ` • ${source.url.replace(/^https?:\/\//, "")}` : ""}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 10 },
  sectionTitle: { fontWeight: "800", marginBottom: 4 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 14 },
  sourceCard: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8 },
});

export default AboutFogShieldScreen;

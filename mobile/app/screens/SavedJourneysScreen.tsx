import React, { useEffect, useState } from "react";
import { Alert, ScrollView, View, Text, TouchableOpacity, Share, ActivityIndicator, StyleSheet } from "react-native";
import { deleteLocalJourneyAsync, listLocalJourneysAsync, LocalSavedJourney } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function SavedJourneysScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, clearLocalCacheAndData } = useAppSettings();
  const isHi = settings.language === "hi";

  const [journeys, setJourneys] = useState<LocalSavedJourney[]>([]);
  const [selected, setSelected] = useState<LocalSavedJourney | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listLocalJourneysAsync();
      setJourneys(res.items);
      setStatus(res.persistedToSqlite ? (isHi ? "स्थानीय SQLite से लोड किया गया" : "Loaded from local SQLite") : res.error || "Memory fallback");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load saved journeys.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const deleteJourneyConfirmed = async (id: string) => {
    setError(null);
    try {
      const res = await deleteLocalJourneyAsync(id);
      if (!res.clearedSqlite && res.error) {
        setStatus(res.error);
      }
      if (selected?.id === id) setSelected(null);
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to delete journey.");
    }
  };

  const onDelete = (journey: LocalSavedJourney) => {
    Alert.alert(
      isHi ? "यात्रा हटाएं?" : "Delete this journey?",
      isHi ? "यह सहेजी गई यात्रा इस डिवाइस से हट जाएगी।" : "This saved journey will be removed from this device.",
      [
        { text: isHi ? "रद्द करें" : "Cancel", style: "cancel" },
        { text: isHi ? "हटाएं" : "Delete", style: "destructive", onPress: () => void deleteJourneyConfirmed(journey.id) },
      ]
    );
  };

  const clearAllConfirmed = async () => {
    setError(null);
    const res = await clearLocalCacheAndData();
    if (!res.ok) {
      setError(res.error || "Failed to clear local journeys.");
      return;
    }
    setSelected(null);
    await refresh();
  };

  const onClearAll = () => {
    Alert.alert(
      isHi ? "सभी स्थानीय डेटा हटाएं?" : "Clear all local data?",
      isHi
        ? "यह सभी सहेजी गई यात्राएं और ऑफ़लाइन कैश हटाएगा। यह वापस नहीं किया जा सकता।"
        : "This removes all saved journeys and offline cache from this device. This cannot be undone.",
      [
        { text: isHi ? "रद्द करें" : "Cancel", style: "cancel" },
        { text: isHi ? "सभी हटाएं" : "Clear all", style: "destructive", onPress: () => void clearAllConfirmed() },
      ]
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 16) }}>
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "सहेजी गई यात्राएं (निजी SQLite)" : "Saved Journeys (Private Local SQLite)"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginBottom: 10 }}>{status}</Text>

      {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 16 }} /> : null}

      {error ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.danger }]}>
          <Text style={{ color: colors.danger, marginBottom: 8 }}>{error}</Text>
          <TouchableOpacity onPress={() => void refresh()}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "पुनः प्रयास करें" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {!loading && journeys.length === 0 ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.textMuted }}>
            {isHi
              ? "अभी कोई सहेजी गई यात्रा नहीं है। ब्रीफ तैयार कर स्थानीय रूप से सहेजें।"
              : "No locally saved journeys yet. Generate a brief and tap Save Journey Locally."}
          </Text>
        </View>
      ) : (
        journeys.map((j) => (
          <View key={j.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 15 * fontScale }}>
              {j.source} → {j.destination}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale }}>
              {j.travel_date} {j.departure_time} • {j.vehicle_category} • {j.storage_mode}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 2 }}>
              Source: {j.source_timestamp_iso}
            </Text>
            <View style={styles.row}>
              <TouchableOpacity accessibilityRole="button" style={[styles.smBtn, { backgroundColor: colors.accent }]} onPress={() => setSelected(j)}>
                <Text style={{ color: colors.onAccent, fontWeight: "700", fontSize: 12 * fontScale }}>
                  {isHi ? "खोलें" : "Open"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.smBtn, { borderColor: colors.accent, borderWidth: 1 }]}
                onPress={() => void Share.share({ message: `${j.source} → ${j.destination} (${j.travel_date} ${j.departure_time})\n${j.summary}\nVerify official advisories at mausam.imd.gov.in before departure.` })}
              >
                <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 12 * fontScale }}>
                  {isHi ? "साझा करें" : "Share"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={[styles.smBtn, { backgroundColor: colors.danger }]} onPress={() => onDelete(j)}>
                <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 * fontScale }}>
                  {isHi ? "हटाएं" : "Delete"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      {selected ? (
        <View style={[styles.card, { backgroundColor: colors.surfaceAlt, borderColor: colors.accent }]}>
          <Text style={{ color: colors.text, fontWeight: "800", marginBottom: 4 }}>
            {selected.source} → {selected.destination}
          </Text>
          <Text style={{ color: colors.text, fontSize: 13 * fontScale }}>{selected.summary}</Text>
          <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 6 }}>
            Saved: {selected.saved_at_iso} • Source ts: {selected.source_timestamp_iso}
          </Text>
        </View>
      ) : null}

      {journeys.length > 0 ? (
        <TouchableOpacity style={[styles.clearBtn, { backgroundColor: colors.danger }]} onPress={() => void onClearAll()}>
          <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
            {isHi ? "सभी निजी यात्राएं व कैश हटाएं" : "Clear All Personal Journeys & Cache"}
          </Text>
        </TouchableOpacity>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 4 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  smBtn: { flexGrow: 1, flexBasis: 72, minHeight: 40, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, alignItems: "center", justifyContent: "center" },
  clearBtn: { borderRadius: 10, padding: 13, alignItems: "center", marginTop: 8 },
});

export default SavedJourneysScreen;

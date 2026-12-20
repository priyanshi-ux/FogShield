import React, { useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, updateSettings } = useAppSettings();
  const [lang, setLang] = useState<"en" | "hi">(settings.language);
  const [offline, setOffline] = useState<boolean>(settings.offlineOnlyMode);
  const isHi = lang === "hi";

  const onFinish = async () => {
    await updateSettings({ language: lang, offlineOnlyMode: offline, onboardingCompleted: true });
    router.replace("/(tabs)");
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[
        styles.wrap,
        { paddingTop: Math.max(56, insets.top + 24), paddingBottom: Math.max(24, insets.bottom + 16) },
      ]}
    >
      <Text style={[styles.title, { color: colors.text, fontSize: 24 * fontScale }]}>
        {isHi ? "FogShield में आपका स्वागत है" : "Welcome to FogShield"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 13 * fontScale, marginBottom: 18, lineHeight: 20 }}>
        {isHi
          ? "यात्रा से पहले कोहरे की दृश्यता, आधिकारिक IMD चेतावनी और निजी SQLite यात्रा ब्रीफ।"
          : "Pre-trip winter fog visibility intelligence, official IMD alert links, and private local-device SQLite journey briefs."}
      </Text>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.text, fontSize: 14 * fontScale }]}>
          {isHi ? "भाषा चुनें" : "Choose Language"}
        </Text>
        <View style={styles.row}>
          {(["en", "hi"] as const).map((code) => {
            const active = lang === code;
            return (
              <TouchableOpacity
                key={code}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, { borderColor: colors.accent, backgroundColor: active ? colors.accent : colors.surfaceAlt }]}
                onPress={() => setLang(code)}
              >
                <Text style={{ color: active ? colors.onAccent : colors.text, fontWeight: "700" }}>
                  {code === "en" ? "English" : "हिंदी (Hindi)"}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.text, fontSize: 14 * fontScale }]}>
          {isHi ? "गोपनीयता एवं नेटवर्क मोड" : "Privacy & Network Mode"}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginBottom: 10 }}>
          {isHi
            ? "आपकी सहेजी गई यात्राएं केवल आपके डिवाइस पर रहती हैं। आप किसी भी समय ऑफ़लाइन-ओनली मोड बदल सकते हैं।"
            : "Saved journeys stay strictly on-device in SQLite. You can toggle Offline-Only Mode anytime in Settings."}
        </Text>
        <TouchableOpacity
          accessibilityRole="switch"
          accessibilityState={{ checked: offline }}
          style={[styles.chip, { borderColor: offline ? colors.warning : colors.success, backgroundColor: colors.surfaceAlt }]}
          onPress={() => setOffline(!offline)}
        >
          <Text style={{ color: offline ? colors.warning : colors.success, fontWeight: "700" }}>
            {offline
              ? isHi ? "ऑफ़लाइन-ओनली मोड: चालू (लाइव अनुरोध अवरुद्ध)" : "Offline-Only Mode: ON (Live requests blocked)"
              : isHi ? "ऑफ़लाइन-ओनली मोड: बंद (लाइव डेटा सक्षम)" : "Offline-Only Mode: OFF (Live data enabled)"}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.accent }]} onPress={() => void onFinish()}>
        <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 15 * fontScale }}>
          {isHi ? "शुरू करें" : "Get Started"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, paddingTop: 56 },
  title: { fontWeight: "900", marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 14 },
  label: { fontWeight: "700", marginBottom: 10 },
  row: { flexDirection: "row", gap: 10 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  btn: { padding: 15, borderRadius: 12, alignItems: "center", marginTop: 10 },
});

export default OnboardingScreen;

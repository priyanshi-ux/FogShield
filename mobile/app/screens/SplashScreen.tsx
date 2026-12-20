import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function SplashScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings } = useAppSettings();
  const isHi = settings.language === "hi";

  return (
    <View style={[styles.container, {
      backgroundColor: colors.bg,
      paddingTop: Math.max(24, insets.top + 12),
      paddingBottom: Math.max(24, insets.bottom + 12),
    }]}>
      <View style={[styles.badge, { borderColor: colors.accent, backgroundColor: colors.surface }]}>
        <Text style={{ color: colors.accent, fontSize: 34, fontWeight: "900" }}>FS</Text>
      </View>
      <Text style={[styles.title, { color: colors.text, fontSize: 28 * fontScale }]}>FogShield</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted, fontSize: 13 * fontScale }]}>
        {isHi
          ? "कोहरा सुरक्षा एवं यात्रा-पूर्व राजमार्ग मार्गदर्शन"
          : "Winter Fog Visibility & Pre-Trip Highway Briefings"}
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.btn, { backgroundColor: colors.accent }]}
        onPress={() => router.replace(settings.onboardingCompleted ? "/(tabs)" : "/screens/OnboardingScreen")}
      >
        <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 14 * fontScale }}>
          {isHi ? "आगे बढ़ें" : "Continue"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  badge: { width: 88, height: 88, borderRadius: 24, borderWidth: 2, justifyContent: "center", alignItems: "center", marginBottom: 18 },
  title: { fontWeight: "900", letterSpacing: 0.6 },
  subtitle: { textAlign: "center", marginTop: 8, marginBottom: 28 },
  btn: { paddingHorizontal: 28, paddingVertical: 13, borderRadius: 12 },
});

export default SplashScreen;

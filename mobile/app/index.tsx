import React, { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useAppSettings } from "../src/context/AppSettingsContext";

export default function EntryIndex() {
  const router = useRouter();
  const { hydrated, settings, colors } = useAppSettings();

  useEffect(() => {
    if (!hydrated) return;
    if (settings.onboardingCompleted) {
      router.replace("/(tabs)");
    } else {
      router.replace("/screens/SplashScreen");
    }
  }, [hydrated, settings.onboardingCompleted, router]);

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.accent} />
    </View>
  );
}

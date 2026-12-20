import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppSettingsProvider, useAppSettings } from "../src/context/AppSettingsContext";

function RootNavigator() {
  const { colors, settings } = useAppSettings();
  return (
    <>
      <StatusBar style={settings.theme === "light" ? "dark" : "light"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surfaceAlt },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="screens/SplashScreen" options={{ headerShown: false }} />
        <Stack.Screen name="screens/OnboardingScreen" options={{ headerShown: false }} />
        <Stack.Screen name="screens/HomeDashboardScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/HighwayMapScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/OfficialAlertsScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/AccidentAnalyticsScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/FogShieldReplayScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/ForecastReliabilityScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/CompetitorComparisonScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/SettingsPrivacyScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/EmergencyInfoScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/AboutFogShieldScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/PlanJourneyScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/JourneyBriefScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/SavedJourneysScreen" options={{ headerTitle: "" }} />
        <Stack.Screen name="screens/AssistantScreen" options={{ headerTitle: "" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppSettingsProvider>
        <RootNavigator />
      </AppSettingsProvider>
    </SafeAreaProvider>
  );
}

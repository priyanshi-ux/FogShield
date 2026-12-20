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
          headerTitleStyle: { fontWeight: "700", fontSize: 16 * (settings.largeText ? 1.2 : 1) },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="screens/SplashScreen" options={{ headerShown: false }} />
        <Stack.Screen name="screens/OnboardingScreen" options={{ headerShown: false }} />
        <Stack.Screen name="screens/HomeDashboardScreen" options={{ title: settings.language === "hi" ? "होम" : "Home" }} />
        <Stack.Screen name="screens/HighwayMapScreen" options={{ title: settings.language === "hi" ? "मार्ग मानचित्र" : "Highway map" }} />
        <Stack.Screen name="screens/OfficialAlertsScreen" options={{ title: settings.language === "hi" ? "आधिकारिक चेतावनी" : "Official alerts" }} />
        <Stack.Screen name="screens/AccidentAnalyticsScreen" options={{ title: settings.language === "hi" ? "दुर्घटना रुझान" : "Accident trends" }} />
        <Stack.Screen name="screens/FogShieldReplayScreen" options={{ title: settings.language === "hi" ? "ऐतिहासिक मामले" : "Historical cases" }} />
        <Stack.Screen name="screens/ForecastReliabilityScreen" options={{ title: settings.language === "hi" ? "पूर्वानुमान विश्वसनीयता" : "Forecast reliability" }} />
        <Stack.Screen name="screens/CompetitorComparisonScreen" options={{ title: settings.language === "hi" ? "सेवा तुलना" : "Service comparison" }} />
        <Stack.Screen name="screens/SettingsPrivacyScreen" options={{ title: settings.language === "hi" ? "सेटिंग्स एवं गोपनीयता" : "Settings & Privacy" }} />
        <Stack.Screen name="screens/EmergencyInfoScreen" options={{ title: settings.language === "hi" ? "आपातकालीन सहायता" : "Emergency help" }} />
        <Stack.Screen name="screens/AboutFogShieldScreen" options={{ title: settings.language === "hi" ? "FogShield के बारे में" : "About FogShield" }} />
        <Stack.Screen name="screens/PlanJourneyScreen" options={{ title: settings.language === "hi" ? "यात्रा योजना" : "Plan journey" }} />
        <Stack.Screen name="screens/JourneyBriefScreen" options={{ title: settings.language === "hi" ? "यात्रा ब्रीफ" : "Journey brief" }} />
        <Stack.Screen name="screens/SavedJourneysScreen" options={{ title: settings.language === "hi" ? "सहेजी गई यात्राएं" : "Saved journeys" }} />
        <Stack.Screen name="screens/AssistantScreen" options={{ title: settings.language === "hi" ? "FogShield सहायक" : "FogShield assistant" }} />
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

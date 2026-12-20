import React from "react";
import { Tabs } from "expo-router";
import { ColorValue, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppSettings } from "../../src/context/AppSettingsContext";

function TabIcon({ glyph, focused, color }: { glyph: string; focused: boolean; color: ColorValue }) {
  return <Text style={{ fontSize: focused ? 20 : 18, color }}>{glyph}</Text>;
}

export default function TabsLayout() {
  const { colors, fontScale, settings } = useAppSettings();
  const insets = useSafeAreaInsets();
  const isHi = settings.language === "hi";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        headerStyle: { backgroundColor: colors.surfaceAlt },
        headerTintColor: colors.text,
        tabBarStyle: {
          backgroundColor: colors.surfaceAlt,
          borderTopColor: colors.border,
          height: 64 + insets.bottom + Math.max(0, (fontScale - 1) * 20),
          paddingBottom: Math.max(insets.bottom, 6),
          paddingTop: 5,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontWeight: "700", fontSize: Math.min(13, 11 * fontScale), lineHeight: 15 * fontScale },
        tabBarItemStyle: { minHeight: 52, paddingVertical: 2 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isHi ? "होम" : "Home",
          tabBarAccessibilityLabel: isHi ? "होम टैब" : "Home tab",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="⌂" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: isHi ? "मानचित्र" : "Map",
          tabBarAccessibilityLabel: isHi ? "मार्ग मानचित्र टैब" : "Highway map tab",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="⌖" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: isHi ? "यात्रा" : "Plan",
          tabBarAccessibilityLabel: isHi ? "यात्रा योजना टैब" : "Plan journey tab",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="✈" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: isHi ? "चेतावनी" : "Alerts",
          tabBarAccessibilityLabel: isHi ? "आधिकारिक चेतावनी टैब" : "Official alerts tab",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="⚠" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: isHi ? "सेटिंग्स" : "Settings",
          tabBarAccessibilityLabel: isHi ? "सेटिंग्स टैब" : "Settings tab",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="⚙" focused={focused} color={color} />,
        }}
      />
    </Tabs>
  );
}

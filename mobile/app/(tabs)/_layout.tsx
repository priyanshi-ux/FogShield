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
          height: 64 + insets.bottom + Math.max(0, (fontScale - 1) * 14),
          paddingBottom: Math.max(insets.bottom, 6),
          paddingTop: 5,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontWeight: "700", fontSize: 11 * fontScale, lineHeight: 14 * fontScale },
        tabBarItemStyle: { minHeight: 50, paddingVertical: 1 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isHi ? "होम" : "Home",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="⌂" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: isHi ? "मानचित्र" : "Map",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="⌖" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: isHi ? "यात्रा" : "Plan",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="✈" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: isHi ? "चेतावनी" : "Alerts",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="⚠" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: isHi ? "सेटिंग्स" : "Settings",
          tabBarIcon: ({ focused, color }) => <TabIcon glyph="⚙" focused={focused} color={color} />,
        }}
      />
    </Tabs>
  );
}

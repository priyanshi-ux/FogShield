import React from "react";
import { ScrollView, View, Text, TouchableOpacity, Linking, StyleSheet } from "react-native";
import { useAppSettings } from "../../src/context/AppSettingsContext";

const HELPLINES = [
  { name: "National Emergency (Police / Fire / Ambulance)", number: "112" },
  { name: "NHAI Highway Helpline", number: "1033" },
  { name: "Ambulance", number: "108" },
  { name: "UP Police Helpline", number: "112" },
];

export function EmergencyInfoScreen() {
  const { colors, fontScale, settings } = useAppSettings();
  const isHi = settings.language === "hi";

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "आपातकालीन सहायता एवं सुरक्षा" : "Emergency Helplines & Fog Safety"}
      </Text>
      {HELPLINES.map((h) => (
        <TouchableOpacity
          key={h.name}
          accessibilityRole="button"
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => void Linking.openURL(`tel:${h.number}`)}
        >
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 * fontScale }}>{h.name}</Text>
          <Text style={{ color: colors.danger, fontWeight: "900", fontSize: 18 * fontScale, marginTop: 4 }}>
            {h.number}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 12 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
});

export default EmergencyInfoScreen;

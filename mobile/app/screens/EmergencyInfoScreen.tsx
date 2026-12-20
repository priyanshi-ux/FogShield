import React from "react";
import { Alert, ScrollView, View, Text, TouchableOpacity, Linking, StyleSheet } from "react-native";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const HELPLINES = [
  { name: "National Emergency (Police / Fire / Ambulance)", hi: "राष्ट्रीय आपातकालीन सेवा (पुलिस / अग्निशमन / एम्बुलेंस)", number: "112" },
  { name: "NHAI Highway Helpline", hi: "NHAI राजमार्ग हेल्पलाइन", number: "1033" },
  { name: "Ambulance", hi: "एम्बुलेंस", number: "108" },
];

export function EmergencyInfoScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings } = useAppSettings();
  const isHi = settings.language === "hi";

  const confirmCall = (number: string) => {
    Alert.alert(
      isHi ? `नंबर ${number} पर कॉल करें?` : `Call ${number}?`,
      isHi ? "केवल वास्तविक आपात स्थिति में कॉल करें।" : "Call only for a genuine emergency.",
      [
        { text: isHi ? "रद्द करें" : "Cancel", style: "cancel" },
        {
          text: isHi ? "कॉल करें" : "Call",
          onPress: () => {
            void Linking.openURL(`tel:${number}`).catch(() =>
              Alert.alert(isHi ? "कॉल उपलब्ध नहीं" : "Calling unavailable", isHi ? "इस डिवाइस से कॉल शुरू नहीं हो सका।" : "A call could not be started from this device.")
            );
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 16) }}>
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "आपातकालीन सहायता एवं सुरक्षा" : "Emergency Helplines & Fog Safety"}
      </Text>
      <View style={[styles.safetyCard, { backgroundColor: colors.surface, borderColor: colors.warning }]}>
        <Text style={{ color: colors.warning, fontWeight: "800", fontSize: 13 * fontScale }}>
          {isHi ? "कोहरे में सुरक्षा" : "Fog safety"}
        </Text>
        <Text style={{ color: colors.text, fontSize: 12 * fontScale, lineHeight: 18, marginTop: 5 }}>
          {isHi
            ? "दृश्यता बहुत कम हो तो सुरक्षित स्थान पर रुकें। सड़क पर अचानक न रुकें और आधिकारिक निर्देशों का पालन करें।"
            : "If visibility is very poor, stop at a safe place. Do not stop suddenly in a traffic lane and follow official instructions."}
        </Text>
      </View>
      {HELPLINES.map((h) => (
        <TouchableOpacity
          key={h.name}
          accessibilityRole="button"
          accessibilityLabel={`${isHi ? h.hi : h.name}, ${h.number}`}
          accessibilityHint={isHi ? "कॉल की पुष्टि करने का संवाद खुलेगा" : "Opens a confirmation before calling"}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => confirmCall(h.number)}
        >
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 * fontScale }}>{isHi ? h.hi : h.name}</Text>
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
  safetyCard: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
});

export default EmergencyInfoScreen;

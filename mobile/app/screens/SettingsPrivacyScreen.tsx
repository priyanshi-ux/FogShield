import React, { useState } from "react";
import { ScrollView, View, Text, TextInput, Switch, TouchableOpacity, StyleSheet } from "react-native";
import { BACKEND_PRESETS } from "../../src/services/api";
import { useAppSettings } from "../../src/context/AppSettingsContext";

export function SettingsPrivacyScreen() {
  const { colors, fontScale, settings, persistenceStatus, endpointKind, updateSettings, updateBackendUrl, clearLocalCacheAndData } = useAppSettings();
  const isHi = settings.language === "hi";
  const [urlInput, setUrlInput] = useState(settings.backendUrl);
  const [msg, setMsg] = useState<string | null>(null);

  const onSaveUrl = async () => {
    const res = await updateBackendUrl(urlInput);
    setMsg(res.ok ? (isHi ? "बैकएंड URL सहेजा गया।" : "Backend URL saved.") : res.error || "Invalid URL");
  };

  const onClear = async () => {
    const res = await clearLocalCacheAndData();
    setMsg(res.ok ? (isHi ? "स्थानीय SQLite कैश साफ किया गया।" : "Cleared local SQLite cache & journeys.") : res.error || "Clear failed");
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "सेटिंग्स एवं गोपनीयता" : "Settings & Privacy"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginBottom: 12 }}>
        {persistenceStatus} • {endpointKind}
      </Text>

      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{isHi ? "ऑफ़लाइन-ओनली मोड" : "Offline-Only Mode"}</Text>
        <Switch value={settings.offlineOnlyMode} onValueChange={(v) => void updateSettings({ offlineOnlyMode: v })} />
      </View>

      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{isHi ? "बड़ा टेक्स्ट (Large Text)" : "Large Text"}</Text>
        <Switch value={settings.largeText} onValueChange={(v) => void updateSettings({ largeText: v })} />
      </View>

      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{isHi ? "TTS आवाज़ अनुमति" : "TTS Speech Consent"}</Text>
        <Switch value={settings.speechPermissionOptIn} onValueChange={(v) => void updateSettings({ speechPermissionOptIn: v })} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 8 }}>{isHi ? "भाषा / थीम" : "Language / Theme"}</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <TouchableOpacity style={[styles.chip, { borderColor: colors.accent }]} onPress={() => void updateSettings({ language: "en" })}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>English</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.chip, { borderColor: colors.accent }]} onPress={() => void updateSettings({ language: "hi" })}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>हिंदी</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, { borderColor: colors.border }]}
            onPress={() => void updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" })}
          >
            <Text style={{ color: colors.text, fontWeight: "700" }}>{settings.theme === "dark" ? "Light Theme" : "Dark Theme"}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 6 }}>{isHi ? "बैकएंड URL" : "Backend URL"}</Text>
        <TextInput
          accessibilityLabel="Backend URL"
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
          value={urlInput}
          onChangeText={setUrlInput}
          autoCapitalize="none"
        />
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <TouchableOpacity onPress={() => setUrlInput(BACKEND_PRESETS.androidEmulator)}>
            <Text style={{ color: colors.accent, fontSize: 11 }}>Emulator</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setUrlInput(BACKEND_PRESETS.localhost)}>
            <Text style={{ color: colors.accent, fontSize: 11 }}>Localhost</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={[styles.btn, { backgroundColor: colors.accent }]} onPress={() => void onSaveUrl()}>
          <Text style={{ color: colors.onAccent, fontWeight: "800" }}>{isHi ? "URL सहेजें" : "Save Backend URL"}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={[styles.btn, { backgroundColor: colors.danger }]} onPress={() => void onClear()}>
        <Text style={{ color: "#FFFFFF", fontWeight: "800" }}>
          {isHi ? "सभी निजी यात्राएं व कैश हटाएं" : "Clear All Local SQLite Cache & Journeys"}
        </Text>
      </TouchableOpacity>

      {msg ? <Text style={{ color: colors.success, marginTop: 10 }}>{msg}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 4 },
  row: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  chip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, marginBottom: 8 },
  btn: { padding: 13, borderRadius: 10, alignItems: "center" },
});

export default SettingsPrivacyScreen;

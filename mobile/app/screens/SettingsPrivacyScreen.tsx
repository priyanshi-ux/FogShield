import React, { useState } from "react";
import { Alert, ScrollView, View, Text, TextInput, Switch, TouchableOpacity, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BACKEND_PRESETS } from "../../src/services/api";
import { useAppSettings } from "../../src/context/AppSettingsContext";

export function SettingsPrivacyScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, persistenceStatus, endpointKind, updateSettings, updateBackendUrl, clearLocalCacheAndData } = useAppSettings();
  const isHi = settings.language === "hi";
  const [urlInput, setUrlInput] = useState(settings.backendUrl);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgTone, setMsgTone] = useState<"success" | "danger">("success");
  const [showDeveloperTools, setShowDeveloperTools] = useState(false);

  const updateSetting = async (patch: Parameters<typeof updateSettings>[0]) => {
    try {
      await updateSettings(patch);
    } catch {
      setMsgTone("danger");
      setMsg(isHi ? "सेटिंग सहेजी नहीं जा सकी। फिर प्रयास करें।" : "Could not save this setting. Please try again.");
    }
  };

  const onSaveUrl = async () => {
    const res = await updateBackendUrl(urlInput);
    setMsgTone(res.ok ? "success" : "danger");
    setMsg(res.ok ? (isHi ? "बैकएंड URL सहेजा गया।" : "Backend URL saved.") : res.error || "Invalid URL");
  };

  const onClearConfirmed = async () => {
    const res = await clearLocalCacheAndData();
    setMsgTone(res.ok ? "success" : "danger");
    setMsg(res.ok ? (isHi ? "स्थानीय SQLite कैश साफ किया गया।" : "Cleared local SQLite cache & journeys.") : res.error || "Clear failed");
  };

  const onClear = () => {
    Alert.alert(
      isHi ? "स्थानीय डेटा हटाएं?" : "Clear local data?",
      isHi
        ? "यह सहेजी गई यात्राएं और ऑफ़लाइन कैश हटाएगा। यह कार्रवाई वापस नहीं की जा सकती।"
        : "This removes saved journeys and offline cache from this device. This cannot be undone.",
      [
        { text: isHi ? "रद्द करें" : "Cancel", style: "cancel" },
        { text: isHi ? "हटाएं" : "Clear data", style: "destructive", onPress: () => void onClearConfirmed() },
      ]
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: Math.max(16, insets.top), paddingBottom: Math.max(24, insets.bottom + 16) }}
    >
      <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
        {isHi ? "सेटिंग्स एवं गोपनीयता" : "Settings & Privacy"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginBottom: 12 }}>
        {persistenceStatus} • {endpointKind}
      </Text>

      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{isHi ? "ऑफ़लाइन-ओनली मोड" : "Offline-Only Mode"}</Text>
        <Switch accessibilityLabel={isHi ? "ऑफ़लाइन-ओनली मोड" : "Offline-Only Mode"} value={settings.offlineOnlyMode} onValueChange={(v) => void updateSetting({ offlineOnlyMode: v })} />
      </View>

      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{isHi ? "बड़ा टेक्स्ट (Large Text)" : "Large Text"}</Text>
        <Switch accessibilityLabel={isHi ? "बड़ा टेक्स्ट" : "Large Text"} value={settings.largeText} onValueChange={(v) => void updateSetting({ largeText: v })} />
      </View>

      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{isHi ? "TTS आवाज़ अनुमति" : "TTS Speech Consent"}</Text>
        <Switch accessibilityLabel={isHi ? "TTS आवाज़ अनुमति" : "TTS Speech Consent"} value={settings.speechPermissionOptIn} onValueChange={(v) => void updateSetting({ speechPermissionOptIn: v })} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 8 }}>{isHi ? "भाषा / थीम" : "Language / Theme"}</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: settings.language === "en" }} style={[styles.chip, { borderColor: colors.accent, backgroundColor: settings.language === "en" ? colors.surfaceAlt : "transparent" }]} onPress={() => void updateSetting({ language: "en" })}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>English</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: settings.language === "hi" }} style={[styles.chip, { borderColor: colors.accent, backgroundColor: settings.language === "hi" ? colors.surfaceAlt : "transparent" }]} onPress={() => void updateSetting({ language: "hi" })}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>हिंदी</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, { borderColor: colors.border }]}
            accessibilityRole="button"
            accessibilityLabel={isHi ? "थीम बदलें" : "Toggle theme"}
            onPress={() => void updateSetting({ theme: settings.theme === "dark" ? "light" : "dark" })}
          >
            <Text style={{ color: colors.text, fontWeight: "700" }}>{settings.theme === "dark" ? "Light Theme" : "Dark Theme"}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: showDeveloperTools }}
        style={[styles.devToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={() => setShowDeveloperTools((visible) => !visible)}
      >
        <Text style={{ color: colors.text, fontWeight: "700" }}>
          {isHi ? "डेवलपर कनेक्शन सेटिंग्स" : "Developer connection settings"}
        </Text>
        <Text style={{ color: colors.accent }}>{showDeveloperTools ? "−" : "+"}</Text>
      </TouchableOpacity>

      {showDeveloperTools ? (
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
          <TouchableOpacity accessibilityRole="button" onPress={() => setUrlInput(BACKEND_PRESETS.androidEmulator)}>
            <Text style={{ color: colors.accent, fontSize: 11 }}>Emulator</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={() => setUrlInput(BACKEND_PRESETS.localhost)}>
            <Text style={{ color: colors.accent, fontSize: 11 }}>Localhost</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={[styles.btn, { backgroundColor: colors.accent }]} onPress={() => void onSaveUrl()}>
          <Text style={{ color: colors.onAccent, fontWeight: "800" }}>{isHi ? "URL सहेजें" : "Save Backend URL"}</Text>
        </TouchableOpacity>
      </View>
      ) : null}

      <TouchableOpacity style={[styles.btn, { backgroundColor: colors.danger }]} onPress={() => void onClear()}>
        <Text style={{ color: "#FFFFFF", fontWeight: "800" }}>
          {isHi ? "सभी निजी यात्राएं व कैश हटाएं" : "Clear All Local SQLite Cache & Journeys"}
        </Text>
      </TouchableOpacity>

      {msg ? <Text accessibilityLiveRegion="polite" style={{ color: msgTone === "success" ? colors.success : colors.danger, marginTop: 10 }}>{msg}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800", marginBottom: 4 },
  row: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  devToggle: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, marginBottom: 8 },
  btn: { padding: 13, borderRadius: 10, alignItems: "center" },
});

export default SettingsPrivacyScreen;

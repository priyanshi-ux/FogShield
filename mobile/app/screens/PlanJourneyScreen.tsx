import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import { createJourneyBrief, getApiErrorMessage, isOfflineOnlyError, isSettingsNotHydratedError } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";

const VEHICLES = [
  { key: "passenger_car", en: "Car", hi: "कार" },
  { key: "bus", en: "Bus", hi: "बस" },
  { key: "commercial_truck", en: "Truck", hi: "ट्रक" },
  { key: "two_wheeler", en: "Two-wheeler", hi: "दोपहिया" },
] as const;
const CITIES = [
  "Agra", "Ambala", "Bareilly", "Delhi", "Jaipur", "Kanpur", "Lucknow",
  "Mathura", "Meerut", "Noida", "Prayagraj", "Varanasi",
];
type CityField = "source" | "destination";
type PickerMode = "date" | "time";

const pad = (value: number) => String(value).padStart(2, "0");
const formatDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parseDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};
const todayLocal = () => formatDate(new Date());
const timeAsDate = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours || 0, minutes || 0, 0, 0);
  return date;
};

export function PlanJourneyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [source, setSource] = useState("Kanpur");
  const [destination, setDestination] = useState("Lucknow");
  const [travelDate, setTravelDate] = useState(todayLocal);
  const [departureTime, setDepartureTime] = useState("06:00");
  const [vehicle, setVehicle] = useState<string>("passenger_car");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeCityField, setActiveCityField] = useState<CityField | null>(null);
  const [pickerMode, setPickerMode] = useState<PickerMode | null>(null);
  const [iosPickerValue, setIosPickerValue] = useState(new Date());

  const updatePickerValue = (mode: PickerMode, value: Date) => {
    if (mode === "date") setTravelDate(formatDate(value));
    else setDepartureTime(`${pad(value.getHours())}:${pad(value.getMinutes())}`);
  };

  const openNativePicker = (mode: PickerMode) => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: mode === "date" ? parseDate(travelDate) : timeAsDate(departureTime),
        mode,
        display: mode === "date" ? "calendar" : "clock",
        minimumDate: mode === "date" ? parseDate(todayLocal()) : undefined,
        onChange: (_event, selectedDate) => {
          if (selectedDate) updatePickerValue(mode, selectedDate);
        },
      });
      return;
    }
    setIosPickerValue(mode === "date" ? parseDate(travelDate) : timeAsDate(departureTime));
    setPickerMode(mode);
  };

  const validate = (): string | null => {
    const src = source.trim();
    const dst = destination.trim();
    if (!CITIES.some((city) => city.toLowerCase() === src.toLowerCase())) {
      return isHi ? "सूची से समर्थित स्रोत शहर चुनें।" : "Choose a supported origin city from the suggestions.";
    }
    if (!CITIES.some((city) => city.toLowerCase() === dst.toLowerCase())) {
      return isHi ? "सूची से समर्थित गंतव्य शहर चुनें।" : "Choose a supported destination city from the suggestions.";
    }
    if (src.toLowerCase() === dst.toLowerCase()) {
      return isHi ? "स्रोत और गंतव्य अलग-अलग होने चाहिए।" : "Origin and destination must be different.";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate) || Number.isNaN(parseDate(travelDate).getTime()) || formatDate(parseDate(travelDate)) !== travelDate) {
      return isHi ? "कृपया मान्य यात्रा तिथि चुनें।" : "Choose a valid travel date.";
    }
    if (travelDate < todayLocal()) {
      return isHi ? "यात्रा तिथि आज या भविष्य की होनी चाहिए।" : "Travel date must be today or later.";
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(departureTime)) {
      return isHi ? "कृपया मान्य प्रस्थान समय चुनें।" : "Choose a valid departure time.";
    }
    return null;
  };

  const onGenerate = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!hydrated) {
      setError(isHi ? "सेटिंग्स लोड हो रही हैं, कृपया प्रतीक्षा करें।" : "Settings are still loading. Please retry in a moment.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const brief = await createJourneyBrief({
        source: source.trim(),
        destination: destination.trim(),
        travel_date: travelDate,
        departure_time: departureTime,
        vehicle_category: vehicle,
        language: settings.language,
      });
      await saveOfflineCacheAsync("active_journey_brief_v5", brief, 120, brief?.weather_forecasts?.origin?.observation_time);
      router.push("/screens/JourneyBriefScreen");
    } catch (e: unknown) {
      if (isOfflineOnlyError(e) || isSettingsNotHydratedError(e)) {
        const cached = await readOfflineCacheAsync<Record<string, unknown>>("active_journey_brief_v5");
        setError(
          cached?.data
            ? isHi
              ? `ऑफ़लाइन मोड सक्रिय है। अंतिम सहेजा गया ब्रीफ (${cached.sourceTimestampIso}) खोलें।`
              : `Offline mode is active. You can open the saved brief from ${cached.sourceTimestampIso}.`
            : getApiErrorMessage(e, settings.language)
        );
      } else {
        setError(getApiErrorMessage(e, settings.language));
      }
    } finally {
      setLoading(false);
    }
  };

  const renderCityField = (field: CityField, label: string, value: string, setValue: (text: string) => void) => {
    const hasExactMatch = CITIES.some((city) => city.toLowerCase() === value.trim().toLowerCase());
    const suggestions = activeCityField === field && value.trim() && !hasExactMatch
      ? CITIES.filter((city) => city.toLowerCase().includes(value.trim().toLowerCase())).slice(0, 5)
      : [];
    return (
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: colors.textMuted, fontSize: 12 * fontScale }]}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
          value={value}
          onChangeText={(text) => {
            setValue(text);
            setActiveCityField(field);
          }}
          onFocus={() => setActiveCityField(field)}
          onBlur={() => setTimeout(() => setActiveCityField((active) => active === field ? null : active), 120)}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
        />
        {suggestions.length > 0 ? (
          <View style={[styles.suggestionList, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {suggestions.map((city) => (
              <TouchableOpacity
                key={city}
                accessibilityRole="button"
                style={[styles.suggestion, { borderBottomColor: colors.border }]}
                onPress={() => {
                  setValue(city);
                  setActiveCityField(null);
                }}
              >
                <Text style={{ color: colors.text, fontSize: 13 * fontScale }}>{city}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: Math.max(16, insets.top), paddingBottom: Math.max(26, insets.bottom + 16) }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.text, fontSize: 22 * fontScale }]}>
        {isHi ? "यात्रा की योजना बनाएं" : "Plan your journey"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginBottom: 14 }}>
        {isHi ? "मार्ग और प्रस्थान का समय चुनें।" : "Choose your route and departure time."}
      </Text>

      {settings.offlineOnlyMode ? (
        <View style={[styles.banner, { backgroundColor: colors.surfaceAlt, borderColor: colors.warning }]}>
          <Text style={{ color: colors.warning, fontSize: 12 * fontScale, fontWeight: "700" }}>
            {isHi ? "ऑफ़लाइन मोड चालू है — लाइव डेटा अनुरोध नहीं होंगे।" : "Offline mode is on — live data requests are blocked."}
          </Text>
        </View>
      ) : null}

      {renderCityField("source", isHi ? "कहां से" : "From", source, setSource)}
      {renderCityField("destination", isHi ? "कहां तक" : "To", destination, setDestination)}

      <Text style={[styles.label, { color: colors.textMuted, fontSize: 12 * fontScale }]}>{isHi ? "यात्रा की तारीख" : "Travel date"}</Text>
      {Platform.OS === "web" ? (
        <TextInput
          accessibilityLabel={isHi ? "यात्रा की तारीख" : "Travel date"}
          style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
          value={travelDate}
          onChangeText={setTravelDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.textMuted}
        />
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.pickerButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => openNativePicker("date")}
        >
          <Text style={{ color: colors.text, fontSize: 14 * fontScale }}>{travelDate}</Text>
          <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "तारीख चुनें" : "Choose date"}</Text>
        </TouchableOpacity>
      )}

      <Text style={[styles.label, { color: colors.textMuted, fontSize: 12 * fontScale }]}>{isHi ? "प्रस्थान का समय" : "Departure time"}</Text>
      {Platform.OS === "web" ? (
        <TextInput
          accessibilityLabel={isHi ? "प्रस्थान का समय" : "Departure time"}
          style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
          value={departureTime}
          onChangeText={setDepartureTime}
          placeholder="HH:MM"
          placeholderTextColor={colors.textMuted}
        />
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.pickerButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => openNativePicker("time")}
        >
          <Text style={{ color: colors.text, fontSize: 14 * fontScale }}>{departureTime}</Text>
          <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "समय चुनें" : "Choose time"}</Text>
        </TouchableOpacity>
      )}

      <Text style={[styles.label, { color: colors.textMuted, fontSize: 12 * fontScale }]}>{isHi ? "वाहन" : "Vehicle"}</Text>
      <View style={styles.chips}>
        {VEHICLES.map((item) => {
          const active = vehicle === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, { borderColor: colors.accent, backgroundColor: active ? colors.accent : colors.surface }]}
              onPress={() => setVehicle(item.key)}
            >
              <Text style={{ color: active ? colors.onAccent : colors.text, fontWeight: "700", fontSize: 12 * fontScale }}>
                {isHi ? item.hi : item.en}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {error ? (
        <View style={[styles.errorBox, { borderColor: colors.danger, backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.danger, fontSize: 13 * fontScale, marginBottom: 8 }}>{error}</Text>
          {error.toLowerCase().includes("offline") || error.includes("ऑफ़लाइन") ? (
            <TouchableOpacity onPress={() => router.push("/screens/JourneyBriefScreen")}>
              <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 13 * fontScale }}>
                {isHi ? "सहेजा गया ब्रीफ खोलें" : "Open saved brief"}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.btn, { backgroundColor: colors.accent, opacity: loading ? 0.7 : 1 }]}
        onPress={() => void onGenerate()}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : (
          <Text style={[styles.btnText, { color: colors.onAccent }]}>{isHi ? "यात्रा ब्रीफ तैयार करें" : "Create journey brief"}</Text>
        )}
      </TouchableOpacity>

      {Platform.OS === "ios" ? (
        <Modal transparent animationType="fade" visible={pickerMode !== null} onRequestClose={() => setPickerMode(null)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.pickerModal, { backgroundColor: colors.surface }]}>
              <View style={styles.modalHeader}>
                <Text style={{ color: colors.text, fontWeight: "800" }}>
                  {pickerMode === "date" ? (isHi ? "तारीख चुनें" : "Select date") : (isHi ? "समय चुनें" : "Select time")}
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    if (pickerMode) updatePickerValue(pickerMode, iosPickerValue);
                    setPickerMode(null);
                  }}
                >
                  <Text style={{ color: colors.accent, fontWeight: "800" }}>{isHi ? "पूरा" : "Done"}</Text>
                </TouchableOpacity>
              </View>
              {pickerMode ? (
                <DateTimePicker
                  value={iosPickerValue}
                  mode={pickerMode}
                  display="spinner"
                  minimumDate={pickerMode === "date" ? parseDate(todayLocal()) : undefined}
                  onChange={(_event, selected) => {
                    if (selected) setIosPickerValue(selected);
                  }}
                  textColor={colors.text}
                />
              ) : null}
            </View>
          </View>
        </Modal>
      ) : null}
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "800" },
  fieldGroup: { marginBottom: 2 },
  label: { fontWeight: "600", marginBottom: 5, marginTop: 7 },
  banner: { borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 8 },
  suggestionList: { borderWidth: 1, borderRadius: 10, overflow: "hidden", marginTop: -7, marginBottom: 8 },
  suggestion: { paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerButton: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, marginBottom: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 2, marginBottom: 14 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  errorBox: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12 },
  btn: { padding: 14, borderRadius: 11, alignItems: "center" },
  btnText: { fontWeight: "800" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  pickerModal: { borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingTop: 14, paddingBottom: 24 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 18, paddingBottom: 6 },
});

export default PlanJourneyScreen;

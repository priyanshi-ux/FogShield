import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { fetchAccidents, getApiErrorMessage } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type MetricKey = "accidents" | "fatalities" | "injuries";
interface AccidentRow {
  year: string;
  accidents: string;
  fatalities: string;
  injuries: string;
  verification_status?: string;
  notes?: string;
  source_url?: string;
}
interface AccidentPayload {
  series?: AccidentRow[];
  missing_years?: string[];
  confidence?: {
    original_source?: string;
    is_demonstration?: boolean;
    data_availability?: string;
    uncertainty?: string;
  };
}

const METRICS: Array<{ key: MetricKey; en: string; hi: string }> = [
  { key: "accidents", en: "Accidents", hi: "दुर्घटनाएं" },
  { key: "fatalities", en: "Fatalities", hi: "मृत्यु" },
  { key: "injuries", en: "Injuries", hi: "घायल" },
];

const parseNumber = (value: string | undefined) => {
  if (!value?.trim()) return null;
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
};

const formatNumber = (value: number | null) =>
  value === null ? "—" : new Intl.NumberFormat("en-IN").format(value);

export function AccidentAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [payload, setPayload] = useState<AccidentPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState("all");
  const [metric, setMetric] = useState<MetricKey>("accidents");

  const load = async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAccidents();
      setPayload(res);
      await saveOfflineCacheAsync("accidents_v5", res, 1440);
    } catch (e: unknown) {
      const cached = await readOfflineCacheAsync<AccidentPayload>("accidents_v5");
      if (cached?.data) setPayload(cached.data);
      setError(getApiErrorMessage(e, settings.language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [hydrated, settings.offlineOnlyMode]);

  const rows = useMemo(() => {
    const list = Array.isArray(payload?.series) ? payload.series : [];
    return list.filter((row) => /^\d{4}$/.test(String(row.year)));
  }, [payload]);
  const filteredRows = selectedYear === "all" ? rows : rows.filter((row) => row.year === selectedYear);
  const yearsWithData = rows.filter((row) => METRICS.some((item) => parseNumber(row[item.key]) !== null)).length;
  const selected = rows.find((row) => row.year === selectedYear);
  const maxValue = Math.max(0, ...filteredRows.map((row) => parseNumber(row[metric]) ?? 0));

  const summaryMetrics = selected
    ? METRICS.map((item) => ({ ...item, value: parseNumber(selected[item.key]) }))
    : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 16) }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.accent} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heading}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text, fontSize: 21 * fontScale }]}>
            {isHi ? "दुर्घटना के रुझान" : "Accident trends"}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginTop: 3 }}>
            {isHi ? "MoRTH ऐतिहासिक श्रृंखला" : "MoRTH historical series"}
          </Text>
        </View>
        {loading ? <ActivityIndicator color={colors.accent} /> : null}
      </View>

      <View style={[styles.verificationNotice, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
        <Text style={{ color: colors.warning, fontSize: 12 * fontScale, fontWeight: "700" }}>
          {isHi ? "अपुष्ट / प्रारंभिक डेटा" : "Unverified / preliminary data"}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, lineHeight: 16, marginTop: 4 }}>
          {payload?.confidence?.uncertainty ||
            (isHi ? "आंकड़ों को आधिकारिक उपयोग से पहले सत्यापित करें।" : "Verify figures against original publications before relying on them.")}
        </Text>
      </View>

      {error ? (
        <View style={[styles.errorBox, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.warning, fontSize: 12 * fontScale, flex: 1 }}>{error}</Text>
          <TouchableOpacity onPress={() => void load()}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "फिर प्रयास" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {payload ? (
        <>
          <View style={styles.summaryRow}>
            {[
              { label: isHi ? "वर्ष" : "Years listed", value: rows.length },
              { label: isHi ? "आंकड़े वाले वर्ष" : "Years with figures", value: yearsWithData },
              { label: isHi ? "अनुपलब्ध वर्ष" : "Missing years", value: payload.missing_years?.length ?? 0 },
            ].map((item) => (
              <View key={item.label} style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale }}>{item.label}</Text>
                <Text style={{ color: colors.text, fontSize: 19 * fontScale, fontWeight: "800", marginTop: 3 }}>{item.value}</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
            {isHi ? "वर्ष चुनें" : "Choose a year"}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ selected: selectedYear === "all" }}
              style={[styles.chip, { borderColor: colors.accent, backgroundColor: selectedYear === "all" ? colors.accent : colors.surface }]}
              onPress={() => setSelectedYear("all")}
            >
              <Text style={{ color: selectedYear === "all" ? colors.onAccent : colors.text, fontSize: 11 * fontScale, fontWeight: "700" }}>
                {isHi ? "सभी वर्ष" : "All years"}
              </Text>
            </TouchableOpacity>
            {rows.map((row) => (
              <TouchableOpacity
                key={row.year}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedYear === row.year }}
                style={[styles.chip, { borderColor: colors.accent, backgroundColor: selectedYear === row.year ? colors.accent : colors.surface }]}
                onPress={() => setSelectedYear(row.year)}
              >
                <Text style={{ color: selectedYear === row.year ? colors.onAccent : colors.text, fontSize: 11 * fontScale, fontWeight: "700" }}>
                  {row.year}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={[styles.sectionTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
            {isHi ? "माप चुनें" : "Choose a measure"}
          </Text>
          <View style={styles.metricToggle}>
            {METRICS.map((item) => (
              <TouchableOpacity
                key={item.key}
                accessibilityRole="button"
                accessibilityState={{ selected: metric === item.key }}
                style={[
                  styles.metricButton,
                  { borderColor: colors.border, backgroundColor: metric === item.key ? colors.surfaceAlt : colors.surface },
                ]}
                onPress={() => setMetric(item.key)}
              >
                <Text style={{ color: metric === item.key ? colors.accent : colors.textMuted, fontWeight: "700", fontSize: 11 * fontScale }}>
                  {isHi ? item.hi : item.en}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 * fontScale }}>
              {selectedYear === "all" ? (isHi ? "साल-दर-साल" : "By year") : `${selectedYear}`}
              {" · "}{isHi ? METRICS.find((item) => item.key === metric)?.hi : METRICS.find((item) => item.key === metric)?.en}
            </Text>
            <Text
              accessibilityRole="summary"
              accessibilityLabel={isHi
                ? `बार चार्ट। अधिकतम ${formatNumber(maxValue)}। ${filteredRows.length} वर्ष दिखाए गए।`
                : `Bar chart. Maximum ${formatNumber(maxValue)}. ${filteredRows.length} years shown.`}
              style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 6 }}
            >
              {isHi ? `स्केल: 0 से ${formatNumber(maxValue)}` : `Scale: 0 to ${formatNumber(maxValue)}`}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.chartScroll}>
              {filteredRows.map((row) => {
                const value = parseNumber(row[metric]);
                const barHeight = value === null || maxValue === 0 ? 0 : Math.max(4, Math.round((value / maxValue) * 112));
                const active = selectedYear === row.year;
                return (
                  <TouchableOpacity
                    key={row.year}
                    accessibilityRole="button"
                    accessibilityLabel={`${row.year}: ${formatNumber(value)} ${metric}`}
                    onPress={() => setSelectedYear(row.year)}
                    style={styles.barColumn}
                  >
                    <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginBottom: 4 }}>{formatNumber(value)}</Text>
                    <View style={styles.barArea}>
                      {value === null ? (
                        <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale }}>{isHi ? "उपलब्ध नहीं" : "N/A"}</Text>
                      ) : (
                        <View style={{ width: 24, height: barHeight, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: active ? colors.accent : colors.accent + "99" }} />
                      )}
                    </View>
                    <Text style={{ color: active ? colors.accent : colors.textMuted, fontSize: 11 * fontScale, fontWeight: active ? "800" : "500" }}>
                      {row.year}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 10, lineHeight: 16 }}>
              {isHi ? "खाली मान चार्ट में नहीं दिखाए गए हैं।" : "Blank values are intentionally not plotted."}
            </Text>
          </View>

          <View style={[styles.statsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 * fontScale, marginBottom: 9 }}>
              {selected ? (isHi ? `${selected.year} के आंकड़े` : `${selected.year} figures`) : (isHi ? "सारांश" : "Summary")}
            </Text>
            {summaryMetrics.length ? summaryMetrics.map((item) => (
              <View key={item.key} style={[styles.statRow, { borderBottomColor: colors.border }]}>
                <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale }}>{isHi ? item.hi : item.en}</Text>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 * fontScale }}>{formatNumber(item.value)}</Text>
              </View>
            )) : (
              <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale }}>
                {isHi ? "वर्ष चुनें। खाली आंकड़ों का अनुमान नहीं लगाया गया है।" : "Select a year. Missing figures are not estimated."}
              </Text>
            )}
            {selected?.verification_status ? (
              <Text style={{ color: colors.warning, fontSize: 11 * fontScale, marginTop: 8 }}>
                {selected.verification_status.replace(/_/g, " ")}
              </Text>
            ) : null}
            {selected?.notes ? (
              <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, lineHeight: 16, marginTop: 6 }}>{selected.notes}</Text>
            ) : null}
          </View>

          <TouchableOpacity
            accessibilityRole="link"
            style={styles.source}
            onPress={() => void Linking.openURL("https://morth.nic.in/")}
          >
            <Text style={{ color: colors.accent, fontSize: 11 * fontScale, textDecorationLine: "underline" }}>
              {isHi ? "MoRTH स्रोत खोलें" : `Source: ${payload.confidence?.original_source || "MoRTH"}`}
            </Text>
          </TouchableOpacity>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  title: { fontWeight: "800" },
  verificationNotice: { borderWidth: 1, borderRadius: 12, padding: 11, marginBottom: 11 },
  errorBox: { borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 8 },
  summaryRow: { flexDirection: "row", gap: 7, marginBottom: 15 },
  summaryCard: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 10 },
  sectionTitle: { fontWeight: "700", marginBottom: 7 },
  chipRow: { gap: 7, paddingBottom: 12 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7 },
  metricToggle: { flexDirection: "row", gap: 6, marginBottom: 10 },
  metricButton: { flex: 1, borderWidth: 1, alignItems: "center", borderRadius: 9, paddingVertical: 8 },
  chartCard: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 10 },
  chartScroll: { alignItems: "flex-end", gap: 8, paddingTop: 12 },
  barColumn: { width: 54, alignItems: "center" },
  barArea: { height: 118, justifyContent: "flex-end", alignItems: "center", marginBottom: 6 },
  statsCard: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 6 },
  statRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  source: { alignSelf: "flex-start", marginTop: 8, paddingVertical: 5 },
});

export default AccidentAnalyticsScreen;

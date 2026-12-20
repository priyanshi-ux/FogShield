import MapView, { Callout, Marker } from "react-native-maps";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { RefreshControl } from "react-native";
import { WebView } from "react-native-webview";
import { fetchHighways, getApiErrorMessage, isOfflineOnlyError } from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface HighwayItem {
  id?: string | number;
  code?: string;
  lat?: number;
  lon?: number;
  name?: string;
  state?: string;
  corridor?: string;
  length_km?: number;
  fog_sensitivity?: string;
  verification_status?: string;
  coordinates_status?: string;
}

function buildOpenStreetMapHtml(items: HighwayItem[], isHi: boolean): string {
  const markerData = JSON.stringify(items).replace(/</g, "\\u003c");
  const mapLabel = isHi ? "राजमार्ग कॉरिडोर संदर्भ मानचित्र" : "Highway corridor reference map";

  return `<!DOCTYPE html>
<html lang="${isHi ? "hi" : "en"}">
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
      html, body, #map { width: 100%; height: 100%; margin: 0; background: #e2e8f0; }
      .corridor-marker { color: #082033; background: #cffafe; border: 2px solid #06b6d4; border-radius: 10px; padding: 3px 6px; font: 800 11px sans-serif; white-space: nowrap; }
      .leaflet-popup-content-wrapper { border-radius: 10px; }
    </style>
  </head>
  <body>
    <div id="map" role="application" aria-label="${mapLabel}"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      const map = L.map("map", { zoomControl: true }).setView([27.5, 79.5], 6);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
      }).addTo(map);
      const items = ${markerData};
      const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
      })[char]);
      const bounds = [];
      items.forEach((item, index) => {
        const lat = Number(item.lat);
        const lon = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        const title = item.name || item.corridor || item.code || "";
        const code = item.code || "R" + (index + 1);
        const icon = L.divIcon({
          className: "",
          html: '<span class="corridor-marker">' + escapeHtml(code) + "</span>",
          iconSize: [Math.max(34, code.length * 8 + 16), 28],
          iconAnchor: [17, 14]
        });
        L.marker([lat, lon], { icon }).addTo(map).bindPopup(
          "<strong>" + escapeHtml(title) + "</strong><br>" +
          escapeHtml(item.corridor || "") + "<br>" +
          escapeHtml((item.verification_status || "UNVERIFIED").replace(/_/g, " ")) + "<br>" +
          escapeHtml(${JSON.stringify(isHi ? "अनुमानित कॉरिडोर संदर्भ" : "Approximate corridor reference")})
        );
        bounds.push([lat, lon]);
      });
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [24, 24] });
      else if (bounds.length === 1) map.setView(bounds[0], 8);
    </script>
  </body>
</html>`;
}

export function HighwayMapScreen() {
  const insets = useSafeAreaInsets();
  const { colors, fontScale, settings, hydrated } = useAppSettings();
  const isHi = settings.language === "hi";
  const [items, setItems] = useState<HighwayItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cacheNote, setCacheNote] = useState("");

  const load = async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchHighways();
      const list = Array.isArray(res?.items) ? res.items : Array.isArray(res?.highways) ? res.highways : Array.isArray(res) ? res : [];
      setItems(list);
      setCacheNote(isHi ? "تाज़ा कॉरिडोर डेटा" : "Current corridor metadata");
      await saveOfflineCacheAsync("highways_v5", list, 180);
    } catch (e: unknown) {
      const cached = await readOfflineCacheAsync<HighwayItem[]>("highways_v5");
      if (cached?.data?.length) {
        setItems(cached.data);
        setCacheNote(`${isHi ? "सहेजा गया डेटा" : "Saved data"} • ${cached.sourceTimestampIso}`);
        if (!isOfflineOnlyError(e)) setError(getApiErrorMessage(e, settings.language));
      } else {
        setError(getApiErrorMessage(e, settings.language));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [hydrated, settings.offlineOnlyMode]);

  const mappedItems = items.filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon));
  const latitudes = mappedItems.map((item) => Number(item.lat));
  const longitudes = mappedItems.map((item) => Number(item.lon));
  const initialRegion = mappedItems.length
    ? {
        latitude: (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
        longitude: (Math.min(...longitudes) + Math.max(...longitudes)) / 2,
        latitudeDelta: Math.max(0.5, Math.max(...latitudes) - Math.min(...latitudes) + 0.6),
        longitudeDelta: Math.max(0.5, Math.max(...longitudes) - Math.min(...longitudes) + 0.6),
      }
    : { latitude: 27.5, longitude: 79.5, latitudeDelta: 5, longitudeDelta: 7 };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: Math.max(16, insets.top), paddingBottom: Math.max(24, insets.bottom + 16) }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.accent} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heading}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text, fontSize: 20 * fontScale }]}>
            {isHi ? "मार्ग कॉरिडोर" : "Highway corridors"}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 3 }}>{cacheNote}</Text>
        </View>
        {loading ? <ActivityIndicator color={colors.accent} /> : null}
      </View>

      {error ? (
        <View style={[styles.notice, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.warning, flex: 1, fontSize: 12 * fontScale }}>{error}</Text>
          <TouchableOpacity onPress={() => void load()}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "फिर प्रयास" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {mappedItems.length > 0 ? (
        Platform.OS === "android" ? (
          <WebView
            style={styles.map}
            source={{ html: buildOpenStreetMapHtml(mappedItems, isHi) }}
            javaScriptEnabled
            domStorageEnabled
            scrollEnabled={false}
            accessibilityLabel={isHi ? "राजमार्ग कॉरिडोर संदर्भ मानचित्र" : "Highway corridor reference map"}
          />
        ) : (
          <MapView
            style={styles.map}
            initialRegion={initialRegion}
            mapType="standard"
            accessibilityLabel={isHi ? "राजमार्ग कॉरिडोर संदर्भ मानचित्र" : "Highway corridor reference map"}
          >
            {mappedItems.map((item, index) => (
              <Marker
                key={String(item.id ?? item.code ?? index)}
                coordinate={{ latitude: item.lat as number, longitude: item.lon as number }}
                title={item.name || item.corridor || item.code}
                description={`${item.corridor || ""} • ${item.verification_status || "UNVERIFIED"}`}
                tracksViewChanges={false}
              >
                <View style={[styles.markerLabel, { backgroundColor: colors.surfaceAlt, borderColor: colors.accent }]}>
                  <Text style={{ color: colors.text, fontSize: 11 * fontScale, fontWeight: "800" }}>{item.code || `R${index + 1}`}</Text>
                </View>
                <Callout tooltip>
                  <View style={[styles.callout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13 * fontScale }}>{item.name || item.code}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 3 }}>{item.corridor}</Text>
                    <Text style={{ color: colors.accent, fontSize: 11 * fontScale, marginTop: 5 }}>
                      {item.verification_status?.replace(/_/g, " ") || "UNVERIFIED METADATA"}
                    </Text>
                    <Text style={{ color: colors.warning, fontSize: 11 * fontScale, marginTop: 3 }}>
                      {isHi ? "अनुमानित कॉरिडोर संदर्भ" : "Approximate corridor reference"}
                    </Text>
                  </View>
                </Callout>
              </Marker>
            ))}
          </MapView>
        )
      ) : null}
      {!loading && !error && items.length > 0 && mappedItems.length === 0 ? (
        <View style={[styles.disclaimer, { backgroundColor: colors.surfaceAlt }]}>
          <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale }}>
            {isHi ? "इस सूची में मानचित्र पर दिखाने योग्य स्थान नहीं हैं।" : "No mapped coordinates are available for these corridor records."}
          </Text>
        </View>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <View style={[styles.disclaimer, { backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale }}>
            {isHi ? "अभी कोई कॉरिडोर डेटा उपलब्ध नहीं है।" : "No highway corridor data is available right now."}
          </Text>
        </View>
      ) : null}

      <View style={[styles.disclaimer, { backgroundColor: colors.surfaceAlt }]}>
        <Text style={{ color: colors.warning, fontSize: 11 * fontScale, lineHeight: 16 }}>
          {isHi
            ? "मानचित्र OpenStreetMap से लोड होता है; इंटरनेट आवश्यक है। बिंदु अनुमानित कॉरिडोर संदर्भ हैं—दुर्घटना हॉटस्पॉट या लाइव नेविगेशन नहीं।"
            : "Map tiles load from OpenStreetMap and require internet. Markers are approximate corridor references—not accident hotspots or live navigation."}
        </Text>
      </View>

      {items.map((item, index) => (
        <View key={String(item.id ?? item.code ?? index)} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeading}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 * fontScale, flex: 1 }}>
              {item.name || item.corridor || `${isHi ? "कॉरिडोर" : "Corridor"} ${index + 1}`}
            </Text>
            {item.code ? <Text style={{ color: colors.accent, fontSize: 11 * fontScale, fontWeight: "800" }}>{item.code}</Text> : null}
          </View>
          {item.corridor ? <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginTop: 3 }}>{item.corridor}</Text> : null}
          <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 7 }}>
            {[item.state, item.length_km ? `${item.length_km} km` : null].filter(Boolean).join(" • ")}
          </Text>
          {item.fog_sensitivity ? (
            <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 4 }}>
              {isHi ? "ऐतिहासिक कोहरा संवेदनशीलता" : "Historical fog sensitivity"}: {item.fog_sensitivity.toLowerCase()}
            </Text>
          ) : null}
          <Text style={{ color: colors.success, fontSize: 11 * fontScale, marginTop: 5 }}>
            {isHi ? "मेटाडेटा" : "Metadata"}: {(item.verification_status || "UNVERIFIED").replace(/_/g, " ")}
          </Text>
          {item.coordinates_status ? (
            <Text style={{ color: colors.warning, fontSize: 11 * fontScale, marginTop: 3 }}>
              {item.coordinates_status.replace(/_/g, " ").toLowerCase()}
            </Text>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  title: { fontWeight: "800" },
  notice: { borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 8 },
  map: { height: 260, width: "100%", marginBottom: 10, borderRadius: 14 },
  markerLabel: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 3 },
  callout: { borderWidth: 1, borderRadius: 10, padding: 10, minWidth: 180, maxWidth: 230 },
  disclaimer: { padding: 10, borderRadius: 10, marginBottom: 10 },
  card: { borderWidth: 1, borderRadius: 12, padding: 13, marginBottom: 8 },
  cardHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
});

export default HighwayMapScreen;

import ast
import json
import runpy
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class FogShieldV5Phase2Tests(unittest.TestCase):
    def test_expo_sdk_58_and_maps_dependency(self):
        pkg = json.loads((ROOT / "mobile/package.json").read_text(encoding="utf-8"))
        deps = pkg.get("dependencies", {})
        self.assertIn("expo", deps)
        self.assertIn("react-native-maps", deps)
        self.assertIn("58", deps["expo"])
        self.assertTrue((ROOT / "mobile/tsconfig.json").exists())

    def test_all_16_screens_exist_and_are_wired(self):
        expected = [
            "SplashScreen.tsx", "OnboardingScreen.tsx", "HomeDashboardScreen.tsx",
            "PlanJourneyScreen.tsx", "JourneyBriefScreen.tsx", "HighwayMapScreen.tsx",
            "OfficialAlertsScreen.tsx", "AssistantScreen.tsx", "AccidentAnalyticsScreen.tsx",
            "FogShieldReplayScreen.tsx", "ForecastReliabilityScreen.tsx", "SavedJourneysScreen.tsx",
            "EmergencyInfoScreen.tsx", "CompetitorComparisonScreen.tsx", "SettingsPrivacyScreen.tsx",
            "AboutFogShieldScreen.tsx",
        ]
        screens_dir = ROOT / "mobile/app/screens"
        actual = sorted(p.name for p in screens_dir.glob("*.tsx"))
        self.assertEqual(actual, sorted(expected))
        layout_src = (ROOT / "mobile/app/_layout.tsx").read_text(encoding="utf-8")
        for name in expected:
            self.assertIn(name[:-4], layout_src)

    def test_no_obsolete_global_journey_calls_in_api_ts(self):
        api_src = (ROOT / "mobile/src/services/api.ts").read_text(encoding="utf-8")
        self.assertNotIn("fetchWithTimeout(`${runtimeApiBaseUrl}/api/journeys`", api_src)
        self.assertNotIn("listSavedJourneys", api_src)
        self.assertNotIn("deleteSavedJourney", api_src)

    def test_offline_cache_has_local_journey_sqlite_crud(self):
        cache_src = (ROOT / "mobile/src/services/offlineCache.ts").read_text(encoding="utf-8")
        for sym in ["saveLocalJourneyAsync", "listLocalJourneysAsync", "deleteLocalJourneyAsync", "local_saved_journeys"]:
            self.assertIn(sym, cache_src)

    def test_settings_context_supports_theme_language_large_text_and_url(self):
        ctx_src = (ROOT / "mobile/src/context/AppSettingsContext.tsx").read_text(encoding="utf-8")
        for sym in ["language", "theme", "largeText", "offlineOnlyMode", "updateBackendUrl", "LIGHT_THEME", "DARK_THEME"]:
            self.assertIn(sym, ctx_src)

    def test_ml_pipeline_uses_context_managed_csv_open(self):
        src = (ROOT / "ml/pipeline.py").read_text(encoding="utf-8")
        self.assertIn("with csv_path.open(", src)
        mod = runpy.run_path(str(ROOT / "ml/pipeline.py"))
        res = mod["check_dataset_compatibility"]()
        self.assertFalse(res["compatible"])
        self.assertEqual(res["ml_training_status"], "BLOCKED_BY_DATA_AVAILABILITY")

    def test_python_files_parse_cleanly(self):
        for py in ROOT.rglob("*.py"):
            ast.parse(py.read_text(encoding="utf-8"))

if __name__ == "__main__":
    unittest.main()

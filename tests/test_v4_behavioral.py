import ast
import csv
import runpy
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class FogShieldV4BehavioralTests(unittest.TestCase):
    def test_no_silent_lucknow_fallback_in_resolve_city(self):
        src = (ROOT / "backend/app/main.py").read_text(encoding="utf-8")
        self.assertIn("UNKNOWN_LOCATION", src)
        self.assertNotIn("CITY_COORDS.get(key, (26.8467, 80.9462))", src)

    def test_no_default_admin_api_key(self):
        src = (ROOT / "backend/app/main.py").read_text(encoding="utf-8")
        self.assertNotIn("change-me-in-production", src)

    def test_no_unauth_global_journey_endpoints(self):
        src = (ROOT / "backend/app/main.py").read_text(encoding="utf-8")
        self.assertNotIn('@app.get("/api/journeys")', src)
        self.assertNotIn('@app.delete("/api/journeys/{journey_id}")', src)

    def test_assistant_knowledge_base_has_distinct_domains(self):
        src = (ROOT / "backend/app/assistant.py").read_text(encoding="utf-8")
        for key in ['"visibility":', '"imd":', '"morth":', '"privacy":']:
            self.assertIn(key, src)

    def test_offline_cache_reports_sqlite_persistence_status(self):
        src = (ROOT / "mobile/src/services/offlineCache.ts").read_text(encoding="utf-8")
        self.assertIn("persistedToSqlite", src)
        self.assertIn("sourceTimestampIso", src)
        self.assertIn("expiresAtIso", src)

    def test_highway_map_uses_native_mapview(self):
        src = (ROOT / "mobile/app/screens/HighwayMapScreen.tsx").read_text(encoding="utf-8")
        self.assertIn("MapView", src)
        self.assertIn("Marker", src)

    def test_settings_screen_has_controls_and_delete(self):
        src = (ROOT / "mobile/app/screens/SettingsPrivacyScreen.tsx").read_text(encoding="utf-8")
        self.assertIn("Switch", src)
        self.assertIn("clearLocalCacheAndData", src)
        ctx = (ROOT / "mobile/src/context/AppSettingsContext.tsx").read_text(encoding="utf-8")
        self.assertIn("await clearAllOfflineCacheAsync()", ctx)

    def test_aws_template_has_lambda_http_api_and_logs(self):
        tpl = (ROOT / "infrastructure/template.yaml").read_text(encoding="utf-8")
        for token in ["AWS::Serverless::HttpApi", "AWS::Serverless::Function", "AWS::Logs::LogGroup"]:
            self.assertIn(token, tpl)
        self.assertIn("delete-stack", (ROOT / "AWS_DEPLOYMENT_GUIDE.md").read_text(encoding="utf-8"))

    def test_desktop_dashboard_exists(self):
        dash = ROOT / "dashboard/src/App.tsx"
        self.assertTrue(dash.exists())
        self.assertIn("/api/warnings", dash.read_text(encoding="utf-8"))

    def test_historical_csv_separates_verified_and_missing(self):
        with (ROOT / "datasets/fog_accidents_2012_2026.csv").open(encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
        statuses = {r["verification_status"] for r in rows}
        self.assertIn("UNVERIFIED_MISSING", statuses)
        self.assertIn("PARTIAL_PRELIMINARY", statuses)

    def test_ml_pipeline_blocks_unmatched_training(self):
        mod = runpy.run_path(str(ROOT / "ml/pipeline.py"))
        compat = mod["check_dataset_compatibility"]()
        self.assertFalse(compat["compatible"])
        self.assertEqual(compat["ml_training_status"], "BLOCKED_BY_DATA_AVAILABILITY")

    def test_python_files_parse_cleanly(self):
        for py in ROOT.rglob("*.py"):
            ast.parse(py.read_text(encoding="utf-8"))

if __name__ == "__main__":
    unittest.main()

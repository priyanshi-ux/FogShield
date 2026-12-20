import csv
import json
import os
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class FogShieldV3Tests(unittest.TestCase):
    def test_required_screens_implemented(self):
        screens_dir = ROOT / "mobile/app/screens"
        files = sorted(p.name for p in screens_dir.glob("*.tsx"))
        self.assertEqual(len(files), 16)
        for fn in files:
            content = (screens_dir / fn).read_text(encoding="utf-8")
            self.assertGreater(len(content), 400, f"{fn} looks too short")

    def test_api_client_has_required_exports(self):
        """
        Requirement migration (V5 privacy architecture):
        Server-side global journey endpoints (listSavedJourneys, deleteSavedJourney) were
        superseded by private local SQLite storage in offlineCache.ts.
        """
        api_ts = (ROOT / "mobile/src/services/api.ts").read_text(encoding="utf-8")
        for symbol in [
            "fetchCompetitors",
            "fetchHighways",
            "fetchWarnings",
            "fetchSources",
            "fetchEvaluation",
            "explainTopic",
        ]:
            self.assertIn(symbol, api_ts)

        offline_cache_ts = (ROOT / "mobile/src/services/offlineCache.ts").read_text(encoding="utf-8")
        for local_symbol in [
            "saveLocalJourneyAsync",
            "listLocalJourneysAsync",
            "deleteLocalJourneyAsync",
        ]:
            self.assertIn(local_symbol, offline_cache_ts)

    def test_offline_cache_uses_sqlite_and_expiry(self):
        cache_ts = (ROOT / "mobile/src/services/offlineCache.ts").read_text(encoding="utf-8")
        self.assertIn("expo-sqlite", cache_ts)
        self.assertIn("expires_at_iso", cache_ts)
        self.assertIn("deleteOfflineCacheAsync", cache_ts)

    def test_highways_have_coordinates(self):
        data = json.loads((ROOT / "datasets/highways_up_north.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(data), 9)
        for row in data:
            self.assertIn("lat", row)
            self.assertIn("lon", row)

    def test_csv_verification_states(self):
        with (ROOT / "datasets/fog_accidents_2012_2026.csv").open(encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 15)
        y2012 = [r for r in rows if r["year"] == "2012"][0]
        self.assertEqual(y2012["verification_status"], "UNVERIFIED_MISSING")

if __name__ == "__main__":
    unittest.main()

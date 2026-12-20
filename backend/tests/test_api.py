import unittest
from fastapi.testclient import TestClient
from app.main import app
from app.assistant import answer_topic
from unittest.mock import MagicMock, patch

class FogShieldApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health(self):
        r = self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")

    def test_accidents_preserves_missing_years(self):
        r = self.client.get("/api/accidents")
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertIn("2012", data["missing_years"])
        y2012 = [row for row in data["series"] if row["year"] == "2012"][0]
        self.assertEqual(y2012["accidents"].strip(), "")

    def test_warnings_distinguishes_official_vs_model(self):
        r = self.client.get("/api/warnings")
        self.assertEqual(r.status_code, 200)
        payload = r.json()
        self.assertEqual(payload["source_type"], "OFFICIAL_AUTHORITY_REFERENCE")
        self.assertFalse(payload["live_official_feed_connected"])

    def test_assistant_recognizes_hinglish_and_contextual_followups(self):
        first = answer_topic("Fog visibility kya hoti hai?", "en")
        self.assertEqual(first["domain"], "visibility")
        self.assertIn("Visibility tiers", first["explanation"])
        follow_up = answer_topic(
            "Can I rely on that?",
            "en",
            [{"question": "Explain visibility", "answer": first["explanation"], "domain": first["domain"]}],
        )
        self.assertEqual(follow_up["domain"], "visibility")
        self.assertIn("official road-closure", follow_up["explanation"])

    def test_replay_returns_case_studies_in_items(self):
        response = self.client.get("/api/replay")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["items"])
        self.assertIn("timeline", response.json()["items"][0])

    def test_assistant_endpoint_identifies_rule_based_responses(self):
        response = self.client.post(
            "/api/assistant/explain",
            json={"topic": "IMD warnings", "language": "hi", "conversation": []},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["response_mode"], "rule-based")
        self.assertTrue(response.json()["sources"])

    def test_assistant_can_use_optional_local_ollama_without_client_keys(self):
        response_body = MagicMock()
        response_body.__enter__.return_value.read.return_value = b'{"message":{"content":"Local grounded reply."}}'
        with patch("app.main.ASSISTANT_OLLAMA_URL", "http://127.0.0.1:11434/api/chat"), \
             patch("app.main.ASSISTANT_OLLAMA_MODEL", "test-model"), \
             patch("app.main.urllib.request.urlopen", return_value=response_body):
            response = self.client.post(
                "/api/assistant/explain",
                json={"topic": "visibility", "language": "en"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["response_mode"], "generated")
        self.assertEqual(response.json()["explanation"], "Local grounded reply.")

    def test_highway_markers_are_labeled_as_approximate_references(self):
        response = self.client.get("/api/highways")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["items"])
        self.assertEqual(
            response.json()["items"][0]["coordinates_status"],
            "APPROXIMATE_CORRIDOR_REFERENCE",
        )

    def test_journey_brief_hindi(self):
        r = self.client.post("/api/journey/brief", json={
            "source": "Kanpur",
            "destination": "Lucknow",
            "travel_date": "2026-12-21",
            "departure_time": "06:00",
            "vehicle_category": "passenger_car",
            "language": "hi",
        })
        self.assertEqual(r.status_code, 200)
        self.assertIn("weather_forecasts", r.json())

    def test_admin_import_requires_auth(self):
        payload = {"dataset_name": "test", "records_count": 1}
        with patch("app.main.ADMIN_API_KEY_CONFIGURED", False), patch("app.main.ADMIN_API_KEY", None):
            self.assertEqual(self.client.post("/api/admin/import", json=payload).status_code, 503)
        with patch("app.main.ADMIN_API_KEY_CONFIGURED", True), patch("app.main.ADMIN_API_KEY", "test-only-secret"):
            self.assertEqual(self.client.post("/api/admin/import", json=payload).status_code, 401)
            self.assertEqual(self.client.post("/api/admin/import", json=payload, headers={"X-Admin-Key": "wrong"}).status_code, 401)

if __name__ == "__main__":
    unittest.main()

import io, json, sys
import pytest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from fastapi.testclient import TestClient
from app import main

client = TestClient(main.app)

def fake(url, timeout=None):
    assert "timezone=Asia%2FKolkata" in url
    return io.BytesIO(json.dumps({"current": {"visibility": 9000, "time": "2026-12-22T10:00"},
        "hourly": {"time": ["2026-12-23T00:00"], "visibility": [100]}}).encode())

@pytest.fixture(autouse=True)
def _clear_cache():
    main._forecast_cache.clear()

def test_missing_slot_is_not_replaced(monkeypatch):
    monkeypatch.setattr(main.urllib.request, "urlopen", fake)
    for day in ("2026-12-23", "2027-03-01"):
        assert main._fetch_open_meteo(26.4, 80.3, day, "06:00")["visibility_m"] is None

def test_rate_limit_returns_429(monkeypatch):
    main._rate_buckets.clear()
    monkeypatch.setattr(main, "RATE_LIMIT_PER_MINUTE", 1)
    client.get("/api/health")
    assert client.get("/api/health").status_code == 429
    main._rate_buckets.clear()

def test_invalid_input_rejected():
    main._rate_buckets.clear()
    assert client.get("/api/weather/live?lat=999").status_code == 422
    body = {"source": "Kanpur", "destination": "Lucknow", "travel_date": "2026-13-40", "departure_time": "99:99"}
    assert client.post("/api/journey/brief", json=body).status_code == 422

def test_successful_forecast_is_cached(monkeypatch):
    calls = []
    def counting(url, timeout=None):
        calls.append(url)
        return fake(url, timeout)
    monkeypatch.setattr(main.urllib.request, "urlopen", counting)
    main._fetch_open_meteo(26.4499, 80.3319, "2026-12-23", "00:00")
    main._fetch_open_meteo(26.4499, 80.3319, "2026-12-23", "00:00")
    assert len(calls) == 1

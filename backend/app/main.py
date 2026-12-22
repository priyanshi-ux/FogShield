import csv
import json
import logging
import os
import time
import urllib.error
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from .assistant import ASSISTANT_KNOWLEDGE_BASE, answer_topic
from .confidence import build_confidence
from .models import AuditLog, Base, Highway
from .schemas import (
    AdminImportRequest,
    AssessmentRequest,
    AssistantExplainRequest,
    JourneyBriefRequest,
)

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./fogshield.db")
_CONFIGURED_ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "").strip()
ADMIN_API_KEY_CONFIGURED = bool(_CONFIGURED_ADMIN_API_KEY)
ADMIN_API_KEY = _CONFIGURED_ADMIN_API_KEY or None
RATE_LIMIT_PER_MINUTE = int(os.getenv("RATE_LIMIT_PER_MINUTE", "60"))
OPEN_METEO_TIMEOUT_SEC = float(os.getenv("OPEN_METEO_TIMEOUT_SEC", "6.0"))
ASSISTANT_OLLAMA_URL = os.getenv("FOGSHIELD_OLLAMA_URL", "").strip()
ASSISTANT_OLLAMA_MODEL = os.getenv("FOGSHIELD_OLLAMA_MODEL", "qwen2.5:3b").strip()
FOGSHIELD_CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FOGSHIELD_CORS_ORIGINS", "").split(",")
    if origin.strip()
]
logger = logging.getLogger(__name__)

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(bind=engine)

DATASETS_DIR = Path(__file__).resolve().parents[2] / "datasets"
_rate_buckets: Dict[str, List[float]] = defaultdict(list)

CITY_COORDS = {
    "kanpur": (26.4499, 80.3319),
    "lucknow": (26.8467, 80.9462),
    "delhi": (28.6139, 77.2090),
    "agra": (27.1767, 78.0081),
    "noida": (28.5355, 77.3910),
    "bareilly": (28.3670, 79.4304),
    "meerut": (28.9845, 77.7064),
    "ambala": (30.3782, 76.7767),
    "jaipur": (26.9124, 75.7873),
    "prayagraj": (25.4358, 81.8463),
    "varanasi": (25.3176, 82.9739),
    "mathura": (27.4924, 77.6737),
}

app = FastAPI(title="FogShield API", version="0.3.0-final")
app.add_middleware(
    CORSMiddleware,
    allow_origins=FOGSHIELD_CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Admin-Key"],
)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.middleware("http")
async def security_rate_limit_and_audit(request: Request, call_next):
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    bucket = [t for t in _rate_buckets[client_ip] if now - t < 60.0]
    if len(bucket) >= RATE_LIMIT_PER_MINUTE:
        return JSONResponse({"detail": "Rate limit exceeded"}, status_code=429, headers={"Retry-After": "60"})
    bucket.append(now)
    _rate_buckets[client_ip] = bucket

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    try:
        db = SessionLocal()
        db.add(AuditLog(
            endpoint=request.url.path,
            method=request.method,
            actor=client_ip,
            status_code=response.status_code,
        ))
        db.commit()
        db.close()
    except Exception:
        pass
    return response

def _seed_highways(db: Session):
    if db.query(Highway).count() > 0:
        return
    path = DATASETS_DIR / "highways_up_north.json"
    if path.exists():
        for item in json.loads(path.read_text(encoding="utf-8")):
            db.add(Highway(
                code=item["code"],
                name=item["name"],
                state=item["state"],
                corridor=item["corridor"],
                length_km=float(item["length_km"]),
                fog_sensitivity=item["fog_sensitivity"],
                lat=float(item.get("lat", 26.8467)),
                lon=float(item.get("lon", 80.9462)),
                verification_status=item.get("verification_status", "VERIFIED_METADATA"),
            ))
        db.commit()

def _confidence(
    source: str,
    availability: str,
    uncertainty: str,
    valid_hours: int = 3,
    model_version: Optional[str] = None,
    is_demo: bool = False,
) -> dict:
    return build_confidence(
        source=source,
        availability=availability,
        uncertainty=uncertainty,
        valid_hours=valid_hours,
        model_version=model_version,
        is_demo=is_demo,
    )

def _fetch_open_meteo_uncached(lat: float, lon: float, target_date: Optional[str] = None, departure_time: Optional[str] = None) -> Dict[str, Any]:
    fetched_at_iso = datetime.now(timezone.utc).isoformat()
    url = (
        f"https://api.open-meteo.com/v1/forecast?"
        f"latitude={lat}&longitude={lon}&current=temperature_2m,relative_humidity_2m,visibility,wind_speed_10m"
        f"&hourly=temperature_2m,relative_humidity_2m,visibility,wind_speed_10m"
        f"&timezone=Asia%2FKolkata&forecast_days=16"
    )
    try:
        with urllib.request.urlopen(url, timeout=OPEN_METEO_TIMEOUT_SEC) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        cur = payload.get("current", {})
        hourly = payload.get("hourly", {})
        times = hourly.get("time") or []
        selected_slot: Optional[Dict[str, Any]] = None
        if target_date and times:
            prefix = f"{target_date}T{departure_time[:2]}" if departure_time and len(departure_time) >= 2 else target_date
            idx = next((i for i, t in enumerate(times) if str(t).startswith(prefix)), None)
            if idx is not None:
                selected_slot = {
                    "slot_time": times[idx],
                    "temperature_c": (hourly.get("temperature_2m") or [None])[idx],
                    "humidity_pct": (hourly.get("relative_humidity_2m") or [None])[idx],
                    "visibility_m": (hourly.get("visibility") or [None])[idx],
                    "wind_speed_kmh": (hourly.get("wind_speed_10m") or [None])[idx],
                }
        if target_date:
            cur = {}
        obs_time = (selected_slot["slot_time"] if selected_slot else cur.get("time")) or None
        return {
            "live_telemetry_connected": True,
            "source_type": "NON_OFFICIAL_MODEL_FORECAST",
            "source": "Open-Meteo",
            "fetched_at_iso": fetched_at_iso,
            "observation_time": obs_time,
            "requested_date": target_date,
            "selected_hourly_forecast": selected_slot,
            "temperature_c": selected_slot["temperature_c"] if selected_slot else cur.get("temperature_2m"),
            "humidity_pct": selected_slot["humidity_pct"] if selected_slot else cur.get("relative_humidity_2m"),
            "visibility_m": selected_slot["visibility_m"] if selected_slot else cur.get("visibility"),
            "wind_speed_kmh": selected_slot["wind_speed_kmh"] if selected_slot else cur.get("wind_speed_10m"),
            "confidence": _confidence("Open-Meteo Forecast API", "LIVE_MODEL", "Model output; NOT an official IMD warning", valid_hours=1, is_demo=False),
        }
    except Exception as exc:
        logger.warning("Open-Meteo request failed: %s", exc)
        return {
            "live_telemetry_connected": False,
            "source_type": "UNAVAILABLE",
            "source": "Open-Meteo",
            "fetched_at_iso": fetched_at_iso,
            "observation_time": None,
            "requested_date": target_date,
            "error": "Weather provider unavailable",
            "confidence": _confidence("Open-Meteo (unreachable)", "UNAVAILABLE_LIVE", "Network/API unavailable; no synthetic weather generated", valid_hours=0, is_demo=True),
        }

def _resolve_city(name: str) -> Dict[str, Any]:
    cleaned = (name or "").strip()
    key = cleaned.lower().split(",")[0].strip()
    if key in CITY_COORDS:
        lat, lon = CITY_COORDS[key]
        return {"status": "RESOLVED", "city": key, "lat": lat, "lon": lon}
    return {
        "status": "UNKNOWN_LOCATION",
        "city": cleaned,
        "error": f"Unknown location '{cleaned}'. Supported cities: {', '.join(sorted(CITY_COORDS.keys()))}.",
    }

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "fogshield",
        "version": "0.3.0-final",
        "disclaimer": "Does not guarantee safe travel or prevent accidents.",
    }

@app.get("/api/highways")
def list_highways(db: Session = Depends(get_db)):
    _seed_highways(db)
    rows = db.query(Highway).all()
    return {
        "items": [
            {
                "id": r.id,
                "code": r.code,
                "name": r.name,
                "state": r.state,
                "corridor": r.corridor,
                "length_km": r.length_km,
                "fog_sensitivity": r.fog_sensitivity,
                "lat": r.lat,
                "lon": r.lon,
                "verification_status": r.verification_status,
                "coordinates_status": "APPROXIMATE_CORRIDOR_REFERENCE",
            }
            for r in rows
        ],
        "confidence": _confidence("Corridor Metadata Registry", "VERIFIED_METADATA", "Corridor coordinates are approximate markers; GIS boundaries pending", valid_hours=24, is_demo=False),
    }

@app.get("/api/weather")
def get_weather(corridor: str = "YEW", lat: float = Query(26.4499, ge=-90, le=90), lon: float = Query(80.3319, ge=-180, le=180), target_date: Optional[str] = None):
    live = _fetch_open_meteo(lat, lon, target_date=target_date)
    live["corridor"] = corridor
    return live

@app.get("/api/weather/live")
def get_live_weather(lat: float = Query(26.4499, ge=-90, le=90), lon: float = Query(80.3319, ge=-180, le=180), corridor: str = "Kanpur-Lucknow (NH-27)", target_date: Optional[str] = None):
    live = _fetch_open_meteo(lat, lon, target_date=target_date)
    live["corridor"] = corridor
    live["coordinates"] = {"lat": lat, "lon": lon}
    return live

@app.get("/api/warnings")
def get_warnings():
    return {
        "source_type": "OFFICIAL_AUTHORITY_REFERENCE",
        "live_official_feed_connected": False,
        "items": [],
        "official_portal": "https://mausam.imd.gov.in/",
        "nhai_portal": "https://nhai.gov.in/",
        "note": "No automated official IMD/NHAI warning feed is connected. Open-Meteo weather is NOT an official warning.",
        "confidence": _confidence("IMD Mausam (manual verification required)", "UNAVAILABLE_LIVE", "Direct authorized feed not attached", valid_hours=0, is_demo=False),
    }

@app.get("/api/accidents")
def get_accidents():
    csv_path = DATASETS_DIR / "fog_accidents_2012_2026.csv"
    rows: List[Dict[str, Any]] = []
    if csv_path.exists():
        with csv_path.open(encoding="utf-8") as f:
            for r in csv.DictReader(f):
                rows.append({k: (v.strip() if isinstance(v, str) else v) for k, v in r.items()})
    return {
        "series": rows,
        "missing_years": ["2012", "2013"],
        "confidence": _confidence("MoRTH Preliminary Research CSV", "PARTIAL_VERIFIED", "2012-2015 incomplete; 2025 fog subset unaudited; 2026 pending", valid_hours=168, is_demo=True),
    }

@app.get("/api/incidents")
def get_incidents():
    path = DATASETS_DIR / "incidents_verified.json"
    items = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    return {
        "items": items,
        "disclaimer": "Retrospective summaries only; FogShield does not claim prevention.",
        "confidence": _confidence("Public Reports & Archives", "PARTIAL", "Subject to reporting bias", valid_hours=168, is_demo=False),
    }

@app.get("/api/replay")
def get_replay_case_studies():
    path = DATASETS_DIR / "replay_case_studies.json"
    items = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    return {
        "items": items,
        "disclaimer": "Retrospective research replay only; does not claim crash prevention.",
        "confidence": _confidence("FogShield Historical Replay Registry", "PARTIAL_VERIFIED", "Qualitative timeline summaries from public reports", valid_hours=168, is_demo=True),
    }

@app.get("/api/data-quality")
def get_data_quality():
    path = DATASETS_DIR / "dataset_manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"datasets": []}
    return manifest

@app.get("/api/sources")
def get_sources():
    return {
        "sources": [
            {"name": "India Meteorological Department (Official Warnings)", "url": "https://mausam.imd.gov.in/", "type": "OFFICIAL"},
            {"name": "National Highways Authority of India (Official Highways)", "url": "https://nhai.gov.in/", "type": "OFFICIAL"},
            {"name": "Ministry of Road Transport and Highways (Crash Reports)", "url": "https://morth.nic.in/", "type": "OFFICIAL"},
            {"name": "iRAD / eDAR Portal", "url": "https://irad.parivahan.gov.in/", "type": "OFFICIAL"},
            {"name": "Open-Meteo (Model Weather Forecast Only)", "url": "https://open-meteo.com/", "type": "NON_OFFICIAL_MODEL"},
        ]
    }

@app.get("/api/competitors")
def get_competitors():
    path = DATASETS_DIR / "competitors.json"
    items = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    return {"items": items}

@app.post("/api/journey/brief")
def create_journey_brief(req: JourneyBriefRequest, db: Session = Depends(get_db)):
    src_res = _resolve_city(req.source)
    dst_res = _resolve_city(req.destination)
    if src_res["status"] != "RESOLVED" or dst_res["status"] != "RESOLVED":
        raise HTTPException(
            status_code=400,
            detail={
                "code": "UNKNOWN_LOCATION",
                "source": src_res,
                "destination": dst_res,
            },
        )
    src_lat, src_lon = src_res["lat"], src_res["lon"]
    dst_lat, dst_lon = dst_res["lat"], dst_res["lon"]
    src_wx = _fetch_open_meteo(src_lat, src_lon, target_date=req.travel_date, departure_time=req.departure_time)
    dst_wx = _fetch_open_meteo(dst_lat, dst_lon, target_date=req.travel_date, departure_time=req.departure_time)

    vis_vals = [v for v in [src_wx.get("visibility_m"), dst_wx.get("visibility_m")] if isinstance(v, (int, float))]
    min_vis = min(vis_vals) if vis_vals else None
    vis_text = f"{min_vis} m" if min_vis is not None else "unavailable"

    if req.language.lower().startswith("hi"):
        summary = (
            f"{req.source} से {req.destination} ({req.travel_date}, {req.departure_time}) के लिए ब्रीफ: "
            f"Open-Meteo मॉडल दृश्यता {vis_text} (यह आधिकारिक IMD चेतावनी नहीं है)। "
            f"यात्रा से पहले mausam.imd.gov.in पर आधिकारिक चेतावनी देखें।"
        )
    else:
        summary = (
            f"Brief for {req.source} to {req.destination} ({req.travel_date}, {req.departure_time}): "
            f"Open-Meteo model visibility is {vis_text} (NOT an official IMD warning). "
            f"Verify official advisories at mausam.imd.gov.in before departure."
        )

    return {
        "route": {
            "source": req.source,
            "destination": req.destination,
            "travel_date": req.travel_date,
            "departure_time": req.departure_time,
        },
        "vehicle_category": req.vehicle_category,
        "weather_forecasts": {
            "source_type": "NON_OFFICIAL_MODEL_FORECAST",
            "origin": src_wx,
            "destination": dst_wx,
        },
        "official_warnings_status": "MANUAL_VERIFICATION_REQUIRED_IMD",
        "summary": summary,
        "safety_disclaimer": "Does not guarantee safe travel or prevent accidents. Follow official closures.",
        "confidence": _confidence(
            "Open-Meteo Forecast + Local Corridor Metadata",
            "LIVE_MODEL" if vis_vals else "UNAVAILABLE_LIVE",
            "No live IMD warning feed; historical crash probabilities not modeled",
            valid_hours=1,
            is_demo=not bool(vis_vals),
        ),
        "storage_mode": "LOCAL_DEVICE_ONLY",
        "server_persisted": False,
    }

@app.post("/api/research/assessment")
def research_assessment(req: AssessmentRequest):
    if req.visibility_m < 50:
        tier = "SEVERE_VISIBILITY_RESEARCH_FLAG"
    elif req.visibility_m < 200:
        tier = "DENSE_FOG_RESEARCH_FLAG"
    elif req.visibility_m < 500:
        tier = "MODERATE_FOG_RESEARCH_FLAG"
    else:
        tier = "CLEAR_OR_MIST_RESEARCH_FLAG"
    return {
        "tier": tier,
        "method": "rule_based_research_demonstration",
        "authoritative_instruction": False,
        "confidence": _confidence("FogShield Rule-Based Research Engine", "EXPERIMENTAL", "No exposure-normalized crash model trained", valid_hours=1, model_version="rule-v0.3", is_demo=True),
    }

@app.get("/api/research/evaluation")
def research_evaluation():
    return {
        "status": "NO_FABRICATED_METRICS",
        "note": "Train ML models with chronological split and exposure data before reporting precision/recall/F1.",
        "confidence": _confidence("ML Evaluation Registry", "PENDING_TRAINING_DATA", "Metrics withheld until audited", valid_hours=24, is_demo=True),
    }

@app.post("/api/assistant/explain")
def assistant_explain(req: AssistantExplainRequest):
    conversation = [turn.dict() for turn in req.conversation]
    res = answer_topic(req.topic, req.language, conversation)
    explanation = res["explanation"]
    response_mode = res["response_mode"]
    provider_note = "Grounded rule-based retrieval."

    if ASSISTANT_OLLAMA_URL and res["domain"] in ASSISTANT_KNOWLEDGE_BASE:
        endpoint = urlparse(ASSISTANT_OLLAMA_URL)
        if endpoint.hostname not in {"localhost", "127.0.0.1", "::1"}:
            provider_note = "Local model URL must point to localhost; using grounded rule-based retrieval."
        else:
            knowledge = ASSISTANT_KNOWLEDGE_BASE[res["domain"]]
            prompt = {
                "model": ASSISTANT_OLLAMA_MODEL,
                "stream": False,
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "Answer warmly and concisely using only the supplied facts. "
                            "Do not invent current warnings, safety instructions, statistics, or sources. "
                            "State uncertainty clearly and never claim to prevent crashes. "
                            f"Reply in {req.language} (or match the user's Hindi/Hinglish wording). "
                            f"Verified knowledge: {knowledge[req.language if req.language in ('hi', 'en') else 'en']}"
                        ),
                    },
                    *[
                        {"role": role, "content": content}
                        for turn in conversation[-6:]
                        for role, content in (
                            ("user", turn["question"]),
                            ("assistant", turn["answer"]),
                        )
                    ],
                    {"role": "user", "content": req.topic},
                ],
            }
            try:
                request = urllib.request.Request(
                    ASSISTANT_OLLAMA_URL,
                    data=json.dumps(prompt).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(request, timeout=12) as response:
                    model_result = json.loads(response.read().decode("utf-8"))
                generated = model_result.get("message", {}).get("content", "").strip()
                if generated:
                    explanation = generated
                    response_mode = "generated"
                    provider_note = f"Generated by the optional local Ollama model ({ASSISTANT_OLLAMA_MODEL}); grounded in retrieved FogShield references."
                else:
                    provider_note = "Local model returned no answer; using grounded rule-based retrieval."
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
                logger.warning("Optional local assistant model unavailable: %s", exc)
                provider_note = "Local model unavailable; showing grounded rule-based retrieval."
    return {
        "topic": req.topic,
        "domain": res["domain"],
        "explanation": explanation,
        "sources": res["sources"],
        "response_mode": response_mode,
        "provider_note": provider_note,
        "confidence": _confidence("FogShield Grounded Ruleset", "GROUNDED_METADATA", "Does not invent safety instructions", valid_hours=24, is_demo=False),
    }

@app.post("/api/admin/import")
def admin_import(req: AdminImportRequest, x_admin_key: str | None = Header(default=None)):
    if not ADMIN_API_KEY_CONFIGURED or not ADMIN_API_KEY:
        raise HTTPException(status_code=503, detail="Admin API key not configured")
    if not x_admin_key or x_admin_key != ADMIN_API_KEY:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return {
        "accepted": True,
        "dataset_name": req.dataset_name,
        "records_count": req.records_count,
        "verification_status": req.verification_status,
    }


_forecast_cache: dict = {}
FORECAST_CACHE_SECONDS = 600


def _fetch_open_meteo(lat, lon, target_date=None, departure_time=None):
    """Cache successful forecasts briefly to stay under Open-Meteo's request limits."""
    key = (round(float(lat), 2), round(float(lon), 2), target_date, departure_time)
    hit = _forecast_cache.get(key)
    if hit and time.time() - hit[0] < FORECAST_CACHE_SECONDS:
        return hit[1]
    result = _fetch_open_meteo_uncached(lat, lon, target_date, departure_time)
    if result.get("live_telemetry_connected"):
        if len(_forecast_cache) > 500:
            _forecast_cache.clear()
        _forecast_cache[key] = (time.time(), result)
    return result

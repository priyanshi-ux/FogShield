"""Transparent Confidence Engine for FogShield."""
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from .schemas import ConfidenceMeta

ALLOWED_AVAILABILITY = {
    "LIVE_MODEL",
    "UNAVAILABLE_LIVE",
    "VERIFIED_METADATA",
    "PARTIAL_VERIFIED",
    "PARTIAL",
    "EXPERIMENTAL",
    "PENDING_TRAINING_DATA",
    "GROUNDED_METADATA",
    "UNAVAILABLE",
}

def build_confidence(
    source: str,
    availability: str,
    uncertainty: str,
    valid_hours: int = 3,
    model_version: Optional[str] = None,
    is_demo: bool = False,
    geographic_coverage: str = "Uttar Pradesh & Northern India Highways",
    notes: Optional[List[str]] = None,
) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    safe_avail = availability if availability in ALLOWED_AVAILABILITY else "UNAVAILABLE"
    validity_label = (
        "No live validity window (unavailable or static reference)"
        if valid_hours <= 0
        else f"Valid until {(now + timedelta(hours=valid_hours)).isoformat()} (non-official model forecast unless IMD)"
    )
    meta = ConfidenceMeta(
        original_source=source,
        last_update=now.isoformat(),
        geographic_coverage=geographic_coverage,
        forecast_validity=validity_label,
        data_availability=safe_avail,
        uncertainty=uncertainty,
        model_version=model_version,
        is_demonstration=is_demo,
    ).model_dump()
    if notes:
        meta["notes"] = notes
    return meta

"""Reproducible ML pipeline for FogShield.

Validates the historical accident CSV, checks whether sufficient
exposure-normalized training rows exist for chronological evaluation,
and falls back honestly to the rule-based research tier engine when
data is insufficient. Never fabricates precision/recall/F1 metrics.
"""
import csv
import json
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "datasets" / "fog_accidents_2012_2026.csv"
MIN_EXPOSURE_ROWS_FOR_ML = 200


def validate_dataset(csv_path: Path = CSV_PATH) -> Dict[str, Any]:
    if not csv_path.exists():
        return {"valid": False, "error": f"Dataset not found: {csv_path}", "row_count": 0}
    rows: List[Dict[str, str]] = []
    with csv_path.open(encoding="utf-8") as f:
        reader = csv.DictReader(f)
        columns = list(reader.fieldnames or [])
        for row in reader:
            rows.append({k: (v.strip() if isinstance(v, str) else "") for k, v in row.items()})
    years = sorted({r.get("year", "") for r in rows if r.get("year")})
    return {
        "valid": len(rows) > 0 and "year" in columns,
        "columns": columns,
        "row_count": len(rows),
        "years_present": years,
        "has_exposure_features": any(c in columns for c in ("traffic_volume", "vehicle_km_traveled", "exposure_hours")),
    }


def rule_based_tier(visibility_m: float) -> str:
    if visibility_m < 50:
        return "SEVERE_VISIBILITY_RESEARCH_FLAG"
    if visibility_m < 200:
        return "DENSE_FOG_RESEARCH_FLAG"
    if visibility_m < 500:
        return "MODERATE_FOG_RESEARCH_FLAG"
    return "CLEAR_OR_MIST_RESEARCH_FLAG"


def run_evaluation(csv_path: Path = CSV_PATH) -> Dict[str, Any]:
    validation = validate_dataset(csv_path)
    if not validation.get("valid"):
        return {
            "mode": "ERROR",
            "validation": validation,
            "metrics": None,
            "note": "Dataset validation failed.",
        }
    if validation["row_count"] < MIN_EXPOSURE_ROWS_FOR_ML or not validation["has_exposure_features"]:
        return {
            "mode": "RULE_BASED_FALLBACK",
            "status": "NO_FABRICATED_METRICS",
            "validation": validation,
            "split_strategy": "chronological (deferred until exposure-normalized dataset >= 200 rows)",
            "metrics": None,
            "fallback_thresholds_m": {"severe": 50, "dense": 200, "moderate": 500},
            "note": (
                "Insufficient exposure-normalized rows for statistically valid ML training. "
                "Using transparent rule-based research fallback."
            ),
        }
    return {
        "mode": "READY_FOR_CHRONOLOGICAL_SPLIT",
        "validation": validation,
        "split_strategy": "chronological 80/20 by year",
        "metrics": None,
    }


def check_dataset_compatibility(csv_path: Path = CSV_PATH) -> Dict[str, Any]:
    evaluation = run_evaluation(csv_path)
    compatible = evaluation["mode"] == "READY_FOR_CHRONOLOGICAL_SPLIT"
    return {"compatible": compatible, "ml_training_status": "READY_FOR_VALIDATION" if compatible else "BLOCKED_BY_DATA_AVAILABILITY", "validation": evaluation["validation"]}


if __name__ == "__main__":
    print(json.dumps(run_evaluation(), indent=2))

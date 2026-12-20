"""Dataset validation & ML pipeline honest-fallback checks."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ml.pipeline import run_evaluation, validate_dataset


def test_datasets_exist_and_parse():
    ds = ROOT / "datasets"
    for name in [
        "fog_accidents_2012_2026.csv",
        "highways_up_north.json",
        "incidents_verified.json",
        "competitors.json",
        "replay_case_studies.json",
        "dataset_manifest.json",
    ]:
        assert (ds / name).exists(), f"Missing dataset: {name}"
    for jname in ["highways_up_north.json", "incidents_verified.json", "competitors.json", "replay_case_studies.json", "dataset_manifest.json"]:
        data = json.loads((ds / jname).read_text(encoding="utf-8"))
        assert data, f"Empty JSON dataset: {jname}"


def test_ml_pipeline_honest_fallback():
    val = validate_dataset()
    assert val["valid"] is True
    assert val["row_count"] > 0
    res = run_evaluation()
    assert res["mode"] == "RULE_BASED_FALLBACK"
    assert res["status"] == "NO_FABRICATED_METRICS"
    assert res["metrics"] is None


if __name__ == "__main__":
    test_datasets_exist_and_parse()
    test_ml_pipeline_honest_fallback()
    print("dataset validation tests: PASS")

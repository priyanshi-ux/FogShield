"""AWS Lambda adapter for FogShield FastAPI application.

Supports:
1. Mangum (recommended production ASGI adapter for API Gateway HTTP API v2 / REST v1).
2. Minimal local event inspection fallback when Mangum is not installed.
"""
from typing import Any, Dict
from .main import app

try:
    from mangum import Mangum
    _mangum_handler = Mangum(app, lifespan="off")
except ImportError:
    _mangum_handler = None


def handler(event: Dict[str, Any], context: Any = None) -> Dict[str, Any]:
    if _mangum_handler is not None:
        return _mangum_handler(event, context)
    return {
        "statusCode": 503,
        "headers": {"content-type": "application/json"},
        "body": (
            '{"error":"mangum_not_installed",'
            '"note":"Install mangum in the Lambda package or run uvicorn backend.app.main:app locally."}'
        ),
    }

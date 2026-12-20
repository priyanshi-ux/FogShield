# FogShield — Winter Road Visibility & Journey Intelligence
**Tagline:** *See Beyond the Fog.*

FogShield brings weather forecasts, official warning references, and historical road data together in accessible, multilingual, source-grounded journey information for Uttar Pradesh and northern Indian highways.

## Monorepo Structure
- `mobile/` — Expo + React Native + TypeScript Android application (16 screens, 5-tab navigation, offline SQLite cache with timestamps, Hindi/English TTS).
- `backend/` — FastAPI + SQLAlchemy + Pydantic REST API, Confidence Engine, audit logging, rate limiting, and Pytest suite.
- `datasets/` — Versioned CSV/JSON research datasets with explicit verification statuses (no fabricated values).
- `ml/` — Experimental intelligence pipeline with chronological validation, probability calibration, explainability, and rule-based fallback.
- `dashboard/` — React + Vite + Tailwind + Recharts + Leaflet desktop research & transport dashboard.
- `infrastructure/` — Minimal AWS CloudFormation/SAM template (S3, Lambda, API Gateway, DynamoDB, CloudWatch) + local SQLite/FastAPI equivalents.
- `docs/` — Architecture, competitor benchmarking, case studies, APK build guide, known limitations.
- `tests/` — Cross-module verification and dataset integrity checks.

## Quick Start (Local Backend + Tests)
```bash
cd backend
pip install fastapi uvicorn sqlalchemy pydantic pytest
uvicorn app.main:app --reload --port 8000
pytest -v
```

## Assistant responses
The assistant uses grounded, rule-based retrieval by default and labels that mode in each reply. A local Ollama chat model can be enabled optionally by setting `FOGSHIELD_OLLAMA_URL=http://127.0.0.1:11434/api/chat` and, if needed, `FOGSHIELD_OLLAMA_MODEL` in the backend environment. No paid API or client-side key is required; the backend accepts only a localhost model endpoint and clearly labels generated replies. On native devices, the chat microphone button opens the keyboard for dictation where the operating system supports it; browsers use Web Speech when available.

## Quick Start (Android / Expo)
```bash
cd mobile
npm install
npx expo start
# For APK build (EAS):
eas build -p android --profile preview
```

## Safety & Governance Disclaimers
- FogShield does **not** guarantee safe travel or override official closures/warnings.
- No government affiliation is claimed.
- Missing 2012–2015 records are explicitly marked `UNVERIFIED_MISSING` rather than fabricated.

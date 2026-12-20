# FogShield

**Winter road visibility and journey intelligence for northern India**

> FogShield is a research prototype. It does not provide authoritative road-safety decisions and does not replace official government warnings.

## Overview

FogShield combines a FastAPI backend, a React/Vite research dashboard, an Expo/React Native Android application, bundled datasets, and an experimental ML/research pipeline. It presents corridor metadata, non-official weather forecasts, historical incident references, journey briefs, and a grounded assistant in English and Hindi.

The repository is evidence-oriented: unavailable sources are marked, missing historical years remain explicitly missing, and the system does not fabricate crash metrics or model accuracy.

## Implemented Features

- FastAPI REST API with health, highway, weather, warning, incident, replay, data-quality, source, competitor, journey, assessment, evaluation, assistant, and admin endpoints.
- Open-Meteo point forecast integration with explicit `NON_OFFICIAL_MODEL_FORECAST` labels.
- Manual-verification warning status for IMD/NHAI; no live official warning feed is connected.
- Journey briefs for supported Indian cities, plus English and Hindi summaries.
- Rule-based research assessment for visibility thresholds; no claim of authoritative safety guidance.
- Grounded rule-based assistant, with an optional localhost-only Ollama integration.
- Expo/React Native mobile interface with five tabs and multiple information screens.
- Offline-only mode, local SQLite cache support, settings-controlled network access, and data-clearing controls.
- Approximate native map markers and offline fallback behavior.
- React/Vite dashboard for API-backed research views.
- Confidence metadata and source/verification status attached to API responses.
- Rate limiting, audit log records, security response headers, and fail-closed admin API-key handling.
- SQLite persistence and a SAM/CloudFormation research template for Lambda, HTTP API, S3, DynamoDB, and CloudWatch Logs.

## Proposed / Not Yet Implemented

- Authorized, live IMD/NHAI/MoRTH or iRAD/eDAR feeds.
- Exposure-normalized, statistically trained fog/crash forecasting.
- Full GIS corridor boundaries and real-time telemetry.
- Production AWS deployment and verified APK release.
- Global or authenticated journey accounts and server-side journey history.
- A production-grade S3/DynamoDB data synchronization path.
- An official mobile distribution package.

## Architecture

```text
Mobile (Expo / React Native)
  |  HTTP, offline cache, fail-closed network setting
  v
FastAPI backend
  |- Open-Meteo point forecasts
  |- Bundled CSV/JSON datasets
  |- SQLite / configurable SQL database
  |- Confidence and rule-based assistant engines
  |- Optional localhost Ollama endpoint
  |
  +-- Dashboard (React / Vite)

Optional AWS research template
HTTP API -> Lambda -> SQLite-compatible app adapter
                         S3 (datasets)
                         DynamoDB (metadata)
                         CloudWatch Logs
```

The source of truth for local execution is the FastAPI application in `backend/app/main.py`. The AWS template is a prototype and has not been deployed or validated by this repository.

## Technology Stack

| Area | Technology |
|---|---|
| Mobile | Expo, React Native, TypeScript, Expo Router, Expo SQLite |
| Dashboard | React 18, Vite, TypeScript |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Uvicorn |
| Database | SQLite by default; configurable SQLAlchemy database URL |
| Weather | Open-Meteo HTTP API |
| Optional assistant | Local Ollama-compatible chat endpoint |
| ML/research | Python, scikit-learn-ready pipeline, rule-based fallback |
| AWS prototype | SAM/CloudFormation, Lambda, HTTP API Gateway, S3, DynamoDB, EventBridge, CloudWatch Logs |
| Tests | pytest, unittest, Jest/ts-jest |

## Repository Structure

```text
backend/       FastAPI app, schemas, assistant, confidence, Lambda adapter, tests
dashboard/     React/Vite research dashboard
datasets/      CSV/JSON data and verification manifest
docs/          Architecture documentation
infrastructure/ AWS SAM/CloudFormation template
mobile/        Expo/React Native application
ml/            Dataset validation and rule-based/chronological ML pipeline
tests/         Cross-module and behavioral tests
```

## Installation

### Prerequisites

- Python 3.10+
- Node.js 18+ and npm
- Android Studio or an Expo-compatible Android environment for mobile testing
- AWS SAM CLI only if evaluating the infrastructure template

### Backend

```bash
cd backend
python -m venv .venv
```

Activate the environment:

- Windows: `.venv\Scripts\activate`
- macOS/Linux: `source .venv/bin/activate`

```bash
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open:

- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- Health: `http://127.0.0.1:8000/api/health`

### Dashboard

```bash
cd dashboard
npm install
npm run dev
```

### Mobile

```bash
cd mobile
npm install
npm start
```

For an Android emulator, the default API preset is `http://10.0.2.2:8000`. Native devices may require a reachable LAN or hosted HTTPS backend URL.

### Optional Backend Environment Variables

Set variables only for the corresponding optional features:

```text
ADMIN_API_KEY=<a strong secret>
DATABASE_URL=sqlite:///./fogshield.db
RATE_LIMIT_PER_MINUTE=60
OPEN_METEO_TIMEOUT_SEC=6.0
FOGSHIELD_OLLAMA_URL=http://127.0.0.1:11434/api/chat
FOGSHIELD_OLLAMA_MODEL=qwen2.5:3b
```

Do not use the example values or set `ADMIN_API_KEY` in source code or screenshots. `/api/admin/import` remains unavailable when `ADMIN_API_KEY` is not configured.

## Screenshots

Verified screenshots are not currently included in the repository. Add screenshots only after manually checking that they contain no credentials, personal data, or unsupported safety claims.

Recommended captures:

- Mobile home/dashboard
- Journey brief
- Highway map
- Official alerts
- Settings/privacy controls
- Dashboard overview

## API Documentation

Interactive OpenAPI documentation is generated by FastAPI at `/docs` and `/redoc`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Service status and version |
| GET | `/api/highways` | Corridor metadata |
| GET | `/api/weather` | Model forecast at a corridor or coordinates |
| GET | `/api/weather/live` | Current/model forecast payload; no official warning claim |
| GET | `/api/warnings` | Official-warning availability status |
| GET | `/api/accidents` | Historical accident research series |
| GET | `/api/incidents` | Retrospective incident summaries |
| GET | `/api/replay` | Historical replay case studies |
| GET | `/api/data-quality` | Dataset verification manifest |
| GET | `/api/sources` | Source links and source types |
| GET | `/api/competitors` | Competitor feature metadata |
| POST | `/api/journey/brief` | Source/destination journey brief |
| POST | `/api/research/assessment` | Rule-based visibility research tier |
| GET | `/api/research/evaluation` | ML data availability status |
| POST | `/api/assistant/explain` | Grounded or optional local-model assistant explanation |
| POST | `/api/admin/import` | Protected import metadata acknowledgement |

Example journey request:

```json
{
  "source": "Lucknow",
  "destination": "Kanpur",
  "travel_date": "2026-12-21",
  "departure_time": "06:30",
  "vehicle_category": "passenger_car",
  "language": "en"
}
```

Example:

```bash
curl -X POST "http://127.0.0.1:8000/api/journey/brief" \
  -H "Content-Type: application/json" \
  -d '{"source":"Lucknow","destination":"Kanpur","travel_date":"2026-12-21","departure_time":"06:30","vehicle_category":"passenger_car","language":"en"}'
```

The admin endpoint requires `X-Admin-Key` and an environment-configured `ADMIN_API_KEY`.

## Testing

Run all Python tests from the repository root:

```bash
python -m pytest -q
```

Run the mobile behavior tests:

```bash
cd mobile
npm install
npm test -- --runInBand
npm run typecheck
```

Run the dashboard build:

```bash
cd dashboard
npm install
npm run build
```

Test status is recorded in `TEST_RESULTS.md`. Native map rendering, physical-device behavior, APK generation, dashboard runtime, and AWS deployment have not been established merely by these source and unit tests.

## AWS Architecture

The included SAM template describes a research prototype:

- HTTP API Gateway routes requests to a Lambda function.
- Lambda runs the FastAPI application through Mangum.
- S3 stores research datasets.
- DynamoDB stores metadata.
- CloudWatch Logs retain function logs.
- An optional EventBridge rule can schedule a sync process.
- The admin key is passed as a SAM parameter and marked `NoEcho`.

This is template-level infrastructure only. No AWS account deployment, cost estimate, load test, or production readiness assessment is claimed.

Before evaluating deployment, review `AWS_DEPLOYMENT_GUIDE.md` and the template, validate dataset packaging and Lambda storage behavior, authorize the deployment, and perform a cost review.

## Security

- No hard-coded production credential was found in the audited repository files.
- `ADMIN_API_KEY` has no default secret and the admin route fails closed.
- The backend applies rate limiting, audit logging, and basic security headers.
- CORS is currently open (`*`) and is not a production-ready restriction.
- The API has no general authentication or authorization for public research endpoints.
- SQLite files and local caches are not suitable as production secret or audit stores without additional controls.
- HTTPS is required outside local development.
- Local Ollama support accepts only `localhost`, `127.0.0.1`, or `::1`.

See `SECURITY_AUDIT.md` for findings and cleanup recommendations.

## Current Limitations

- Point-only Open-Meteo forecasts; no authorized official feed.
- 2012-2013 historical records are missing, 2025 data is partial, and 2026 is pending.
- ML training is blocked by insufficient exposure-normalized data.
- Map coordinates and corridor markers are approximate.
- Official warning status requires manual verification.
- The mobile app's offline-only default blocks network access until settings are hydrated.
- Native rendering and APK builds require manual validation.
- AWS resources are proposed infrastructure, not deployed infrastructure.
- The repository may contain generated or duplicate SQLite files; these are ignored by Git patterns but remain present locally.

## Future Scope

- Add authorized official data adapters and source-authentication controls.
- Build exposure-normalized datasets and publish audited model metrics.
- Add precise GIS corridors and real-time incident/traffic feeds.
- Add signed, authenticated APIs and tenant-safe production authorization.
- Add production database, backups, encryption, monitoring, and alerting.
- Add end-to-end mobile tests and CI builds.
- Generate and verify Android artifacts on supported devices.
- Perform AWS deployment, infrastructure tests, and disaster-recovery reviews.
- Add verified application screenshots and public API usage examples.

## Safety and Governance

FogShield is not a navigation or emergency response system. It does not claim government affiliation and does not guarantee safe travel or accident prevention. Users must consult official weather and road authorities before travel.

## License

No license file is included in the repository. License terms have not been established.

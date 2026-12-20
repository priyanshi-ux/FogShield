# FogShield Architecture
- **Mobile (Android)**: Expo + React Native + TypeScript, 5 bottom tabs (Home, Journey, Map, Alerts, Profile), 16 screens.
- **Backend**: FastAPI + SQLAlchemy + Pydantic with Confidence Engine metadata, rate limiting, and audit logs.
- **Cloud (Optional)**: S3 + DynamoDB (PAY_PER_REQUEST) + API Gateway; local SQLite & FastAPI are first-class defaults.
- **Cleanup**: Delete CloudFormation stack and empty S3 bucket before removing bucket resource.

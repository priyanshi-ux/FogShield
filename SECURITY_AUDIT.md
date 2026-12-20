# Security Audit

**Scope:** repository text and configuration reviewed on 21 December 2026.  
**Method:** credential-pattern search, route/configuration inspection, dependency and generated-file inventory. Application source code was not modified.

## Findings

### No exposed production credential found

No plaintext AWS key, private key, bearer token, password, or production API key was found in the audited files. `test-only-secret` appears only inside a mocked unit test and is not a configured secret.

### Admin API key is fail-closed

`ADMIN_API_KEY` is read from the environment and has no default. `/api/admin/import` returns `503` when it is unset and `401` for an incorrect key.

Recommendation: provide the secret through a managed secret store or deployment parameter, never commit it, and use a sufficiently random key.

### CORS is open

The backend currently uses `allow_origins=["*"]`, while credentials are enabled. This needs restriction before a production deployment.

### Public API endpoints lack general authentication

Research and weather endpoints are intentionally public, but a deployment should add authentication or gateway controls if production data or administrative operations are added.

### Local secrets and databases

The repository contains two SQLite databases: one at the repository root and one in `backend/`. Both are ignored by the existing `*.db` Git rule. They may contain runtime logs or local metadata and should not be treated as source-controlled seed data.

Recommendation: remove generated databases from the workspace unless a versioned seed dataset is explicitly required, and document database initialization.

### No verified AWS security boundary

The SAM template is prototype infrastructure. HTTP API CORS is open, Lambda permissions require a production threat and cost review, and no deployment claim is made.

### Generated/unnecessary files

The following are generated or should be confirmed before packaging:

- `.pytest_cache/`
- Root `fogshield.db`
- `backend/fogshield.db`
- `node_modules/` if installed
- `.expo/` if generated
- `dist/`, `build/`, and `coverage/` outputs
- `.github/modernize/.runtime/` runtime metadata

The existing `.gitignore` covers Python caches, virtual environments, dependency directories, builds, databases, environment files, logs, Expo, and coverage.

### Credential hygiene

- Keep environment files out of source control.
- Add a sanitized `.env.example` if environment setup is intended to be committed.
- Rotate any real credential if one was ever placed in chat, logs, screenshots, or source control.
- Add secret scanning and a CI check before accepting contributions.

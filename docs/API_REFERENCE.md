# API Reference — BuildPilot (`/api/v1`)

All JSON mutations require `Content-Type: application/json` (415 otherwise) and are capped at 512 KB.

| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/healthz`, `/api/v1/health` | Public | Liveness check; exposes zero secrets or internal config. |
| `GET` | `/readyz` | Public | Readiness check returning `schemaVersion`, `liveProviderReady`, `demoModeAvailable`, `submissionFreeze`. |
| `GET` | `/api/v1/features` | Public | Non-sensitive runtime feature flags and `submissionFreeze` state. |
| `GET` | `/api/v1/demo` | Public | Clearly labeled static Demo Workspace fixture (`isDemoFixture: true`). |
| `GET` | `/api/v1/workspaces` | Firebase Bearer Token | Lists workspaces owned by verified `uid`. |
| `POST` | `/api/v1/workspaces` | Firebase Bearer Token | Creates workspace. Supports `Idempotency-Key` header (5-minute TTL per user). |
| `GET` | `/api/v1/workspaces/:workspaceId` | Firebase Bearer Token | Returns owned workspace and latest run (404 if not owned). |
| `PATCH` | `/api/v1/workspaces/:workspaceId` | Firebase Bearer Token | Updates workspace brief and human approvals. |
| `DELETE` | `/api/v1/workspaces/:workspaceId` | Firebase Bearer Token | Deletes owned workspace. |
| `POST` | `/api/v1/workspaces/:workspaceId/runs` | Firebase Bearer Token | Streams SSE events for bounded 13-stage agent run (rate-limited). |
| `GET` | `/api/v1/workspaces/:workspaceId/runs/:runId` | Firebase Bearer Token | Retrieves a specific completed run for an owned workspace. |
| `POST` | `/api/v1/runs/stream` | Optional / Bearer (`AUTH_REQUIRED`) | Streams SSE events for direct client-Firestore workspaces (rate-limited). |
| `GET` | `/api/v1/workspaces/:workspaceId/export` | Firebase Bearer Token | Downloads validated 7-file Submission Pack ZIP (2 MB cap). |
| `POST` | `/api/v1/export` | Public (strict schema allowlist) | Downloads 7-file Submission Pack ZIP for Demo Mode or client-Firestore runs. |
| `POST` | `/api/v1/hygiene-check` | Public (feature-flagged) | Offline static README/secret-leak pre-flight check (disabled when `SUBMISSION_FREEZE=true`). |

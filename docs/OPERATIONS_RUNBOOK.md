# Operations Runbook — BuildPilot

## Health & Readiness Checks

- **Liveness:** `GET /healthz` or `GET /api/v1/health` → expects HTTP `200` `{ "status": "ok", "service": "buildpilot" }`.
- **Readiness:** `GET /readyz` → expects HTTP `200` showing `liveProviderReady`, `demoModeAvailable: true`, `schemaVersion: 1`, and `submissionFreeze`.
- **Feature Flags:** `GET /api/v1/features` → shows active runtime flags.

## Submission Freeze Mode

Before judging begins, lock down optional experimental endpoints by setting:

```bash
SUBMISSION_FREEZE=true
```

When `SUBMISSION_FREEZE=true`, `POST /api/v1/hygiene-check` returns HTTP `403 FEATURE_DISABLED` while all core planning, Demo Mode, Firestore persistence, and 7-file ZIP export endpoints remain active.

## Common Failure Recovery

1. **Missing `GEMINI_API_KEY`:** Server boots cleanly (never crashes at import). Demo Mode and static inspection continue working; live runs emit a clear, secret-free error message prompting key configuration.
2. **Upstream 429 / Timeout:** `GeminiAgentProvider` retries transient 429/500/503 errors with bounded exponential backoff + jitter (max 2 retries), then emits a retryable SSE `run_error` event so the user can retry without duplicating the workspace.
3. **Rollback:** All schema additions are backwards-compatible optional fields (`schemaVersion: 1`). Reverting to the previous release commit requires no destructive Firestore migration.

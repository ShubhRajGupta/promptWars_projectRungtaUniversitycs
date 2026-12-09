# Security & Privacy

## Trust Boundaries

1. **Server-Only Secrets:** `GEMINI_API_KEY` stays strictly inside server environment variables and is never embedded in the frontend bundle.
2. **Authentication & Ownership:** Protected workspace routes verify Firebase Bearer ID tokens server-side (`firebase-admin/auth`). Client Firestore persistence is protected by Eight-Pillar `firestore.rules` enforcing `email_verified`, strict field allowlists, size bounds, immutable `ownerId`/`createdAt`, and immutable terminal run snapshots.
3. **Untrusted Content Isolation:** User briefs and retrieved web evidence are wrapped in explicit `<untrusted_brief>` / `<untrusted_web_evidence>` delimiters and sanitized before prompting. Rendered text never uses `dangerouslySetInnerHTML`.
4. **URL & Archive Safety:** External citation URLs must validate as `http:` or `https:` (blocking `javascript:`, `data:`, and `localhost`). ZIP exports enforce a strict filename allowlist and a 2 MB size cap.
5. **Operational Controls:** Per-user sliding-window rate limiting (`BUILDPILOT_RATE_LIMIT_PER_MIN`), `Idempotency-Key` deduplication on workspace creation, `SUBMISSION_FREEZE` mode, and secret redaction on structured logs and error responses.

## Health & Readiness Probes

- `GET /healthz` and `GET /api/v1/health` — liveness check (zero secrets or internal config returned).
- `GET /readyz` — readiness check reporting `schemaVersion`, `liveProviderReady`, `demoModeAvailable`, and `submissionFreeze`.
- `GET /api/v1/features` — returns non-sensitive runtime feature flags.

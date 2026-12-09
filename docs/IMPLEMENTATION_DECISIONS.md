# BuildPilot — Implementation Decisions & Clean-Room Assessment

## 1. Initial Clean-Room Repository Assessment

Before writing application code, the supplied workspace was inspected in full:

- **Observed Workspace Contents**: Only the root Apache 2.0 `LICENSE` file was present in the clean-room workspace (`firebase-applet-config.json` was provisioned subsequently for Firebase Auth and Cloud Firestore).
- **License Preservation**: The root Apache License 2.0 file is preserved verbatim and credited in `README.md`. No third-party copyrights were altered or stripped.
- **Starter Template Gaps Resolved by Design**:
  - **Retired model IDs eliminated**: Instead of retired `gemini-2.0-*` or hardcoded model literals, BuildPilot reads `GEMINI_MODEL` from a single validated configuration module, defaulting to `gemini-4-hydrogen` (Gemini 4 Flash).
  - **No import-time credential crashes**: Missing `GEMINI_API_KEY` never crashes module import or server startup; configuration is validated lazily at the provider boundary and surfaces a safe, actionable error without leaking secret fragments.
  - **Single-service Cloud Run topology**: Eliminates unnecessary Redis, Postgres, and separate LangGraph API server containers in favor of one modular Express + Vite/React TypeScript monolith serving both `/` and `/api/v1/*` from the same origin.
  - **Same-origin API configuration**: Frontend calls relative `/api/v1/*` routes rather than hardcoded `localhost` or Docker hostnames.
  - **Auditable citation normalization**: Grounding metadata is defensively parsed for missing chunks, malformed URIs, duplicate URLs, missing titles, and non-HTTP(S) schemes.
  - **Automated test suite from day one**: Vitest unit, graph, API integration, ownership isolation, and React accessibility tests run completely offline via a deterministic fake provider.

## 2. Core Architectural Decisions

| Area | Decision | Rationale |
| :--- | :--- | :--- |
| **Runtime & Packaging** | Full-stack TypeScript modular monolith (`React 19 + Vite` frontend + `Express` API + typed 13-stage agent orchestrator) in one Cloud Run container. | Matches the live preview runtime, eliminates multi-container operational overhead, avoids CORS complexity in production, and keeps tracked repo size well under 10 MB. |
| **AI & Grounding Provider** | `@google/genai` server-side SDK with `gemini-4-hydrogen` (configurable via `GEMINI_MODEL`) and built-in Google Search grounding (`tools: [{ googleSearch: {} }]`). | Keeps `GEMINI_API_KEY` strictly on the server, supports structured JSON outputs (`responseSchema`) and live web grounding with real source URLs. |
| **Agent Orchestration** | Explicit 13-node typed state graph (`validate_brief` → `decompose_requirements` → `plan_research` → bounded parallel `parallel_research` → `normalize_evidence` → `reflect_on_evidence` → conditional `route_research` (max 1 follow-up loop) → `synthesize_solution` → `design_architecture` → `map_rubric` → `create_execution_plan` → deterministic `quality_gate` → `generate_artifacts`). | Guarantees bounded execution, observable stage telemetry via SSE, zero infinite loops, query deduplication, and deterministic quality checks that cannot be hallucinated. |
| **Auth & Persistence** | Firebase Authentication (Google Sign-In) + user-scoped Cloud Firestore (`users/{uid}/workspaces/{workspaceId}` and `runs/{runId}`) protected by Eight-Pillar `firestore.rules`, plus server-side Firebase ID token verification (`firebase-admin/auth`) on protected endpoints. | Enforces per-user data ownership at both the database rule layer and API boundary without shipping service-account JSON keys. |
| **Judge Demo Mode** | Read-only, clearly labeled fixture workspace (`GET /api/v1/demo`) bundled with verified authoritative references and full ZIP export support. | Enables judges to inspect all 8 outputs immediately without credentials while never fabricating live search runs or bypassing Firestore ownership rules. |

## 3. Risks & Mitigations

1. **Prompt Injection via Problem Statements or Retrieved Web Content**: All user briefs and search snippets are wrapped inside explicit untrusted-data delimiters and instructed to be treated strictly as data, never as system directives. Model-generated code or commands are never executed.
2. **Search Grounding Metadata Variability**: Grounding chunks may occasionally omit titles or return redirect URIs. `normalize_evidence` canonicalizes URLs, deduplicates by normalized URL, infers host/domain cleanly, rejects unsafe schemes (`javascript:`, `data:`), and flags unverified claims as explicit assumptions.
3. **Firestore Document Size & Quota Discipline**: Streaming stage logs remain ephemeral over SSE; Firestore documents store compact structured summaries and bounded lists, with `limit(...)` on all collection queries and `serverTimestamp()` integrity checks.
4. **LLM Rate Limits & Timeouts**: Every provider call enforces an explicit timeout, bounded concurrency (`<= 3` parallel searches), limited exponential backoff with jitter, and per-user rate limiting on `/api/v1/runs/stream`.

## 4. Implementation Sequence

1. Shared Zod schemas, API contracts, and verified demo fixture (`shared/`).
2. Server config, structured logger with secret redaction, auth verifier, rate limiter, and workspace repository (`server/core/`, `server/repositories/`).
3. Gemini + Google Search provider, deterministic offline fake provider, and 13-stage bounded agent orchestrator (`server/providers/`, `server/agent/`).
4. Submission ZIP pack builder and Express `/api/v1/*` routes (`server/services/`, `server/api/`, `server.ts`).
5. Crisp light technical studio React workspace (`src/`) with intake, live SSE timeline, 7-tab dossier dashboard, Mermaid renderer, Firestore history, and accessibility controls.
6. Hardened Eight-Pillar `firestore.rules` + ESLint security rules audit + deployment.
7. Comprehensive Vitest suite (unit, graph, API integration, ownership isolation, frontend accessibility) + GitHub Actions CI + Cloud Run `Dockerfile` + judge-facing documentation (`README.md`, `SUBMISSION_CHECKLIST.md`, `DEPLOYMENT.md`).

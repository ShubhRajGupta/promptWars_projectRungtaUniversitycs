# Architecture & 13-Stage Agent Workflow

BuildPilot is a single-container full-stack TypeScript modular monolith (`React 19 + Vite + Tailwind CSS v4 + Express + @google/genai + Firebase Auth/Firestore`).

## System Topology

```mermaid
flowchart TB
  User[Engineer / Judge Browser] --> SPA[React 19 Studio SPA]
  SPA -->|Google Sign-In| Auth[Firebase Auth]
  SPA -->|Owner-Scoped Rules| FS[(Cloud Firestore)]
  SPA -->|HTTPS + Bearer Token + SSE| API[Express API Server]
  API --> Gate[Auth Verify + Zod + Rate Limit + Idempotency]
  Gate --> Graph[13-Stage Agent Orchestrator]
  Graph -->|Structured JSON + Google Search| Gemini[Gemini 4 Flash]
  API --> Zip[Bounded ZIP Exporter]
```

## 13-Stage Bounded State Graph

1. `validate_brief` — Zod validation of constraints, team size, time budget, and rubric provenance.
2. `decompose_requirements` — Extracts dimensions, user needs, hard constraints, metrics, unknowns, and risks.
3. `plan_research` — Drafts deduplicated queries capped by `BUILDPILOT_MAX_INITIAL_SEARCHES` (default `3`).
4. `parallel_research` — Runs bounded parallel Google Search-grounded lookups (`BUILDPILOT_MAX_CONCURRENCY`, default `3`) with retry/backoff and TTL cache.
5. `normalize_evidence` — Canonicalizes HTTPS URLs, strips tracking parameters, blocks unsafe schemes (`javascript:`, `data:`, `localhost`), and deduplicates sources.
6. `reflect_on_evidence` — Identifies material architectural/security gaps.
7. `route_research` — Allows at most **1** follow-up pass (`BUILDPILOT_MAX_RESEARCH_PASSES <= 2`) to prevent infinite loops.
8. `synthesize_solution` — Produces Problem Brief, 2–3 Solution Alternatives with trade-offs, MVP features, and out-of-scope limits.
9. `design_architecture` — Generates components, API contracts, security boundaries, Mermaid diagrams, and Architecture Decision Records (ADRs).
10. `map_rubric` — Maps every supplied criterion to features, code modules, and verification evidence.
11. `create_execution_plan` — Generates milestones, critical path, dependency-checked tasks, and offline test/security/WCAG quality plan.
12. `quality_gate` — Deterministic programmatic audit flagging missing sections, dangling citations, broken dependencies, or missing rubric entries.
13. `generate_artifacts` — Compiles the 7 submission-ready Markdown artifacts for bounded ZIP export.

## Immutable AI Output vs. Human Approvals

Completed Firestore runs (`users/{uid}/workspaces/{workspaceId}/runs/{runId}`) are strictly immutable once terminal (`firestore.rules` enforces `existing().status == 'running'` for updates). Human approvals (selected solution option, approved ADRs, and task progress statuses) are stored separately under `brief.humanApprovals` on the workspace document so raw model output and user-approved decisions never blur together.

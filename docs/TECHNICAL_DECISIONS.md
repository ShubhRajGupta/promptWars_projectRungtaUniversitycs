# Technical Decisions (ADRs) — BuildPilot

## ADR-01: Single-Container Full-Stack TypeScript Modular Monolith
- **Context:** The AI Studio preview runtime, Render Free Tier, and Google Cloud Run all work fastest and most reliably with a single stateless container serving both static frontend assets and versioned `/api/v1` routes.
- **Decision:** Keep React 19 + Vite + Express + TypeScript inside one modular codebase (`shared/`, `server/`, `src/`).
- **Trade-offs:** Eliminates cross-origin cookie/CORS complexity and keeps repository size under 1 MB while retaining strict internal interfaces (`AgentProvider`, `WorkspaceRepository`) for future service extraction.

## ADR-02: Default Model `gemini-4-hydrogen` With Retired-Model Guard
- **Context:** Older `gemini-1.5-*` and `gemini-2.0-*` models are retired or deprecated.
- **Decision:** Default `GEMINI_MODEL` to `gemini-4-hydrogen` (Gemini 4 Flash) in `server/core/config.ts` and automatically guard against deprecated model names.
- **Trade-offs:** Fast grounded synthesis and structured JSON outputs with predictable token cost; model remains configurable via `GEMINI_MODEL`.

## ADR-03: Immutable Run Snapshots + Separate Human Approvals
- **Context:** AI-generated architecture and rubric proposals must never masquerade as final human-approved engineering decisions.
- **Decision:** Enforce terminal run immutability in `firestore.rules` (`existing().status == 'running'`) and persist user approvals (selected solution option, approved ADRs, task statuses) separately under `brief.humanApprovals`.
- **Trade-offs:** Preserves a clean audit log of raw AI output alongside mutable human sign-off state without loosening Firestore security rules.

## ADR-04: Bounded Research Graph & Deterministic Quality Gate
- **Context:** Unbounded agent loops cause unpredictable latency and cost spikes; LLM self-scoring can hallucinate completeness.
- **Decision:** Hard-cap initial queries (`<= 5`, default `3`), concurrency (`<= 4`, default `3`), follow-up passes (`<= 1`), and run all quality checks (`server/agent/qualityGate.ts`, `shared/hygieneChecker.ts`) deterministically in TypeScript.
- **Trade-offs:** Predictable run cost and honest gap reporting; deeper exhaustive literature surveys remain out of scope for a single sprint pass.

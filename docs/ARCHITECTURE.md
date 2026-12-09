# System Architecture — BuildPilot

BuildPilot runs as a single-container modular TypeScript monolith to maximize reliability, security clarity, and fast iteration while keeping internal module boundaries cleanly separable.

## Layer Responsibilities

- **Shared Contracts (`shared/`)**: Single source of truth for Zod schemas (`schemas.ts`), Demo Mode fixture (`demoFixture.ts`), and deterministic offline hygiene/rubric parsing (`hygieneChecker.ts`).
- **API & Security Layer (`server/api/app.ts`, `server/core/`)**: Non-crashing config loader, retired-model guard (`gemini-4-hydrogen`), Firebase ID token verification (`firebase-admin/auth`), sliding-window rate limiter, `Idempotency-Key` deduplication, `SUBMISSION_FREEZE` flag enforcement, and secret-redacting JSON logs.
- **Agent Orchestration (`server/agent/`)**: Bounded 13-stage state graph (`orchestrator.ts`), URL canonicalizer & query deduplicator (`evidence.ts`), and deterministic programmatic readiness gate (`qualityGate.ts`).
- **Provider Abstraction (`server/providers/`)**: Clean `AgentProvider` interface with `GeminiAgentProvider` (`@google/genai` with `googleSearch` tool and structured JSON outputs) and `FakeAgentProvider` (deterministic offline test double).
- **Artifact Compiler (`server/services/artifactService.ts`)**: Compiles 7 submission-ready Markdown files and packages a size-bounded (2 MB max), filename-allowlisted ZIP archive.
- **Studio Frontend (`src/`)**: React 19 + Tailwind CSS v4 crisp light technical studio with keyboard-accessible tabs, Mermaid diagram rendering, human-in-the-loop approval state persisted on `brief.humanApprovals`, CSV backlog export, and offline submission hygiene pre-flight checks.

## Data Persistence & Immutability

- Workspaces live at `users/{uid}/workspaces/{workspaceId}`.
- Completed agent runs live at `users/{uid}/workspaces/{workspaceId}/runs/{runId}` and become **immutable** upon completion (`firestore.rules` permits run updates only while `existing().status == 'running'`).
- Human approvals (`brief.humanApprovals`) update strictly through workspace brief Action 1, preserving an unbroken audit boundary between AI drafts and user-approved decisions.

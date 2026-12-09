# Baseline Audit — BuildPilot

## 1. Repository Reality & Baseline Snapshot

- **Actual Stack:** Full-stack TypeScript modular monolith (`React 19 + Vite + Tailwind CSS v4 + Express + @google/genai + Firebase Auth/Firestore + Vitest`).
- **Why TypeScript (Not Python/LangGraph):** Built clean-room from an Apache 2.0 `LICENSE`-only workspace in the AI Studio Node.js runtime to deliver a single-container full-stack preview and deployment artifact. All phased Prompt 2 upgrades are applied **additively** on top of this working TypeScript baseline without breaking existing routes, schemas, Firestore rules, or offline tests.
- **Git Status Note:** The sandbox workspace does not contain an initialized `.git` directory; before pushing to GitHub, initialize a single `main` branch (`git init -b main`) to comply with the single-branch rule.

## 2. Entry Points & Commands

| Action | Command |
| :--- | :--- |
| Dev server (Express + Vite on `:3000`) | `npm run dev` |
| Type check & ESLint (+ Firestore rules lint) | `npm run lint` |
| Offline automated test suite | `npm test` |
| Production build (`dist/`) | `npm run build` |
| Production server (`$PORT`, default `8080`) | `npm start` |

## 3. Baseline API Routes

- `GET /healthz`, `GET /api/v1/health` — liveness probe
- `GET /readyz` — readiness probe (`schemaVersion`, `liveProviderReady`, `submissionFreeze`)
- `GET /api/v1/features` — runtime feature flags
- `GET /api/v1/demo` — clearly labeled static Demo Workspace fixture
- `GET|POST /api/v1/workspaces` — owner-scoped CRUD (`Idempotency-Key` supported on `POST`)
- `GET|PATCH|DELETE /api/v1/workspaces/:workspaceId` — owner-scoped workspace management
- `POST /api/v1/workspaces/:workspaceId/runs` — owner-scoped SSE agent run
- `GET /api/v1/workspaces/:workspaceId/runs/:runId` — owner-scoped run retrieval
- `POST /api/v1/runs/stream` — direct SSE 13-stage agent run stream
- `GET /api/v1/workspaces/:workspaceId/export`, `POST /api/v1/export` — bounded 7-file ZIP export
- `POST /api/v1/hygiene-check` — feature-flagged offline static submission hygiene check

## 4. Baseline Known Risks & Rollback Strategy

- **Rollback Strategy:** All Prompt 2 schema additions (`solutionOptions`, `adrs`, `rubricScaleLabel`, `rubricSourceNote`, `sourceType`, `humanApprovals`) are strictly optional with safe defaults; existing Firestore documents and `firestore.rules` remain 100% compatible.
- **Emergency Freeze:** Set `SUBMISSION_FREEZE=true` to disable optional experimental endpoints (`POST /api/v1/hygiene-check`) while preserving core planning, Demo Mode, and ZIP export.

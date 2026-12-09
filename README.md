# BuildPilot — From Problem Statement to Evidence-Backed Execution Plan

> **Repository Description:** BuildPilot: AI engineering-planning agent turning problem statements and rubrics into cited architectures, ADRs, execution plans, and submission-ready ZIP packs.

BuildPilot is an AI engineering-planning agent that converts a hackathon problem statement, judging rubric, time limit, and team constraints into a research-backed engineering dossier, compared solution alternatives, Architecture Decision Records (ADRs), execution plan, deterministic quality gate, and downloadable 7-file submission pack.

- **Selected Hack2Skill Track**: **Build an AI Agent That Gets Things Done**
- **Live Preview App (AI Studio Cloud Run)**: https://ais-pre-rbwi6n722butwloqhgquqv-948019497900.asia-southeast1.run.app
- **Permanent Free Hosting**: Ready-to-deploy [`render.yaml`](./render.yaml) (Render Free Tier, no credit card) + [`DEPLOYMENT.md`](./DEPLOYMENT.md)
- **GitHub Wiki & Repo Metadata**: [`wiki/Home.md`](./wiki/Home.md) · [`docs/GITHUB_REPO_METADATA.md`](./docs/GITHUB_REPO_METADATA.md)
- **License**: Apache License 2.0 (preserved verbatim in [`LICENSE`](./LICENSE))

---

## 1. The Problem & Target Users

Hackathon engineering teams routinely receive a broad problem statement, strict evaluation criteria, technical constraints, and a 24–72 hour deadline. Research, stack verification, architecture diagrams, task sequencing, testing strategy, and submission documentation get fragmented across browser tabs, chat threads, and spreadsheets—causing missed rubric requirements and unverified design decisions.

**Target Users**:
- Hackathon builders and team leads converting ambiguous briefs into concrete engineering plans under tight deadlines.
- Technical judges auditing how problem statements map to grounded research, architecture decisions, tests, and compliance evidence.

---

## 2. The Solution — Why BuildPilot Is an Agent (Not a Chatbot)

BuildPilot does not offer an open-ended chat box. Instead, it executes an **explicit, typed, bounded 13-stage state graph** that:
1. Validates and normalizes project constraints into a canonical brief.
2. Plans deduplicated search queries grouped across domain, stack feasibility, security, and accessibility.
3. Fans out bounded parallel **Google Search-grounded** lookups via `@google/genai`, canonicalizing URLs, classifying source types (`Official Docs`, `Standard`, `Research`, `Vendor Blog`, `Community`), and filtering malformed/unsafe citations.
4. Reflects on evidence gaps and conditionally routes at most **one** bounded follow-up pass before moving to synthesis.
5. Synthesizes structured specifications, Mermaid diagrams, a prioritized execution plan, and a criterion-by-criterion judging rubric matrix.
6. Executes a **deterministic programmatic quality gate** (never an LLM-invented score) that flags dangling citations, missing rubric coverage, or broken task dependencies.
7. Compiles and exports a verified **7-file Submission Pack ZIP** (`README.md`, `SOLUTION.md`, `ARCHITECTURE.md`, `EXECUTION_PLAN.md`, `TEST_PLAN.md`, `SECURITY.md`, `DEMO_SCRIPT.md`).

---

## 3. Core Outputs Produced Every Run

1. **Problem Brief** — problem summary, target users, context, hard constraints, explicit assumptions, and measurable outcomes.
2. **Solution Specification & Alternatives** — product concept, why it is an agent, 2–3 compared solution options with human-in-the-loop approval toggle, step-by-step user journey, MVP core features, out-of-scope items, and differentiators.
3. **Evidence Ledger** — source title, canonical HTTPS URL, domain, source classification, original-wording finding, retrieval date, and linked architectural decision.
4. **System Architecture & ADRs** — component responsibility matrix, data flow, versioned API contracts, persistence model, security boundaries, Architecture Decision Records with human approval controls, and interactive **Mermaid** diagrams.
5. **Execution Plan** — critical path, time-boxed milestones, prioritized tasks (`P0`/`P1`/`P2`), complexity bands (`S`/`M`/`L`), dependencies, traceability status progression, acceptance criteria, and one-click **CSV Export**.
6. **Quality Plan & Offline Submission Hygiene** — offline unit/integration test strategy, security controls, WCAG 2.2 AA acceptance criteria, operational checks, failure-mode recovery, deterministic Readiness Check (`Not Official Judging Score`), and an offline static README/secret-leak pre-flight checker.
7. **Judging-Rubric Traceability Matrix** — configurable scale and provenance (`official_event_doc`, `user_provided`, or `team_quality_target`) with paste-to-import support mapped to product features, modules, and verification evidence.
8. **Submission Pack ZIP** — one-click downloadable ZIP containing all 7 Markdown files plus individual clipboard copy controls.

---

## 4. System Architecture

BuildPilot is implemented as a **single-container modular monolith** serving the compiled React 19 SPA at `/` and versioned `/api/v1/*` endpoints from the same origin.

```mermaid
flowchart TB
  Browser[Builder / Judge Browser] --> SPA[React 19 Studio Workspace]
  SPA -->|Google Sign-In| Auth[Firebase Authentication]
  SPA -->|Eight-Pillar Owner Rules| FS[(Cloud Firestore)]
  SPA -->|HTTPS + Bearer ID Token + SSE| API[Express API Server]
  API --> Guard[Token Verifier + Zod Validation + Rate Limit]
  Guard --> Agent[13-Stage Bounded Agent Orchestrator]
  Agent -->|Structured JSON + Google Search| Gemini[Gemini 4 Flash via @google/genai]
  API --> Zip[JSZip Submission Pack Exporter]
```

| Layer | Responsibility | Key Modules |
| :--- | :--- | :--- |
| **Frontend Workspace** | Structured intake, live 13-stage SSE timeline, 7-tab dossier dashboard, Mermaid SVG rendering, Firestore history, and clearly-labeled Demo Mode. | `src/App.tsx`, `src/components/IntakeForm.tsx`, `src/components/LiveRunTimeline.tsx`, `src/components/DossierView.tsx`, `src/components/MermaidDiagram.tsx` |
| **API & Security Boundary** | Versioned `/api/v1` endpoints, Firebase ID token verification, per-user rate limiting, strict Zod validation, SSE streaming, secret redaction, and ZIP export. | `server.ts`, `server/api/app.ts`, `server/core/config.ts`, `server/core/security.ts`, `server/services/artifactService.ts` |
| **Agent Engine & Providers** | 13-stage bounded orchestrator, query deduplication, canonical URL evidence normalization, deterministic quality gate, Gemini provider, and offline `FakeAgentProvider`. | `server/agent/orchestrator.ts`, `server/agent/evidence.ts`, `server/agent/qualityGate.ts`, `server/providers/geminiProvider.ts`, `server/providers/fakeProvider.ts` |
| **Persistence & Rules** | User-scoped `users/{uid}/workspaces/{workspaceId}` and `runs/{runId}` documents with Eight-Pillar Firestore security rules. | `src/lib/firebase.ts`, `src/lib/workspaceStore.ts`, `firebase-blueprint.json`, `firestore.rules` |

---

## 5. Bounded 13-Stage Agent Workflow

```mermaid
flowchart LR
  S1[1. validate_brief] --> S2[2. decompose_requirements]
  S2 --> S3[3. plan_research]
  S3 --> S4[4. parallel_research]
  S4 --> S5[5. normalize_evidence]
  S5 --> S6[6. reflect_on_evidence]
  S6 --> S7{7. route_research}
  S7 -->|Material gap & pass < 2| S4
  S7 -->|Sufficient or cap reached| S8[8. synthesize_solution]
  S8 --> S9[9. design_architecture]
  S9 --> S10[10. map_rubric]
  S10 --> S11[11. create_execution_plan]
  S11 --> S12[12. quality_gate]
  S12 --> S13[13. generate_artifacts]
```

**Efficiency & Reliability Controls**:
- **Hard Query Ceiling**: Defaults to 3 initial searches and at most 2 follow-up searches (`BUILDPILOT_MAX_INITIAL_SEARCHES`, `BUILDPILOT_MAX_FOLLOWUP_SEARCHES`).
- **Hard Loop Ceiling**: At most **1** follow-up pass (`maxResearchPasses <= 2`), preventing infinite reflection loops.
- **Deduplication & Concurrency**: Case/whitespace-normalized query deduplication, bounded parallel worker pool (`<= 3`), request timeouts, exponential backoff with jitter, and short-TTL query caching keyed by normalized query, model, and prompt version.
- **Observable Operational Events**: The SSE stream emits stage start/completion timing and verified source highlights—never private model chain-of-thought.

---

## 6. Google Services Used & Rationale

| Google Service | Product Role in BuildPilot |
| :--- | :--- |
| **Gemini 4 Flash (`gemini-4-hydrogen`)** | Powers structured JSON synthesis (`responseSchema`) across decomposition, research planning, reflection, solution spec, architecture, rubric mapping, and execution planning. Configured centrally via `GEMINI_MODEL`. |
| **Grounding with Google Search** | Grounds architectural and domain research in live authoritative documentation and extracts verifiable `groundingChunks` URLs for the Evidence Ledger. |
| **Firebase Authentication** | Google Sign-In for builder identity; backend verifies Firebase Bearer ID tokens (`firebase-admin/auth`) without trusting client-supplied UIDs. |
| **Cloud Firestore** | Persists user-scoped workspaces and compact run snapshots under `users/{uid}/workspaces/{workspaceId}/runs/{runId}` governed by hardened `firestore.rules`. |
| **Google Cloud Run & Secret Manager** | Runs the single non-root container bound to `$PORT` with `GEMINI_API_KEY` injected via Secret Manager (see `DEPLOYMENT.md`). |

---

## 7. Tech Stack & Repository Structure

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons, Mermaid.
- **Backend**: Node.js 22, Express, TypeScript (`tsx`), `@google/genai`, `firebase-admin/auth`, Zod, JSZip.
- **Quality & Ops**: Vitest, Supertest, React Testing Library, ESLint + `@firebase/eslint-plugin-security-rules`, multi-stage Cloud Run `Dockerfile`, GitHub Actions CI.

```text
.
├── server.ts                      # Express + Vite dev / static prod entrypoint
├── server/
│   ├── agent/                     # orchestrator.ts, evidence.ts, qualityGate.ts
│   ├── api/                       # Versioned /api/v1 routes & SSE streaming
│   ├── core/                      # config.ts, security.ts, logging.ts
│   ├── providers/                 # geminiProvider.ts & offline fakeProvider.ts
│   ├── repositories/              # Owner-scoped workspace repository
│   └── services/                  # 7-file Markdown compiler & JSZip exporter
├── shared/                        # Zod schemas, Demo fixture & offline hygiene checker
├── src/                           # React 19 Studio UI, Mermaid renderer, Firestore store
├── tests/                         # Offline unit, API integration, docs consistency & UI tests
├── docs/                          # Evaluator docs (Architecture, ADRs, API, Cost, Runbook, Repo Metadata)
├── wiki/                          # Ready-to-publish GitHub Wiki pages & _Sidebar.md
├── firestore.rules                # Eight-Pillar Firestore security rules
├── firebase-blueprint.json        # Synchronized Firestore data blueprint
├── Dockerfile                     # Multi-stage non-root Cloud Run / Render container
├── render.yaml                    # 1-click free permanent hosting on Render (no credit card)
├── DEPLOYMENT.md                  # Render Free Tier, AI Studio & Cloud Run deployment guide
├── SECURITY.md                    # Security policy & vulnerability disclosure
├── CONTRIBUTING.md                # Contribution & single-branch hygiene rules
├── SUBMISSION_CHECKLIST.md        # Hack2Skill compliance verification checklist
└── .github/workflows/             # CI tests, security hygiene & 10 MB size gate
```

### Documentation & GitHub Wiki Index

- **GitHub Wiki**: [`wiki/Home.md`](./wiki/Home.md) · [`wiki/Architecture-and-Agent-Workflow.md`](./wiki/Architecture-and-Agent-Workflow.md) · [`wiki/Evaluator-Alignment-and-Rubric-Traceability.md`](./wiki/Evaluator-Alignment-and-Rubric-Traceability.md) · [`wiki/Security-and-Privacy.md`](./wiki/Security-and-Privacy.md) · [`wiki/Deployment-and-Free-Hosting.md`](./wiki/Deployment-and-Free-Hosting.md) · [`wiki/Demo-Walkthrough.md`](./wiki/Demo-Walkthrough.md)
- **Engineering Docs**: [`docs/BASELINE_AUDIT.md`](./docs/BASELINE_AUDIT.md) · [`docs/STATUS.md`](./docs/STATUS.md) · [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) · [`docs/API_REFERENCE.md`](./docs/API_REFERENCE.md) · [`docs/REQUIREMENTS_TRACEABILITY.md`](./docs/REQUIREMENTS_TRACEABILITY.md) · [`docs/TECHNICAL_DECISIONS.md`](./docs/TECHNICAL_DECISIONS.md) · [`docs/COST_AND_QUOTA_MODEL.md`](./docs/COST_AND_QUOTA_MODEL.md) · [`docs/OPERATIONS_RUNBOOK.md`](./docs/OPERATIONS_RUNBOOK.md) · [`docs/KNOWN_LIMITATIONS.md`](./docs/KNOWN_LIMITATIONS.md) · [`docs/IMPLEMENTATION_DECISIONS.md`](./docs/IMPLEMENTATION_DECISIONS.md) · [`docs/GITHUB_REPO_METADATA.md`](./docs/GITHUB_REPO_METADATA.md)

---

## 8. Local Setup, Environment Variables & Deployment

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (never commit .env)
cp .env.example .env
# Set GEMINI_API_KEY in .env for live Gemini 4 Flash + Google Search runs.
# Demo Mode and all automated tests work with zero API keys.

# 3. Run development server (http://localhost:3000)
npm run dev
```

### Environment Variables (`.env.example`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(blank)* | Server-only Gemini Developer API key (never exposed to browser). |
| `GEMINI_MODEL` | `gemini-4-hydrogen` | Active Gemini model alias (retired models automatically guard-fallback). |
| `BUILDPILOT_MAX_INITIAL_SEARCHES` | `3` | Hard ceiling for pass-1 deduplicated search queries (`1–5`). |
| `BUILDPILOT_MAX_FOLLOWUP_SEARCHES` | `2` | Hard ceiling for reflection follow-up queries (`0–3`). |
| `BUILDPILOT_MAX_RESEARCH_PASSES` | `2` | Maximum total passes (`1–2`, i.e., at most 1 follow-up loop). |
| `BUILDPILOT_MAX_CONCURRENCY` | `3` | Bounded parallel search worker pool size (`1–4`). |
| `BUILDPILOT_REQUEST_TIMEOUT_MS` | `45000` | Upstream Gemini call timeout in milliseconds. |
| `BUILDPILOT_RATE_LIMIT_PER_MIN` | `6` | Sliding-window per-user run limit per minute. |
| `SUBMISSION_FREEZE` | `false` | When `true`, locks down experimental endpoints (`POST /api/v1/hygiene-check`). |
| `BUILDPILOT_FEATURE_EVALUATION_WORKSPACE` | `true` | Enables rubric provenance and traceability workspace features. |
| `BUILDPILOT_FEATURE_REPO_HYGIENE_CHECKER` | `true` | Enables static offline hygiene checker endpoint (overridden by `SUBMISSION_FREEZE`). |
| `BUILDPILOT_FEATURE_ADR_STUDIO` | `true` | Enables Architecture Decision Record approval workflow. |
| `APP_ENV` / `PORT` / `AUTH_REQUIRED` | `development` / `3000` / `false` | Runtime environment, HTTP listener port, and strict stream auth toggle. |
| `FIREBASE_PROJECT_ID` / `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_REGION` | *(optional)* | Project ID for server-side Firebase ID token verification and Cloud Run target region. |
| `ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:8080` | Local development CORS allowlist (production serves same-origin). |
| `VITE_FIREBASE_API_KEY` / `VITE_FIREBASE_AUTH_DOMAIN` / `VITE_FIREBASE_PROJECT_ID` / `VITE_FIREBASE_APP_ID` / `VITE_FIREBASE_DATABASE_ID` | *(optional)* | Optional public Firebase Web SDK overrides when not using `firebase-applet-config.json`. |

### Health & Readiness Endpoints

- `GET /healthz` and `GET /api/v1/health` — liveness probe (zero secret leakage).
- `GET /readyz` — readiness probe reporting `schemaVersion`, `liveProviderReady`, `demoModeAvailable`, and `submissionFreeze`.
- `GET /api/v1/features` — runtime feature flags.

### Firebase, Render Free Tier & Cloud Run Deployment
- Public Firebase Web configuration is loaded from `firebase-applet-config.json` (and optional `VITE_FIREBASE_*` overrides).
- Firestore Security Rules live in [`firestore.rules`](./firestore.rules) and enforce `email_verified == true`, strict `ownerId == request.auth.uid`, immutable terminal runs, and separate `brief.humanApprovals` persistence.
- See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for permanent free hosting via [`render.yaml`](./render.yaml) (no credit card required) and Google Cloud Run + Secret Manager deployment commands.

---

## 9. Running Tests, Lint, Type Checks & Builds

All automated checks run **completely offline** without paid Gemini API keys, Firebase credentials, or GCP access:

```bash
npm run typecheck   # Strict TypeScript check across frontend, shared, server, and tests
npm run lint        # ESLint + React Hooks + @firebase/eslint-plugin-security-rules
npm test            # Vitest unit, bounded-graph, API ownership integration & frontend a11y tests
npm run build       # Production Vite SPA bundle
```

---

## 10. Security Model & Known Limitations

- **Server-Only Secrets**: `GEMINI_API_KEY` is never exposed to the browser, committed to Git, or logged; `redactSecrets()` scrubs key patterns and Bearer JWTs from logs and error envelopes.
- **Strict Authorization**: Protected workspace routes verify Firebase Bearer ID tokens and scope every query to the verified `uid`; Firestore security rules independently enforce owner-only access.
- **Prompt-Injection & XSS Defenses**: Problem briefs and retrieved web snippets are wrapped in `<untrusted_brief>` / `<untrusted_web_evidence>` data delimiters, model-generated code is never executed, external citation links validate strictly as `http:`/`https:`, and Mermaid runs in `securityLevel: 'strict'`.
- **Known Limitations**:
  - Guest Demo Mode displays static fixture data (clearly labeled) and does not execute live web search or persist to Firestore.
  - Cloud Run live deployment requires user-authorized GCP project billing, Artifact Registry, and Secret Manager access (documented honestly in `DEPLOYMENT.md`).

---

## 11. 2–3 Minute Judge Demo Script

1. **0:00–0:30 — Workspace Home & Instant Demo**: Open BuildPilot, note the clear problem promise, and click **Open Demo Workspace** to inspect a complete 8-output dossier immediately (notice the explicit Demo Fixture disclosure banner).
2. **0:30–1:15 — Evidence Ledger, Architecture & Quality Gate**: Switch across tabs via mouse or keyboard (`ArrowRight`), open a verified canonical HTTPS source in a new tab, inspect the rendered Mermaid System & Agent Workflow diagrams, and review the deterministic **BuildPilot Readiness Check (Not Official Judging Score)** alongside the 6-parameter Judging Rubric Matrix.
3. **1:15–2:05 — Create Live Project Blueprint**: Click **Create Project Blueprint**, load a sample preset or enter a custom problem statement, adjust rubric criteria, and run the 13-stage agent to observe live SSE stage timings, verified source highlights, and cancel/retry controls.
4. **2:05–2:45 — Submission Pack Export & Offline CI**: Open the **Submission Pack** tab, preview all 7 Markdown artifacts, click **Download Submission ZIP**, and note `npm test` passing offline with zero API keys.

---

## 12. Six-Parameter Judging Evidence Matrix

| Parameter | Concrete Verification Evidence in This Repository |
| :--- | :--- |
| **1. Code Quality** | Modular separation (`shared/`, `server/core/`, `server/agent/`, `server/providers/`, `server/api/`, `src/components/`), strict TypeScript (`npm run typecheck`), ESLint (`npm run lint`), and `docs/IMPLEMENTATION_DECISIONS.md`. |
| **2. Security** | Server-side `GEMINI_API_KEY` only, `.env.example`, `server/core/security.ts` (Firebase token verification, secret redaction, rate limiter), hardened `firestore.rules` linted with `@firebase/eslint-plugin-security-rules`, and cross-user isolation tests in `tests/integration/api.test.ts`. |
| **3. Efficiency** | Bounded search budgets (`maxInitialSearches=3`, `maxFollowUpSearches=2`), query deduplication (`server/agent/evidence.ts`), bounded parallel concurrency (`<= 3`), hard max 1 follow-up loop (`server/agent/orchestrator.ts`), query TTL cache, and single-container Cloud Run `Dockerfile`. |
| **4. Testing** | Offline Vitest suite (`tests/unit/configAndSecurity.test.ts`, `tests/unit/evidenceAndAgent.test.ts`, `tests/integration/api.test.ts`, `tests/frontend/app.test.tsx`) powered by deterministic `FakeAgentProvider` and enforced in `.github/workflows/ci.yml`. |
| **5. Accessibility** | Semantic HTML landmarks (`header`, `aside`, `nav`, `main`), keyboard `ArrowLeft`/`ArrowRight` tablist in `src/components/DossierView.tsx`, inline `role="alert"` form errors in `src/components/IntakeForm.tsx`, visible cobalt focus rings, WCAG AA contrast, and `prefers-reduced-motion` in `src/index.css`. |
| **6. Problem-Statement Alignment** | Dedicated **Build an AI Agent That Gets Things Done** workflow producing all 8 required artifacts, deterministic readiness gate (clearly not an official score), 6-parameter traceability matrix, and `SUBMISSION_CHECKLIST.md`. |

---

## 13. License & Attribution

Licensed under the **Apache License, Version 2.0** (see [`LICENSE`](./LICENSE)). Built in a clean-room workspace starting from the supplied Apache 2.0 license notice.

# BuildPilot Wiki

> **Repository Description:** BuildPilot: AI engineering-planning agent turning problem statements and rubrics into cited architectures, ADRs, execution plans, and submission-ready ZIP packs.

**Primary Track:** Build an AI Agent That Gets Things Done  
**Live Preview App:** https://ais-pre-rbwi6n722butwloqhgquqv-948019497900.asia-southeast1.run.app

## What BuildPilot Does

BuildPilot converts a hackathon problem statement, time budget, team constraints, and judging rubric into an auditable engineering dossier:

1. **Problem Brief** — target users, operational context, hard constraints, assumptions, and measurable outcomes.
2. **Solution Specification & Alternatives** — product concept, why it is an agent workflow (not a generic chatbot), 2–3 compared solution options with human approval controls, MVP scope, and out-of-scope limits.
3. **Evidence Ledger** — canonicalized HTTPS sources from bounded Google Search grounding with source-type tags and decision links.
4. **System Architecture & ADRs** — rendered Mermaid topology & workflow diagrams, component responsibilities, API contracts, security boundaries, and Architecture Decision Records with human approval status.
5. **Execution Plan** — milestones, critical path, dependency-ordered backlog, progress status tracking, and CSV export.
6. **Quality Gate & Submission Hygiene** — deterministic programmatic verification (`BuildPilot Readiness Check — Not Official Judging Score`) plus an offline static README/secret-leak pre-flight check.
7. **Judging-Rubric Traceability Matrix** — maps every supplied rubric criterion (preserving provenance: `official_event_doc`, `user_provided`, or `team_quality_target`) to features, modules, and tests.
8. **Submission Pack ZIP** — downloadable archive containing `README.md`, `SOLUTION.md`, `ARCHITECTURE.md`, `EXECUTION_PLAN.md`, `TEST_PLAN.md`, `SECURITY.md`, and `DEMO_SCRIPT.md`.

## Wiki Pages

- **[[Architecture-and-Agent-Workflow|Architecture & 13-Stage Agent]]** — Modular monolith topology, 13-stage bounded state graph, and immutable run audit log.
- **[[Evaluator-Alignment-and-Rubric-Traceability|Evaluator Alignment & Rubric]]** — Configurable rubric provenance, non-official readiness estimates, and human-in-the-loop approvals.
- **[[Security-and-Privacy|Security & Privacy]]** — Firebase ID token verification, Eight-Pillar Firestore rules, secret redaction, and untrusted input boundaries.
- **[[Deployment-and-Free-Hosting|Deployment & Free Hosting]]** — Free permanent hosting via Render (`render.yaml`), AI Studio Cloud Run preview, and Docker instructions.
- **[[Demo-Walkthrough|3-Minute Judge Demo]]** — Step-by-step live walkthrough and zero-credential Demo Mode guide.

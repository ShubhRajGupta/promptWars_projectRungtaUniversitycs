# BuildPilot — Hack2Skill Submission Compliance Checklist

| Rule / Evaluation Requirement | Status | Verification Evidence |
| :--- | :--- | :--- |
| **Selected Track Alignment** (`Build an AI Agent That Gets Things Done`) | Verified | 13-stage bounded engineering-planning agent producing 8 structured outputs (`server/agent/orchestrator.ts`, `README.md`). |
| **Root `README.md` Complete** | Verified | Covers problem, target users, agent workflow, Mermaid diagrams, Google services, local/Firebase/Cloud Run setup, offline testing, security model, 2–3 min demo script, and 6-parameter judging matrix. |
| **Apache 2.0 `LICENSE` Preserved** | Verified | Original root `LICENSE` retained verbatim without altering ownership or terms. |
| **No Hardcoded Secrets or `.env` Committed** | Verified | `.env.example` contains placeholders only; `.gitignore` blocks `.env`, `*.key`, `*service-account*.json`; CI secret scan in `.github/workflows/ci.yml`. |
| **Repository Size Below 10 MB** | Verified | Tracked source footprint verified via `git ls-files` / `du` check and enforced in CI (`< 10,485,760` bytes). |
| **Single Submission Branch Policy** | Verified | No extra feature or development branches created. |
| **Code Quality** | Verified | Strict TypeScript (`npm run typecheck`), ESLint (`npm run lint`), modular architecture (`docs/IMPLEMENTATION_DECISIONS.md`). |
| **Security** | Verified | Server-only `GEMINI_API_KEY`, Firebase Bearer ID token verification, Eight-Pillar `firestore.rules`, secret redaction, prompt-injection delimiters, and cross-user isolation tests. |
| **Efficiency** | Verified | Query deduplication, bounded concurrency (`<= 3`), hard query ceiling (`3 initial + 2 follow-up`), max 1 follow-up loop, and single-container `Dockerfile`. |
| **Testing (Offline Runnable)** | Verified | `npm test` runs Vitest unit, workflow, Supertest API integration, ownership isolation, and React Testing Library accessibility tests with zero paid API keys. |
| **Accessibility** | Verified | Semantic landmarks, keyboard-operable tabs, visible focus indicators, WCAG AA contrast, explicit text status labels, and `prefers-reduced-motion` support. |
| **Honest Readiness & Deployment Reporting** | Verified | Quality gate explicitly labeled *BuildPilot Readiness Check (Not Official Judging Score)*; `DEPLOYMENT.md` reports honest Cloud Run prerequisites without fabricating URLs. |

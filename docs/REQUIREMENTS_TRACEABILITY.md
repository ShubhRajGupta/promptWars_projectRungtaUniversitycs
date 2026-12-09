# Requirements & Rubric Traceability

BuildPilot maps core engineering quality parameters directly to implemented modules and automated offline verification:

| Quality Parameter | Product Capability | Key Modules | Automated Verification |
| :--- | :--- | :--- | :--- |
| **Code Quality** | Shared Zod contracts, modular Express/Agent/UI layers, strict TS | `shared/schemas.ts`, `server/agent/orchestrator.ts`, `src/components/` | `npm run lint` (`tsc --noEmit && eslint .`) |
| **Security** | Server-only Gemini key, Firebase ID token check, Eight-Pillar Firestore rules, secret redaction, URL/ZIP allowlists | `server/core/security.ts`, `firestore.rules`, `.env.example` | `tests/unit/configAndSecurity.test.ts`, `tests/unit/firestoreRules.test.ts`, `tests/integration/api.test.ts` |
| **Efficiency** | Deduplicated search queries, hard query ceiling, bounded concurrency, max 1 follow-up loop, 10-minute search cache | `server/agent/evidence.ts`, `server/agent/orchestrator.ts`, `server/providers/geminiProvider.ts` | `tests/unit/evidenceAndAgent.test.ts` |
| **Testing** | 100% offline Vitest unit, workflow, API integration, docs consistency, and frontend accessibility tests | `tests/unit/`, `tests/integration/`, `tests/frontend/` | `npm test` (zero paid API calls) |
| **Accessibility** | Semantic landmarks, keyboard tab navigation (`ArrowLeft`/`ArrowRight`), WCAG AA contrast, `prefers-reduced-motion` | `src/index.css`, `src/components/IntakeForm.tsx`, `src/components/DossierView.tsx` | `tests/frontend/app.test.tsx` |
| **Problem-Statement Alignment** | End-to-end 13-stage engineering dossier, solution alternatives, ADRs, human approvals, hygiene check, 7-file ZIP export | `server/services/artifactService.ts`, `shared/hygieneChecker.ts`, `wiki/Home.md` | `tests/unit/docsConsistency.test.ts`, `tests/integration/api.test.ts` |

> **Truthfulness Note:** Official event scoring weights are not published or assumed. Users can paste official event criteria verbatim into BuildPilot's Intake form and label each criterion's provenance (`official_event_doc`, `user_provided`, or `team_quality_target`).

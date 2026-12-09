import type { BlueprintDossier } from '../schemas.js';

export const DEMO_ENGINEERING_PLAN: Pick<
  BlueprintDossier,
  'architecture' | 'executionPlan' | 'qualityPlan' | 'rubricMatrix' | 'qualityGate'
> = {
  architecture: {
    overview:
      'A modular single-container TypeScript monolith serving the compiled React 19 SPA and versioned /api/v1 Express routes from the same origin, with user-scoped Cloud Firestore persistence and server-side Gemini 4 Flash orchestration.',
    components: [
      {
        name: 'React 19 Studio Workspace',
        layer: 'Frontend',
        responsibility: 'Intake validation, live SSE stage timeline, 7-tab dossier inspection, Mermaid rendering, and ZIP download.',
        technology: 'React 19, TypeScript, Tailwind CSS v4, Mermaid',
      },
      {
        name: 'Express API & Security Middleware',
        layer: 'API',
        responsibility: 'Firebase ID token verification, Zod schema validation, per-user rate limiting, SSE streaming, and safe error envelopes.',
        technology: 'Node.js 22, Express, Zod, firebase-admin/auth',
      },
      {
        name: '13-Stage Bounded Agent Orchestrator',
        layer: 'Agent',
        responsibility: 'Deterministic state transitions, query deduplication, bounded parallel grounding, reflection routing, and programmatic quality gate.',
        technology: 'TypeScript State Graph, @google/genai (gemini-4-hydrogen)',
      },
      {
        name: 'Submission Pack Exporter',
        layer: 'API',
        responsibility: 'Compiles validated Markdown artifacts into a size-bounded ZIP download archive.',
        technology: 'JSZip',
      },
      {
        name: 'Cloud Firestore & Security Rules',
        layer: 'Data',
        responsibility: 'Stores user-scoped workspaces and compact run snapshots under users/{uid}/workspaces/{id}.',
        technology: 'Cloud Firestore, Eight-Pillar firestore.rules',
      },
      {
        name: 'Google Cloud Run Runtime',
        layer: 'Infrastructure',
        responsibility: 'Runs the single non-root container bound to $PORT with Secret Manager environment injection.',
        technology: 'Docker multi-stage build, Cloud Run, Secret Manager',
      },
    ],
    adrs: [
      {
        id: 'ADR-01',
        title: 'De-Identified Protocol Inputs Instead of Live PHI Ingestion',
        context:
          'Hospital discharge workflows touch sensitive health data, while a 48-hour hackathon cannot execute a full BAA/EHR security accreditation.',
        decision:
          'Restrict CareBridge inputs to de-identified care pathways and clinic operational constraints, validated via Zod before any Gemini request.',
        alternativesConsidered: ['Direct FHIR R4 patient feed ingestion', 'Unvalidated free-text notes'],
        tradeoffs:
          'Eliminates accidental PHI leakage to external APIs while requiring nurses to apply the generated checklist inside their existing hospital chart.',
        evidenceIds: ['ev-owasp-asvs', 'ev-ahrq-red'],
      },
      {
        id: 'ADR-02',
        title: 'Single-Container Modular Monolith with Immutable Run Audit Log',
        context:
          'A 3-person team needs fast deployment, strong security boundaries, and clear separation between AI drafts and human sign-off.',
        decision:
          'Deploy React SPA + Express API in one non-root container, keep completed Firestore run snapshots immutable, and store human approvals separately on the workspace brief.',
        alternativesConsidered: ['Multi-container microservices', 'Overwriting run documents in place'],
        tradeoffs:
          'Minimizes operational failure points and guarantees auditable provenance between AI generation and human approval.',
        evidenceIds: ['ev-cloud-run-sec'],
      },
      {
        id: 'ADR-03',
        title: 'Bounded Google Search Grounding with Max 1 Reflection Follow-Up',
        context:
          'Unbounded agent loops create unpredictable latency, quota spikes, and timeout failures during live demonstrations.',
        decision:
          'Cap initial lookups at 3 deduplicated queries, allow at most 1 reflection-triggered follow-up pass (max 2 queries), and cache identical queries per TTL.',
        alternativesConsidered: ['Unbounded ReAct search loops', 'Static ungrounded LLM prompting'],
        tradeoffs:
          'Delivers predictable sub-minute execution and verifiable citations while explicitly logging remaining evidence gaps as engineering assumptions.',
        evidenceIds: ['ev-gemini-grounding'],
      },
    ],
    dataFlow: [
      '1. Authenticated coordinator submits validated brief from the browser workspace.',
      '2. Workspace metadata saves to Cloud Firestore under users/{uid}/workspaces/{workspaceId}.',
      '3. Client opens SSE stream to POST /api/v1/runs/stream with Firebase Bearer ID token.',
      '4. Server verifies token, enforces rate limit, and executes the 13-stage bounded agent graph.',
      '5. Parallel research calls Gemini 4 Flash with Google Search grounding; citations are canonicalized and deduplicated.',
      '6. Final BlueprintDossier streams to the client, saves to Firestore runs/{runId}, and becomes exportable via POST /api/v1/export.',
    ],
    apiContracts: [
      {
        method: 'GET',
        path: '/api/v1/health',
        auth: 'Public (no secrets exposed)',
        purpose: 'Lightweight liveness and readiness probe for Cloud Run.',
      },
      {
        method: 'GET',
        path: '/api/v1/demo',
        auth: 'Public (explicit fixture flag)',
        purpose: 'Returns the clearly labeled read-only Demo Workspace and dossier for judges.',
      },
      {
        method: 'POST',
        path: '/api/v1/runs/stream',
        auth: 'Firebase Bearer ID Token (verified server-side)',
        purpose: 'Runs the 13-stage agent workflow and streams structured SSE progress events.',
      },
      {
        method: 'POST',
        path: '/api/v1/export',
        auth: 'Validated artifact payload',
        purpose: 'Packages the 7 generated Markdown artifacts into a bounded ZIP archive.',
      },
      {
        method: 'GET',
        path: '/api/v1/workspaces/:workspaceId',
        auth: 'Firebase Bearer ID Token + strict ownerId match',
        purpose: 'Retrieve an owned workspace and its latest run snapshot.',
      },
      {
        method: 'DELETE',
        path: '/api/v1/workspaces/:workspaceId',
        auth: 'Firebase Bearer ID Token + strict ownerId match',
        purpose: 'Delete an owned workspace and associated run metadata.',
      },
    ],
    persistenceModel:
      'Hierarchical user-scoped documents: users/{uid}/workspaces/{workspaceId} and users/{uid}/workspaces/{workspaceId}/runs/{runId} with schemaVersion=1, UTC serverTimestamp() integrity, and compact bounded arrays.',
    securityBoundaries: [
      'Browser never receives GEMINI_API_KEY or Firebase Admin private keys.',
      'All protected API routes derive uid exclusively from verified Firebase Bearer tokens.',
      'Firestore rules enforce email_verified, strict key allowlists, size bounds, and immutable ownerId/createdAt.',
      'Untrusted problem text and web snippets are isolated in data delimiters and never executed.',
    ],
    deploymentTopology:
      'Single multi-stage Docker container (non-root node user) on Google Cloud Run serving static Vite assets at / and Express API routes at /api/v1 on $PORT (default 8080).',
    systemMermaid: `flowchart TB
  User[Coordinator / Judge Browser] --> SPA[React 19 Studio SPA]
  SPA -->|Google Sign-In| Auth[Firebase Auth]
  SPA -->|Owner-Scoped Rules| FS[(Cloud Firestore)]
  SPA -->|HTTPS + Bearer Token + SSE| API[Express API Server]
  API --> Gate[Auth Verify + Zod + Rate Limit]
  Gate --> Graph[13-Stage Agent Orchestrator]
  Graph -->|Structured JSON + Search| Gemini[Gemini 4 Flash + Google Search]
  API --> Zip[ZIP Submission Pack Exporter]`,
    workflowMermaid: `flowchart LR
  V[1. validate_brief] --> D[2. decompose]
  D --> P[3. plan_research]
  P --> PR[4. parallel_research]
  PR --> N[5. normalize_evidence]
  N --> R[6. reflect_on_evidence]
  R --> RT{7. route_research}
  RT -->|Gap & pass < 2| PR
  RT -->|Sufficient| S[8. synthesize_solution]
  S --> A[9. design_architecture]
  A --> M[10. map_rubric]
  M --> E[11. create_execution_plan]
  E --> Q[12. quality_gate]
  Q --> G[13. generate_artifacts]`,
  },
  executionPlan: {
    criticalPath: [
      'T-01: Domain & Zod validation contracts',
      'T-02: Bounded Gemini + Google Search provider & fake test double',
      'T-03: 13-stage agent orchestrator with SSE streaming',
      'T-05: Dossier dashboard, Mermaid renderer, and ZIP export',
      'T-07: Offline Vitest suite & Cloud Run container build',
    ],
    milestones: [
      {
        id: 'M1',
        name: 'Contracts & Security Foundation',
        window: 'Hours 0–10',
        objective: 'Lock schemas, auth verification, Firestore rules, and offline test harness.',
        deliverables: ['Zod schemas', 'Firestore rules', 'Config & secret redaction'],
      },
      {
        id: 'M2',
        name: 'Bounded Grounded Agent Engine',
        window: 'Hours 10–24',
        objective: 'Implement all 13 workflow nodes with query budgets, deduplication, and deterministic quality gate.',
        deliverables: ['Agent state graph', 'Gemini + Search provider', 'Deterministic quality gate'],
      },
      {
        id: 'M3',
        name: 'Engineering Workspace & Export UI',
        window: 'Hours 24–38',
        objective: 'Build accessible intake, live timeline, 7-tab dossier, Mermaid diagrams, and ZIP download.',
        deliverables: ['React studio UI', 'SSE client with cancel/retry', 'ZIP submission exporter'],
      },
      {
        id: 'M4',
        name: 'Verification, Docs & Cloud Run Packaging',
        window: 'Hours 38–48',
        objective: 'Pass offline CI suite, audit repository size, finalize README, and build container.',
        deliverables: ['Passing Vitest & lint', 'Dockerfile & CI workflow', 'Judge demo rehearsal'],
      },
    ],
    tasks: [
      {
        id: 'T-01',
        title: 'Define Zod domain schemas and API contracts',
        milestoneId: 'M1',
        priority: 'P0',
        complexity: 'S',
        ownerRole: 'Backend Lead',
        dependencies: [],
        acceptanceCriteria: 'All API inputs/outputs validate strictly and reject oversized or invalid payloads.',
      },
      {
        id: 'T-02',
        title: 'Implement Gemini 4 Flash provider with Search grounding & offline fake',
        milestoneId: 'M2',
        priority: 'P0',
        complexity: 'M',
        ownerRole: 'AI Systems Engineer',
        dependencies: ['T-01'],
        acceptanceCriteria: 'Server-side calls enforce timeouts, retries, and never crash at import if key is missing.',
      },
      {
        id: 'T-03',
        title: 'Build 13-stage agent orchestrator with bounded follow-up routing',
        milestoneId: 'M2',
        priority: 'P0',
        complexity: 'L',
        ownerRole: 'AI Systems Engineer',
        dependencies: ['T-02'],
        acceptanceCriteria: 'Graph emits typed SSE events, deduplicates queries, and enforces max 1 follow-up pass.',
      },
      {
        id: 'T-04',
        title: 'Implement deterministic quality gate and 7-file Markdown compiler',
        milestoneId: 'M2',
        priority: 'P0',
        complexity: 'M',
        ownerRole: 'Backend Lead',
        dependencies: ['T-03'],
        acceptanceCriteria: 'Programmatic checks catch missing citations or rubric gaps without LLM hallucination.',
      },
      {
        id: 'T-05',
        title: 'Build accessible React workspace, live timeline, and Mermaid dossier views',
        milestoneId: 'M3',
        priority: 'P0',
        complexity: 'L',
        ownerRole: 'Frontend Lead',
        dependencies: ['T-01', 'T-03'],
        acceptanceCriteria: 'Keyboard navigation, WCAG AA contrast, cancel/retry states, and live evidence filtering work cleanly.',
      },
      {
        id: 'T-06',
        title: 'Wire Firebase Google Sign-In, Firestore rules, and Demo Mode',
        milestoneId: 'M3',
        priority: 'P1',
        complexity: 'M',
        ownerRole: 'Full-Stack Engineer',
        dependencies: ['T-05'],
        acceptanceCriteria: 'Signed-in users persist private workspaces; Demo Mode works read-only without credentials.',
      },
      {
        id: 'T-07',
        title: 'Create offline Vitest unit, integration, ownership, and UI test suites',
        milestoneId: 'M4',
        priority: 'P0',
        complexity: 'M',
        ownerRole: 'QA & Security Lead',
        dependencies: ['T-04', 'T-06'],
        acceptanceCriteria: 'All automated tests pass offline with zero external API keys.',
      },
      {
        id: 'T-08',
        title: 'Package multi-stage Cloud Run Dockerfile, CI pipeline, and judge README',
        milestoneId: 'M4',
        priority: 'P1',
        complexity: 'S',
        ownerRole: 'DevOps Lead',
        dependencies: ['T-07'],
        acceptanceCriteria: 'Container starts on $PORT, repo stays below 10 MB, and all 6 rubric parameters are documented.',
      },
    ],
  },
  qualityPlan: {
    unitAndIntegrationTests: [
      {
        suite: 'Config & Schema Validation',
        scope: 'Missing API key handling, invalid tracks, oversized problem statements, secret redaction.',
        offlineStrategy: 'Pure Vitest unit tests with synthetic environment overrides.',
      },
      {
        suite: 'Agent Graph & Evidence Integrity',
        scope: 'Query deduplication, search ceiling enforcement, malformed grounding metadata, max 1 follow-up loop.',
        offlineStrategy: 'Deterministic FakeAgentProvider implementing the exact provider interface.',
      },
      {
        suite: 'API & Cross-User Isolation',
        scope: 'Health probe, 401 unauthorized rejection, User A vs User B workspace isolation, SSE stream & ZIP verification.',
        offlineStrategy: 'Supertest against Express app with in-memory WorkspaceRepository and mock token verifier.',
      },
      {
        suite: 'Frontend Accessibility & State Tests',
        scope: 'Intake inline validation, keyboard tab navigation, safe external link attributes, Demo Mode banner.',
        offlineStrategy: 'Vitest + jsdom + React Testing Library.',
      },
    ],
    securityControls: [
      {
        control: 'Server-side Firebase ID Token Verification',
        enforcementLayer: 'Express auth middleware',
        verificationMethod: 'Integration tests verify missing/invalid Bearer tokens receive HTTP 401.',
      },
      {
        control: 'Owner-Scoped Firestore Rules',
        enforcementLayer: 'firestore.rules (Eight Pillars)',
        verificationMethod: 'Static lint with @firebase/eslint-plugin-security-rules + repository ownership tests.',
      },
      {
        control: 'Safe Output & URL Sanitization',
        enforcementLayer: 'normalize_evidence + React rendering',
        verificationMethod: 'Unit tests reject javascript:/data: URLs and never render raw HTML strings.',
      },
    ],
    accessibilityCriteria: [
      'Semantic <header>, <nav>, <aside>, <main> landmarks and strict h1 → h2 → h3 heading order.',
      'All tabs, dialogs, and controls operable via keyboard with visible 2px cobalt focus-visible rings.',
      'WCAG AA contrast (>= 4.5:1 body text) and status badges paired with explicit text labels.',
      'Respects prefers-reduced-motion: reduce across all transitions and live indicators.',
    ],
    operationalChecks: [
      'GET /api/v1/health returns HTTP 200 without leaking keys, project IDs, or internal stack traces.',
      'Structured JSON logs include requestId, workspaceId, runId, stage, and durationMs with secret redaction.',
      'Container runs as non-root user and listens on process.env.PORT (default 8080 in production).',
    ],
    failureModes: [
      {
        mode: 'Gemini API timeout or 429 rate limit',
        impact: 'Active run cannot complete synthesis stage.',
        recovery: 'Bounded exponential backoff with jitter; emits retryable run_error SSE event without duplicating workspace.',
      },
      {
        mode: 'Missing or partial Google Search grounding metadata',
        impact: 'A lookup yields fewer verified URLs than expected.',
        recovery: 'normalize_evidence records surviving sources, flags unbacked claims as assumptions, and surfaces warning in quality_gate.',
      },
      {
        mode: 'Client cancels mid-run',
        impact: 'In-flight request aborted by user.',
        recovery: 'AbortController closes SSE stream cleanly and marks workspace status as cancelled for safe retry.',
      },
    ],
  },
  rubricMatrix: [
    {
      criterionId: 'code-quality',
      criterionName: 'Code Quality',
      productFeatures: ['13-stage modular orchestrator', 'Strict shared Zod + TypeScript contracts'],
      implementationComponents: ['shared/schemas.ts', 'server/agent/orchestrator.ts', 'src/components/'],
      verificationEvidence: 'Strict tsc --noEmit and ESLint checks pass in CI.',
      evidenceIds: ['ev-cloud-run-sec'],
      readinessStatus: 'Covered',
    },
    {
      criterionId: 'security',
      criterionName: 'Security',
      productFeatures: ['Firebase Auth token verification', 'Eight-Pillar Firestore rules', 'Secret redaction'],
      implementationComponents: ['server/core/security.ts', 'firestore.rules', '.env.example'],
      verificationEvidence: 'Integration tests verify 401 unauthorized and cross-user isolation; no secrets committed.',
      evidenceIds: ['ev-owasp-asvs', 'ev-cloud-run-sec'],
      readinessStatus: 'Covered',
    },
    {
      criterionId: 'efficiency',
      criterionName: 'Efficiency',
      productFeatures: ['Deduplicated search queries', 'Bounded concurrency', 'Max 1 follow-up pass'],
      implementationComponents: ['server/agent/evidence.ts', 'server/agent/orchestrator.ts'],
      verificationEvidence: 'Unit tests confirm query ceiling enforcement and zero redundant loops.',
      evidenceIds: ['ev-gemini-grounding'],
      readinessStatus: 'Covered',
    },
    {
      criterionId: 'testing',
      criterionName: 'Testing',
      productFeatures: ['Offline deterministic fake provider', 'Unit, integration & UI tests'],
      implementationComponents: ['tests/unit/', 'tests/integration/', 'tests/frontend/'],
      verificationEvidence: 'Vitest runs completely offline in GitHub Actions without paid API credentials.',
      evidenceIds: ['ev-owasp-asvs'],
      readinessStatus: 'Covered',
    },
    {
      criterionId: 'accessibility',
      criterionName: 'Accessibility',
      productFeatures: ['Keyboard-navigable studio tabs', 'WCAG AA contrast', 'Reduced-motion support'],
      implementationComponents: ['src/index.css', 'src/components/DossierView.tsx', 'src/components/IntakeForm.tsx'],
      verificationEvidence: 'Frontend tests verify accessible labels, role="tablist", and safe external links.',
      evidenceIds: ['ev-wcag-22'],
      readinessStatus: 'Covered',
    },
    {
      criterionId: 'problem-alignment',
      criterionName: 'Problem-Statement Alignment',
      productFeatures: ['End-to-end Problem Brief to ZIP Pack', 'Rubric traceability matrix'],
      implementationComponents: ['README.md', 'src/components/dossier/QualityRubricTab.tsx'],
      verificationEvidence: 'Explicit mapping of all 6 Hack2Skill parameters and 3-minute judge demo script.',
      evidenceIds: ['ev-ahrq-red'],
      readinessStatus: 'Covered',
    },
  ],
  qualityGate: {
    label: 'BuildPilot Readiness Check (Not Official Judging Score)',
    passedCount: 7,
    warningCount: 1,
    failedCount: 0,
    unresolvedIssues: [
      'This workspace is loaded from the bundled Demo Fixture; run a live authenticated session to generate fresh Google Search-grounded citations for your own brief.',
    ],
    checks: [
      {
        id: 'qg-schema',
        category: 'Schema',
        label: 'Dossier schema completeness',
        status: 'Pass',
        detail: 'All 8 required dossier sections and 7 submission pack files are present and valid.',
      },
      {
        id: 'qg-requirements',
        category: 'Requirements',
        label: 'Requirement & risk coverage',
        status: 'Pass',
        detail: '5 operational dimensions, 4 constraints, and 3 mitigated risks captured.',
      },
      {
        id: 'qg-evidence',
        category: 'Evidence',
        label: 'Canonical HTTPS source verification',
        status: 'Pass',
        detail: '5 unique canonical HTTPS sources recorded across authoritative domains.',
      },
      {
        id: 'qg-citations',
        category: 'Citations',
        label: 'Feature-to-citation integrity',
        status: 'Pass',
        detail: 'All 4 MVP core features reference valid evidence IDs in the ledger.',
      },
      {
        id: 'qg-execution',
        category: 'Execution',
        label: 'Critical path & dependency coherence',
        status: 'Pass',
        detail: '8 tasks across 4 milestones have valid dependency references and acceptance criteria.',
      },
      {
        id: 'qg-security',
        category: 'Security',
        label: 'Security boundary & control coverage',
        status: 'Pass',
        detail: '4 security boundaries and 3 verifiable security controls documented.',
      },
      {
        id: 'qg-accessibility',
        category: 'Accessibility',
        label: 'WCAG AA acceptance checklist',
        status: 'Pass',
        detail: '4 explicit keyboard, contrast, semantic, and reduced-motion criteria included.',
      },
      {
        id: 'qg-live-mode',
        category: 'Testing',
        label: 'Live vs. Demo provenance disclosure',
        status: 'Warn',
        detail: 'Bundled Demo Fixture active — clearly marked as sample data rather than a live grounded run.',
      },
    ],
  },
};

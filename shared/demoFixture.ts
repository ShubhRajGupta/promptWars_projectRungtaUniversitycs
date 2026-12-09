import {
  DEFAULT_HACK2SKILL_RUBRIC,
  SCHEMA_VERSION,
  type ArtifactFile,
  type BlueprintDossier,
  type ProjectBrief,
  type StageSummary,
  type WorkspaceRecord,
} from './schemas.js';

export interface SampleBriefPreset {
  id: string;
  label: string;
  category: string;
  brief: ProjectBrief;
}

export const SAMPLE_BRIEF_PRESETS: SampleBriefPreset[] = [
  {
    id: 'clinical-triage-agent',
    label: 'Rural Clinic Discharge Follow-Up Agent',
    category: 'Healthcare Operations',
    brief: {
      title: 'CareBridge Discharge Follow-Up Planner',
      problemStatement:
        'District hospitals discharge chronic-care patients with paper instructions, leading to high 30-day readmissions because community nurses lack a structured workflow to verify medication changes, flag red-flag symptoms, and coordinate follow-up visits under strict privacy constraints.',
      track: 'Build an AI Agent That Gets Things Done',
      domain: 'Healthcare Operations & Community Nursing',
      targetUsers: 'Discharge coordinators, community health nurses, and hospital quality leads',
      timeBudgetHours: 48,
      teamSize: 3,
      teamSkills: 'React, TypeScript, Node.js, Firebase, Gemini API, healthcare UX',
      requiredTech: 'Gemini 4 Flash, Cloud Firestore, Cloud Run, Firebase Authentication',
      prohibitedTech: 'Unverified third-party patient data brokers or plaintext PHI logging',
      deploymentConstraints:
        'Single Cloud Run container, HTTPS only, strict user-scoped access, offline-capable test suite',
      rubricScaleLabel: 'Qualitative Readiness (Unweighted)',
      rubricSourceNote:
        'Default team quality parameters — official event weights are not assumed unless entered by the user.',
      rubricCriteria: [...DEFAULT_HACK2SKILL_RUBRIC],
    },
  },
  {
    id: 'supply-disruption-agent',
    label: 'Cold-Chain Disruption Response Agent',
    category: 'Logistics & AgriTech',
    brief: {
      title: 'ColdRoute Disruption Playbook Agent',
      problemStatement:
        'Regional agricultural cooperatives lose perishable produce when weather closures or refrigeration faults hit transit corridors. Dispatchers need an AI agent that synthesizes live corridor alerts, evaluates cold-storage fallback capacity, and produces an actionable rerouting and QA checklist in minutes.',
      track: 'Build an AI Agent That Gets Things Done',
      domain: 'Agricultural Cold-Chain Logistics',
      targetUsers: 'Regional cold-chain dispatchers and cooperative operations managers',
      timeBudgetHours: 36,
      teamSize: 4,
      teamSkills: 'TypeScript, React, Express, Cloud Run, GIS data modeling, QA automation',
      requiredTech: 'Gemini with Google Search grounding, Firebase Auth, Cloud Run',
      prohibitedTech: 'Paid enterprise ERP connectors unavailable during hackathon',
      deploymentConstraints: 'Low-latency mobile-friendly web workspace under 10 MB repository size',
      rubricScaleLabel: 'Qualitative Readiness (Unweighted)',
      rubricSourceNote:
        'Default team quality parameters — official event weights are not assumed unless entered by the user.',
      rubricCriteria: [...DEFAULT_HACK2SKILL_RUBRIC],
    },
  },
  {
    id: 'civic-accessibility-auditor',
    label: 'Municipal Digital Accessibility Remediation Agent',
    category: 'Civic Tech & Accessibility',
    brief: {
      title: 'CivicA11y Remediation Engineering Planner',
      problemStatement:
        'Small municipal web teams must comply with WCAG 2.2 AA across dozens of public-service forms and portals, yet lack specialized accessibility engineers to translate audit reports into prioritized component fixes, automated test assertions, and compliance documentation.',
      track: 'Build an AI Agent That Gets Things Done',
      domain: 'Public-Sector Digital Accessibility',
      targetUsers: 'Municipal web engineers, QA leads, and digital compliance officers',
      timeBudgetHours: 48,
      teamSize: 2,
      teamSkills: 'TypeScript, React, WCAG 2.2 AA, Vitest, Cloud Run',
      requiredTech: 'Gemini API with Search grounding, Cloud Firestore, React',
      prohibitedTech: 'Automated scraping of private citizen portals without authorization',
      deploymentConstraints: 'WCAG AA compliant UI, keyboard-first navigation, reduced-motion support',
      rubricScaleLabel: 'Qualitative Readiness (Unweighted)',
      rubricSourceNote:
        'Default team quality parameters — official event weights are not assumed unless entered by the user.',
      rubricCriteria: [...DEFAULT_HACK2SKILL_RUBRIC],
    },
  },
];

function buildArtifact(
  filename: ArtifactFile['filename'],
  title: string,
  summary: string,
  content: string
): ArtifactFile {
  return {
    filename,
    title,
    summary,
    content,
    byteLength: new TextEncoder().encode(content).length,
  };
}

const DEMO_BRIEF: ProjectBrief = SAMPLE_BRIEF_PRESETS[0].brief;

const DEMO_ARTIFACTS: ArtifactFile[] = [
  buildArtifact(
    'README.md',
    'Project Overview & Judge Guide',
    'Complete submission overview, architecture summary, local setup, and rubric evidence.',
    `# CareBridge Discharge Follow-Up Planner (Demo Fixture)

> **Note:** This dossier is a bundled BuildPilot Demo Workspace fixture for judge evaluation. Live runs use real-time Gemini 4 Flash + Google Search grounding.

## Problem Statement
District hospitals discharge chronic-care patients with paper instructions, resulting in preventable 30-day readmissions when community nurses lack structured post-discharge verification workflows.

## Selected Track
**Build an AI Agent That Gets Things Done**

## Core Outputs
- Structured clinical discharge checklist synthesized against current evidence-based guidelines.
- Auditable evidence ledger linking clinical escalation criteria to authoritative references.
- Role-scoped Cloud Firestore workspace with Firebase Authentication and Cloud Run deployment.
`
  ),
  buildArtifact(
    'SOLUTION.md',
    'Solution Specification',
    'Product concept, user journey, MVP feature scope, and out-of-scope boundaries.',
    `# Solution Specification — CareBridge Discharge Follow-Up Planner

## Product Concept
CareBridge turns unstructured discharge protocols and clinic constraints into a structured, nurse-ready 72-hour follow-up plan with escalation triggers and auditable references.

## User Journey
1. Discharge coordinator enters de-identified care-protocol parameters and clinic staffing constraints.
2. Agent runs bounded guideline research and synthesizes prioritized call/visit checkpoints.
3. Community nurse reviews red-flag escalation triggers and logs completed checkpoints.
4. Quality lead exports the compliance summary for weekly readmission audits.

## Out of Scope (48-Hour MVP)
- Direct HL7/FHIR EHR write-back integrations.
- Automated outbound SMS/voice calling to patients without human clinical sign-off.
`
  ),
  buildArtifact(
    'ARCHITECTURE.md',
    'System Architecture',
    'Component responsibilities, API contracts, security boundaries, and Mermaid diagrams.',
    `# System Architecture — CareBridge Discharge Follow-Up Planner

## Topology
Single-container Express + React TypeScript application deployed on Google Cloud Run, backed by Firebase Authentication and user-scoped Cloud Firestore.

\`\`\`mermaid
flowchart LR
  U[Discharge Coordinator] --> UI[React SPA Workspace]
  UI -->|Firebase Auth + Rules| FS[(Cloud Firestore)]
  UI -->|Bearer ID Token + SSE| API[Express API on Cloud Run]
  API --> AG[Bounded Multi-Stage Agent]
  AG --> GM[Gemini 4 Flash + Google Search]
\`\`\`

## Security Boundaries
- No patient-identifiable PII/PHI accepted in AI prompts; schema enforces de-identified protocol inputs.
- \`GEMINI_API_KEY\` stays strictly server-side in Secret Manager.
- Firestore rules enforce owner-only reads and writes with verified email identity.
`
  ),
  buildArtifact(
    'EXECUTION_PLAN.md',
    'Execution Plan',
    '48-hour milestone schedule, prioritized tasks, dependencies, and critical path.',
    `# Execution Plan (48-Hour Hackathon Window)

## Critical Path
1. T-01 Domain & de-identification schema validation (Hours 0–6)
2. T-02 Bounded Gemini + Search grounding orchestrator (Hours 6–18)
3. T-03 Nurse follow-up workspace & escalation UI (Hours 18–32)
4. T-04 Offline Vitest suite, accessibility pass & Cloud Run container verification (Hours 32–44)
5. T-05 Demo rehearsal & submission pack verification (Hours 44–48)
`
  ),
  buildArtifact(
    'TEST_PLAN.md',
    'Quality & Test Plan',
    'Unit, integration, security, and accessibility test strategy runnable offline.',
    `# Test & Quality Plan

## Automated Suites (Offline, Zero Paid API Calls)
- **Schema & PII Guard Tests**: Rejects raw emails/phone numbers or oversized text in protocol fields.
- **Workflow & Budget Tests**: Verifies hard ceilings on search queries and max 1 follow-up pass.
- **Authorization Isolation Tests**: Confirms User A cannot read, mutate, or export User B workspaces.
- **Accessibility Tests**: Verifies keyboard tabbing, visible focus rings, and explicit status labels.
`
  ),
  buildArtifact(
    'SECURITY.md',
    'Security Model & Controls',
    'Authentication, ownership enforcement, prompt-injection defense, and secret hygiene.',
    `# Security Controls

1. **Identity & Ownership**: Firebase ID tokens verified server-side; Firestore rules enforce \`ownerId == request.auth.uid\`.
2. **Secret Management**: \`GEMINI_API_KEY\` stored in Google Cloud Secret Manager and injected into Cloud Run at runtime.
3. **Untrusted Input Handling**: User inputs and web snippets are delimited as data; rendered Markdown is sanitized without raw HTML execution.
`
  ),
  buildArtifact(
    'DEMO_SCRIPT.md',
    '3-Minute Judge Demo Script',
    'Minute-by-minute walkthrough demonstrating real problem fit, workflow transparency, and export.',
    `# 3-Minute Judge Demo Script

- **0:00–0:35 (Problem & Intake)**: Show the discharge readmission gap and submit a structured clinic brief.
- **0:35–1:35 (Live Agent Timeline)**: Highlight bounded research stages, deduplicated search count, and cited guidelines.
- **1:35–2:25 (Architecture, Quality Gate & Rubric)**: Inspect Mermaid architecture, deterministic readiness checks, and 6-parameter traceability.
- **2:25–3:00 (Submission Pack)**: Download the 7-file ZIP archive and highlight offline CI test coverage.
`
  ),
];

export const DEMO_STAGE_SUMMARIES: StageSummary[] = [
  {
    stage: 'validate_brief',
    label: 'Validate Brief',
    status: 'completed',
    durationMs: 42,
    summary: 'Normalized 48h time budget, 3-person team profile, and 6 Hack2Skill rubric criteria.',
  },
  {
    stage: 'decompose_requirements',
    label: 'Decompose Requirements',
    status: 'completed',
    durationMs: 680,
    summary: 'Extracted 5 core operational dimensions, 4 hard constraints, and 4 prioritized delivery risks.',
  },
  {
    stage: 'plan_research',
    label: 'Plan Research',
    status: 'completed',
    durationMs: 540,
    summary: 'Planned 3 distinct queries covering clinical discharge workflows, Cloud Run + Firestore architecture, and WCAG/OWASP controls.',
  },
  {
    stage: 'parallel_research',
    label: 'Grounded Research',
    status: 'completed',
    durationMs: 1840,
    summary: 'Executed 3 bounded parallel lookups (within 3-query initial budget) and retrieved 5 candidate sources.',
  },
  {
    stage: 'normalize_evidence',
    label: 'Normalize Evidence',
    status: 'completed',
    durationMs: 65,
    summary: 'Canonicalized and deduplicated 5 authoritative references across Official Docs and Standards.',
  },
  {
    stage: 'reflect_on_evidence',
    label: 'Reflect on Evidence',
    status: 'completed',
    durationMs: 490,
    summary: 'Verified architecture, security, and accessibility coverage; noted EHR write-back remains an explicit out-of-scope assumption.',
  },
  {
    stage: 'route_research',
    label: 'Route Research',
    status: 'completed',
    durationMs: 18,
    summary: 'Sufficient evidence threshold met on pass 1; skipped optional follow-up pass to conserve latency and quota.',
  },
  {
    stage: 'synthesize_solution',
    label: 'Synthesize Solution',
    status: 'completed',
    durationMs: 1120,
    summary: 'Synthesized CareBridge solution specification, 4-step user journey, MVP core features, and measurable outcomes.',
  },
  {
    stage: 'design_architecture',
    label: 'Design Architecture',
    status: 'completed',
    durationMs: 1280,
    summary: 'Produced 6-component modular monolith topology, 5 versioned API contracts, security boundaries, and 2 Mermaid diagrams.',
  },
  {
    stage: 'map_rubric',
    label: 'Map Judging Rubric',
    status: 'completed',
    durationMs: 740,
    summary: 'Mapped all 6 Hack2Skill judging parameters to concrete features, modules, and offline verification evidence.',
  },
  {
    stage: 'create_execution_plan',
    label: 'Create Execution Plan',
    status: 'completed',
    durationMs: 820,
    summary: 'Sequenced 4 milestones and 8 dependency-ordered tasks across the 48-hour hackathon window.',
  },
  {
    stage: 'quality_gate',
    label: 'Deterministic Quality Gate',
    status: 'completed',
    durationMs: 24,
    summary: 'Ran 8 programmatic readiness checks: 7 Pass, 1 Warn (demo fixture flag noted).',
  },
  {
    stage: 'generate_artifacts',
    label: 'Generate Submission Pack',
    status: 'completed',
    durationMs: 36,
    summary: 'Compiled 7 submission-ready Markdown artifacts for one-click ZIP export.',
  },
];

export const DEMO_DOSSIER: BlueprintDossier = {
  schemaVersion: SCHEMA_VERSION,
  generatedAt: '2026-12-09T08:00:00.000Z',
  modelUsed: 'fixture-demo-v1 (Demo Mode — Not a Live Gemini Run)',
  isDemoFixture: true,
  searchStats: {
    plannedQueries: 3,
    executedQueries: 3,
    deduplicatedQueries: 3,
    followUpPasses: 0,
    sourcesCollected: 5,
  },
  canonicalBrief: DEMO_BRIEF,
  decomposition: {
    dimensions: [
      'Post-discharge clinical handoff structure (0–72h risk window)',
      'De-identified protocol synthesis without storing raw PHI in LLM prompts',
      'User-scoped persistence and auditability for nursing coordinators',
      'Low-friction single-container Cloud Run deployment',
      'WCAG 2.2 AA accessibility for busy clinical workstation & tablet use',
    ],
    userNeeds: [
      'Convert unstructured discharge policies into clear 24h / 48h / 72h nurse checklists',
      'Trace every red-flag escalation rule back to an authoritative clinical guideline',
      'Work cleanly across desktop nursing stations and mobile community tablets',
      'Export a concise handoff summary for quality audits',
    ],
    hardConstraints: [
      '48-hour delivery window with a 3-person team',
      'Single Google Cloud Run container with HTTPS and zero committed secrets',
      'Strict user-scoped Firestore isolation with verified Firebase Authentication',
      'Zero unverified third-party patient data brokers or plaintext PHI logging',
    ],
    successMetrics: [
      'Generate a complete, cited 72-hour follow-up plan in under 45 seconds',
      '100% of escalation rules linked to an authoritative source or explicit clinical assumption',
      '100% pass rate on offline unit, workflow, authorization, and accessibility tests',
      'Zero cross-user data leaks verified by automated repository and rule tests',
    ],
    unknowns: [
      'Local hospital connectivity reliability during rural home visits',
      'Regional language translation requirements for printed patient handoffs',
    ],
    risks: [
      {
        risk: 'Accidental entry of identifiable patient data into AI prompt fields',
        severity: 'High',
        mitigation: 'Enforce protocol-level input validation and surface a clear de-identification guardrail before submission.',
      },
      {
        risk: 'Hallucinated clinical escalation thresholds without authoritative citations',
        severity: 'High',
        mitigation: 'Require Google Search grounding with canonical URLs and run a deterministic citation integrity gate.',
      },
      {
        risk: 'Scope creep into live EHR HL7/FHIR integrations during a 48-hour hackathon',
        severity: 'Medium',
        mitigation: 'Explicitly document EHR write-back as Out of Scope and focus on exportable structured Markdown/ZIP handoffs.',
      },
    ],
  },
  problemBrief: {
    summary:
      'District hospitals frequently discharge chronic-care patients with static paper summaries, leaving community nurses without structured follow-up checkpoints or traceable escalation guidance—driving avoidable 30-day readmissions.',
    targetUsers: [
      'Hospital discharge coordinators standardizing post-discharge protocols',
      'Community health nurses conducting 24–72 hour follow-up visits',
      'Hospital quality leads auditing care-transition completeness',
    ],
    context:
      'Built for a 48-hour Hack2Skill sprint by a 3-engineer team targeting a lightweight, auditable single-container Google Cloud deployment.',
    constraints: [
      'Must ship within 48 hours using React, TypeScript, Express, Gemini 4 Flash, Firebase Auth, Cloud Firestore, and Cloud Run.',
      'No raw patient-identifiable PII/PHI may be logged or transmitted to unapproved third-party services.',
      'Automated tests must execute offline without paid API credentials.',
    ],
    assumptions: [
      'Care coordinators input de-identified care pathways and clinic operational constraints rather than live EHR patient records.',
      'Clinical supervisors review generated checklists prior to operational deployment (human-in-the-loop sign-off).',
    ],
    measurableOutcomes: [
      'Reduce discharge-playbook preparation time from fragmented multi-tab drafting to one structured, cited dossier in under 1 minute.',
      'Achieve 100% traceability from every judging criterion to an implemented module and automated test.',
      'Maintain a single-container deployment footprint under 10 MB of tracked repository source.',
    ],
  },
  solutionSpec: {
    productConcept:
      'CareBridge is a bounded multi-stage engineering and care-transition planning agent that ingests clinic constraints, performs grounded guideline research, and outputs a verified 72-hour follow-up blueprint, architecture, execution plan, and compliance pack.',
    whyAgentNotChatbot:
      'Unlike a freeform chatbot, CareBridge executes a deterministic 13-stage workflow with bounded Google Search fan-out, URL canonicalization, evidence-gap reflection (at most 1 follow-up pass), rubric traceability, and a programmatic quality gate that flags missing proof before export.',
    solutionOptions: [
      {
        id: 'opt-protocol-planner',
        name: 'De-Identified Protocol Planning Agent (Recommended)',
        summary:
          'Single-container React + Express agent synthesizing 72-hour nurse follow-up playbooks from de-identified clinic protocols and grounded clinical references.',
        feasibility: 'High',
        userImpact: 'High',
        complexity: 'Medium',
        securityPosture:
          'Strong — zero PHI transmitted to LLMs, owner-scoped Firestore rules, server-only Gemini key.',
        demoability:
          'High — judges can inspect live SSE research, Mermaid architecture, quality gate, and ZIP export in under 3 minutes.',
        recommended: true,
        tradeoffs: [
          'Avoids HIPAA/EHR HL7 write-back risk within a 48-hour hackathon deadline.',
          'Requires human clinical coordinator sign-off before operational adoption.',
        ],
      },
      {
        id: 'opt-fhir-ehr-bridge',
        name: 'Live Bidirectional HL7/FHIR EHR Integration Agent',
        summary:
          'Directly ingests live hospital discharge feeds via FHIR R4 APIs and writes follow-up tasks back into the clinic EHR.',
        feasibility: 'Low',
        userImpact: 'High',
        complexity: 'High',
        securityPosture:
          'High compliance burden — requires hospital BAA, PHI encryption-in-use, and production OAuth sandbox approvals.',
        demoability:
          'Low — depends on external hospital sandbox availability and mocked EHR data.',
        recommended: false,
        tradeoffs: [
          'Eliminates manual handoff once approved in production.',
          'Unrealistic to verify truthfully inside a 48-hour sprint.',
        ],
      },
      {
        id: 'opt-static-checklist-form',
        name: 'Static Rule-Based Discharge Checklist Generator',
        summary:
          'Pre-authored static forms with manual checkbox templates and no grounded clinical research or architecture synthesis.',
        feasibility: 'High',
        userImpact: 'Low',
        complexity: 'Low',
        securityPosture: 'Simple — purely client-side templates with minimal attack surface.',
        demoability:
          'Medium — predictable but lacks adaptive research grounding and decision traceability.',
        recommended: false,
        tradeoffs: [
          'Fastest to prototype with zero AI cost.',
          'Fails to adapt to novel constraints or cite current clinical guidance.',
        ],
      },
    ],
    userJourney: [
      {
        step: 1,
        actor: 'Discharge Coordinator',
        action: 'Submits de-identified care-transition brief, clinic capacity constraints, and audit rubric.',
        outcome: 'Canonical validated brief saved to user-scoped Firestore workspace.',
      },
      {
        step: 2,
        actor: 'Planning Agent',
        action: 'Plans deduplicated queries, executes bounded Search-grounded lookups, and normalizes authoritative sources.',
        outcome: 'Live stage timeline updates in real time with verified source summaries.',
      },
      {
        step: 3,
        actor: 'Quality Lead',
        action: 'Reviews synthesized 72-hour workflow, architecture diagrams, evidence ledger, and deterministic readiness gate.',
        outcome: 'Every escalation rule and technical control is verified or flagged as an assumption.',
      },
      {
        step: 4,
        actor: 'Engineering & Ops Team',
        action: 'Exports the 7-document Submission Pack ZIP for implementation and hackathon judging.',
        outcome: 'Ready-to-commit documentation, test plan, security posture, and demo script.',
      },
    ],
    coreFeatures: [
      {
        name: 'De-Identified Protocol Intake & Inline Validation',
        description: 'Structured form validating required constraints, team capacity, and rubric items before running the agent.',
        evidenceIds: ['ev-owasp-asvs', 'ev-wcag-22'],
      },
      {
        name: 'Bounded Grounded Research & Evidence Ledger',
        description: 'Parallel Google Search grounding capped by query budgets, URL deduplication, and source-type classification.',
        evidenceIds: ['ev-gemini-grounding', 'ev-ahrq-red'],
      },
      {
        name: 'Deterministic Quality Gate & Rubric Traceability',
        description: 'Programmatic verification of schema completeness, citation integrity, security checks, and 6-parameter coverage.',
        evidenceIds: ['ev-cloud-run-sec', 'ev-owasp-asvs'],
      },
      {
        name: 'One-Click 7-File Submission Pack Export',
        description: 'Generates a validated ZIP archive containing README, Solution, Architecture, Execution, Test, Security, and Demo scripts.',
        evidenceIds: ['ev-cloud-run-sec'],
      },
    ],
    outOfScope: [
      'Live bidirectional EHR write-back (HL7 v2 / FHIR R4 production hospital integration)',
      'Autonomous clinical diagnosis or unreviewed outbound patient messaging',
      'Multi-tenant enterprise SSO/SAML billing administration',
    ],
    differentiators: [
      'Deterministic programmatic quality gate prevents silent hallucinated completeness checks.',
      'Strict per-user Firestore rules plus server-side Firebase ID token verification.',
      'Zero-credential Demo Mode lets judges verify every view and ZIP export immediately.',
    ],
  },
  evidenceLedger: [
    {
      id: 'ev-ahrq-red',
      title: 'Project RED (Re-Engineered Discharge) Toolkit — AHRQ',
      url: 'https://www.ahrq.gov/patient-safety/settings/hospital/red/toolkit/index.html',
      domain: 'ahrq.gov',
      sourceType: 'Official Docs',
      finding:
        'Structured post-discharge follow-up calls within 48–72 hours and clear medication reconciliation checklists measurably reduce preventable hospital readmissions.',
      relevance: 'Validates the core 72-hour post-discharge checkpoint structure and nurse handoff milestones.',
      supportedDecision: 'Structured 24h / 48h / 72h follow-up timeline in Solution Spec',
      retrievedAt: '2026-12-09T07:58:00.000Z',
      queryTheme: 'Domain & Clinical Workflow',
      statusFlag: 'verified',
    },
    {
      id: 'ev-gemini-grounding',
      title: 'Grounding with Google Search — Gemini API Documentation',
      url: 'https://ai.google.dev/gemini-api/docs/google-search',
      domain: 'ai.google.dev',
      sourceType: 'Official Docs',
      finding:
        'Enabling googleSearch tool returns groundingMetadata.groundingChunks containing verifiable web URIs and titles that should be surfaced to end users.',
      relevance: 'Directs server-side citation extraction and canonical URL preservation in normalize_evidence.',
      supportedDecision: 'Server-side @google/genai Google Search grounding & Evidence Ledger',
      retrievedAt: '2026-12-09T07:58:12.000Z',
      queryTheme: 'Google AI Services',
      statusFlag: 'verified',
    },
    {
      id: 'ev-cloud-run-sec',
      title: 'Cloud Run Security & Service Identity Best Practices',
      url: 'https://cloud.google.com/run/docs/securing/service-identity',
      domain: 'cloud.google.com',
      sourceType: 'Official Docs',
      finding:
        'Cloud Run services should run with a dedicated least-privilege service account and fetch secrets from Secret Manager rather than shipping key files.',
      relevance: 'Directly governs container identity, Secret Manager wiring, and zero service-account JSON policy.',
      supportedDecision: 'Single-container Cloud Run deployment with Secret Manager',
      retrievedAt: '2026-12-09T07:58:24.000Z',
      queryTheme: 'Cloud Deployment & Security',
      statusFlag: 'verified',
    },
    {
      id: 'ev-wcag-22',
      title: 'Web Content Accessibility Guidelines (WCAG) 2.2 — W3C',
      url: 'https://www.w3.org/TR/WCAG22/',
      domain: 'w3.org',
      sourceType: 'Standard',
      finding:
        'Level AA requires 4.5:1 normal text contrast, keyboard operability without traps, visible focus indicators, and clear semantic landmarks.',
      relevance: 'Defines testable accessibility acceptance criteria for the clinical workspace UI.',
      supportedDecision: 'High-contrast light studio palette, keyboard tabs, and focus-visible rings',
      retrievedAt: '2026-12-09T07:58:31.000Z',
      queryTheme: 'Accessibility Standards',
      statusFlag: 'verified',
    },
    {
      id: 'ev-owasp-asvs',
      title: 'OWASP Top 10 for Large Language Model Applications',
      url: 'https://owasp.org/www-project-top-10-for-large-language-model-applications/',
      domain: 'owasp.org',
      sourceType: 'Standard',
      finding:
        'Prompt injection and insecure output handling require treating external retrieved content as untrusted data and sanitizing all rendered outputs.',
      relevance: 'Guides untrusted-content delimiters and safe Markdown rendering without dangerouslySetInnerHTML.',
      supportedDecision: 'Untrusted-data prompt boundaries and sanitized React text rendering',
      retrievedAt: '2026-12-09T07:58:40.000Z',
      queryTheme: 'AI Security Controls',
      statusFlag: 'verified',
    },
  ],
  reflectionNotes: {
    sufficient: true,
    gapsIdentified: [
      'Regional offline SMS fallback requires carrier-specific compliance review (kept out of 48-hour MVP scope).',
    ],
    contradictionsOrStaleNotes: [
      'No conflicting guidance detected across AHRQ, W3C WCAG 2.2, OWASP LLM Top 10, and Google Cloud official docs.',
    ],
    followUpRationale:
      'All five engineering domains (clinical workflow, Gemini grounding, Cloud Run security, WCAG 2.2, OWASP LLM) achieved authoritative coverage on pass 1; follow-up pass skipped to conserve query budget.',
  },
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
      implementationComponents: ['README.md', 'src/components/RubricQualityPanel.tsx'],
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
  artifacts: DEMO_ARTIFACTS,
};

export const DEMO_WORKSPACE: WorkspaceRecord = {
  id: 'demo-carebridge-workspace',
  ownerId: 'demo-fixture',
  schemaVersion: SCHEMA_VERSION,
  title: DEMO_BRIEF.title,
  track: DEMO_BRIEF.track,
  status: 'completed',
  brief: DEMO_BRIEF,
  latestRunId: 'demo-run-001',
  latestSummary:
    'Fixture dossier illustrating all 8 BuildPilot outputs for a 48-hour Rural Clinic Discharge Follow-Up Agent.',
  createdAt: '2026-12-09T08:00:00.000Z',
  updatedAt: '2026-12-09T08:00:00.000Z',
  isDemo: true,
};

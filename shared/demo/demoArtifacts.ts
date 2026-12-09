import type { ArtifactFile, StageSummary } from '../schemas.js';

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

export const DEMO_ARTIFACTS: ArtifactFile[] = [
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

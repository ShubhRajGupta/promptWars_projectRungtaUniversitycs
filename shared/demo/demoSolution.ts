import type { BlueprintDossier } from '../schemas.js';

export const DEMO_SOLUTION_AND_EVIDENCE: Pick<
  BlueprintDossier,
  'decomposition' | 'problemBrief' | 'solutionSpec' | 'evidenceLedger' | 'reflectionNotes'
> = {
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
};

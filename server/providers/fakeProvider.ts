import type {
  EvidenceItem,
  ProjectBrief,
  RequirementDecomposition,
} from '../../shared/schemas.js';
import type {
  AgentProvider,
  EvidenceReflection,
  GroundedSearchResult,
  PlannedQuery,
  SynthesizedSolutionResult,
} from './types.js';
import type { z } from 'zod';
import type {
  ExecutionPlanSchema,
  QualityPlanSchema,
  RubricMappingItemSchema,
  SolutionSpecSchema,
  SystemArchitectureSchema,
} from '../../shared/schemas.js';

export interface FakeProviderOptions {
  triggerFollowUp?: boolean;
  alwaysRequestFollowUp?: boolean;
  returnMalformedCitations?: boolean;
  returnDuplicateQueries?: boolean;
  failOnStage?: string;
  simulateRateLimitOnce?: boolean;
  stageDelayMs?: number;
}

/**
 * Deterministic offline provider for automated unit, workflow, and API integration tests.
 * Requires zero API keys, zero network access, and zero paid calls.
 */
export class FakeAgentProvider implements AgentProvider {
  readonly modelName = 'fake-deterministic-test-model';
  readonly isDemoOrFake = true;

  public searchCallCount = 0;
  public reflectCallCount = 0;
  private rateLimitTriggered = false;
  private readonly options: FakeProviderOptions;

  constructor(options: FakeProviderOptions = {}) {
    this.options = options;
  }

  private async maybeDelay(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw new Error('Run cancelled by user.');
    }
    if (this.options.stageDelayMs && this.options.stageDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.options.stageDelayMs));
    }
  }

  async decomposeRequirements(
    brief: ProjectBrief,
    signal?: AbortSignal
  ): Promise<RequirementDecomposition> {
    await this.maybeDelay(signal);
    if (this.options.failOnStage === 'decompose_requirements') {
      throw new Error('Simulated provider failure during decompose_requirements.');
    }
    return {
      dimensions: [
        `Domain workflow for ${brief.title}`,
        `Bounded AI synthesis within ${brief.timeBudgetHours}h deadline`,
        'Security, authentication, and owner-scoped persistence',
        'WCAG AA keyboard & responsive accessibility',
      ],
      userNeeds: [
        `Actionable engineering plan for ${brief.targetUsers || 'engineering teams'}`,
        'Traceable authoritative references behind every design decision',
        'Exportable documentation ready for judging',
      ],
      hardConstraints: [
        `${brief.timeBudgetHours}-hour delivery window`,
        `${brief.teamSize}-person engineering team`,
        brief.deploymentConstraints || 'Single-container Cloud Run deployment',
      ],
      successMetrics: [
        'All 8 required dossier sections generated deterministically',
        'Every rubric criterion mapped to concrete modules and tests',
        'Offline automated test suite passes cleanly',
      ],
      unknowns: ['Exact peak concurrency during judging window'],
      risks: [
        {
          risk: 'Unbounded search loops increasing latency',
          severity: 'High',
          mitigation: 'Enforce hard initial and follow-up search ceilings with max 1 follow-up pass.',
        },
        {
          risk: 'Untrusted problem statement or web snippets attempting prompt injection',
          severity: 'High',
          mitigation: 'Wrap untrusted text in explicit data delimiters and never execute model output.',
        },
      ],
    };
  }

  async planResearch(
    brief: ProjectBrief,
    _decomposition: RequirementDecomposition,
    maxQueries: number,
    signal?: AbortSignal
  ): Promise<PlannedQuery[]> {
    await this.maybeDelay(signal);
    if (this.options.failOnStage === 'plan_research') {
      throw new Error('Simulated provider failure during plan_research.');
    }

    const baseQueries: PlannedQuery[] = [
      {
        query: `${brief.domain || brief.title} architecture best practices official documentation`,
        theme: 'Domain & Feasibility',
        rationale: 'Verify architectural feasibility and domain patterns.',
      },
      {
        query: 'Google Cloud Run Firestore security service identity official docs',
        theme: 'Google Cloud & Security',
        rationale: 'Verify least-privilege Cloud Run and Secret Manager controls.',
      },
      {
        query: 'WCAG 2.2 AA accessibility keyboard focus contrast standard',
        theme: 'Accessibility & Compliance',
        rationale: 'Confirm measurable accessibility acceptance criteria.',
      },
    ];

    if (this.options.returnDuplicateQueries) {
      baseQueries.push(
        {
          query: '  google cloud run firestore security service identity official docs  ',
          theme: 'Google Cloud & Security',
          rationale: 'Intentional duplicate to verify deduplication.',
        },
        {
          query: 'Extra query beyond budget ceiling',
          theme: 'Overflow Test',
          rationale: 'Intentional overflow to verify query budget enforcement.',
        }
      );
      return baseQueries;
    }

    return baseQueries.slice(0, maxQueries);
  }

  async groundedSearch(
    planned: PlannedQuery,
    _brief: ProjectBrief,
    signal?: AbortSignal
  ): Promise<GroundedSearchResult> {
    await this.maybeDelay(signal);
    this.searchCallCount += 1;

    if (this.options.simulateRateLimitOnce && !this.rateLimitTriggered) {
      this.rateLimitTriggered = true;
      throw new Error('429 RESOURCE_EXHAUSTED: simulated transient rate limit.');
    }
    if (this.options.failOnStage === 'parallel_research') {
      throw new Error('Simulated search timeout error.');
    }

    if (this.options.returnMalformedCitations) {
      return {
        query: planned.query,
        theme: planned.theme,
        summary: 'Partial grounding response with malformed entries.',
        keyFinding: `Grounded finding for ${planned.theme}.`,
        supportedDecision: `Supports ${planned.theme} component design.`,
        rawCitations: [
          { uri: 'javascript:alert(1)', title: 'Malicious Link' },
          { uri: 'not-a-valid-url', title: 'Broken URI' },
          { uri: 'https://cloud.google.com/run/docs/securing/service-identity?utm_source=test#top', title: '' },
          { uri: 'https://cloud.google.com/run/docs/securing/service-identity', title: 'Cloud Run Service Identity' },
        ],
      };
    }

    const citationMap: Record<string, { uri: string; title: string }> = {
      'Domain & Feasibility': {
        uri: 'https://ai.google.dev/gemini-api/docs/google-search',
        title: 'Grounding with Google Search — Gemini API Docs',
      },
      'Google Cloud & Security': {
        uri: 'https://cloud.google.com/run/docs/securing/service-identity',
        title: 'Cloud Run Service Identity — Google Cloud Docs',
      },
      'Accessibility & Compliance': {
        uri: 'https://www.w3.org/TR/WCAG22/',
        title: 'Web Content Accessibility Guidelines (WCAG) 2.2',
      },
    };

    const matched = citationMap[planned.theme] || {
      uri: `https://owasp.org/www-project-top-10-for-large-language-model-applications/`,
      title: `OWASP LLM Security Guidance (${planned.theme})`,
    };

    return {
      query: planned.query,
      theme: planned.theme,
      summary: `Verified guidance retrieved for ${planned.theme}.`,
      keyFinding: `Authoritative documentation confirms structured controls for ${planned.theme}.`,
      supportedDecision: `Governs ${planned.theme} architecture and verification checks.`,
      rawCitations: [matched],
    };
  }

  async reflectOnEvidence(
    _brief: ProjectBrief,
    _decomposition: RequirementDecomposition,
    _evidence: EvidenceItem[],
    passNumber: number,
    maxFollowUpQueries: number,
    signal?: AbortSignal
  ): Promise<EvidenceReflection> {
    await this.maybeDelay(signal);
    this.reflectCallCount += 1;

    const wantsLoop =
      this.options.alwaysRequestFollowUp ||
      (this.options.triggerFollowUp && passNumber === 1);

    if (wantsLoop && maxFollowUpQueries > 0) {
      return {
        sufficient: false,
        gapsIdentified: ['Need explicit LLM prompt-injection mitigation reference.'],
        contradictionsOrStaleNotes: [],
        followUpRationale: 'Running one bounded follow-up pass to confirm AI security controls.',
        followUpQueries: [
          {
            query: 'OWASP LLM Top 10 prompt injection mitigation guidance',
            theme: 'AI Security Follow-Up',
            rationale: 'Verify untrusted-content boundary requirements.',
          },
        ].slice(0, maxFollowUpQueries),
      };
    }

    return {
      sufficient: true,
      gapsIdentified: [],
      contradictionsOrStaleNotes: [],
      followUpRationale: 'Evidence covers domain, cloud security, and accessibility requirements.',
      followUpQueries: [],
    };
  }

  async synthesizeSolution(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<SynthesizedSolutionResult> {
    await this.maybeDelay(signal);
    const primaryEvIds = evidence.slice(0, 2).map((e) => e.id);
    const secondaryEvIds = evidence.slice(1, 3).map((e) => e.id);

    return {
      problemBrief: {
        summary: brief.problemStatement,
        targetUsers: [brief.targetUsers || 'Hackathon engineering teams and judges'],
        context: `${brief.track} sprint (${brief.timeBudgetHours}h, ${brief.teamSize} engineers).`,
        constraints: decomposition.hardConstraints,
        assumptions: [
          'Human engineers review and approve generated plans before production rollout.',
          'External integrations outside MVP scope remain deferred.',
        ],
        measurableOutcomes: decomposition.successMetrics,
      },
      solutionSpec: {
        productConcept: `${brief.title} delivers a structured, evidence-backed planning workflow tailored for ${brief.domain || 'engineering teams'}.`,
        whyAgentNotChatbot:
          'Executes a deterministic 13-stage state graph with bounded search fan-out, URL normalization, conditional reflection, and programmatic quality gating.',
        solutionOptions: [
          {
            id: 'opt-monolith-agent',
            name: 'Modular TypeScript Agent Monolith (Recommended)',
            summary: 'Single-container React + Express service with bounded 13-stage orchestration and Firestore persistence.',
            feasibility: 'High',
            userImpact: 'High',
            complexity: 'Medium',
            securityPosture: 'Strong — server-only Gemini key, Firebase ID token verification, Eight-Pillar Firestore rules.',
            demoability: 'High — instant Demo Mode plus live SSE timeline and ZIP export.',
            recommended: true,
            tradeoffs: [
              'Avoids multi-service orchestration overhead within hackathon hours.',
              'Vertical scaling sufficient for judging traffic; horizontal worker split deferred.',
            ],
          },
          {
            id: 'opt-microservices',
            name: 'Distributed Microservices & Message Queue',
            summary: 'Separate gateway, research worker, synthesis worker, and document exporter communicating over Pub/Sub.',
            feasibility: 'Low',
            userImpact: 'Medium',
            complexity: 'High',
            securityPosture: 'Requires cross-service IAM bindings and dead-letter queue hardening.',
            demoability: 'Medium — higher cold-start and operational debugging risk.',
            recommended: false,
            tradeoffs: [
              'Stronger horizontal isolation at enterprise scale.',
              'Disproportionate setup cost for a 48-hour sprint.',
            ],
          },
        ],
        userJourney: [
          {
            step: 1,
            actor: 'Team Lead',
            action: 'Submits validated brief, constraints, and judging rubric.',
            outcome: 'Canonical brief persisted in owner-scoped workspace.',
          },
          {
            step: 2,
            actor: 'Agent Workflow',
            action: 'Executes bounded grounded research and synthesizes architecture and tasks.',
            outcome: 'Live stage progress and cited dossier delivered via SSE.',
          },
          {
            step: 3,
            actor: 'Judge / Engineer',
            action: 'Inspects quality gate, rubric traceability, and exports ZIP submission pack.',
            outcome: '7 submission-ready Markdown documents downloaded cleanly.',
          },
        ],
        coreFeatures: [
          {
            name: 'Structured Intake & Validation',
            description: 'Validates brief limits, rubric criteria, and constraints before execution.',
            evidenceIds: primaryEvIds,
          },
          {
            name: 'Grounded Evidence Ledger',
            description: 'Normalizes canonical HTTPS URLs and links findings to design decisions.',
            evidenceIds: secondaryEvIds.length > 0 ? secondaryEvIds : primaryEvIds,
          },
          {
            name: 'Deterministic Quality Gate & Export',
            description: 'Audits schema, citation, security, and accessibility readiness before ZIP export.',
            evidenceIds: primaryEvIds,
          },
        ],
        outOfScope: ['Enterprise billing administration', 'Autonomous execution of generated code'],
        differentiators: [
          'Programmatic quality gate flags gaps transparently rather than fabricating scores.',
          'Strict per-user access control and offline deterministic test suite.',
        ],
      },
    };
  }

  async designArchitecture(
    brief: ProjectBrief,
    _decomposition: RequirementDecomposition,
    _solutionSpec: z.infer<typeof SolutionSpecSchema>,
    _evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<z.infer<typeof SystemArchitectureSchema>> {
    await this.maybeDelay(signal);
    return {
      overview: `Modular TypeScript monolith for ${brief.title} running React SPA + Express API in one Cloud Run container.`,
      components: [
        {
          name: 'React Workspace UI',
          layer: 'Frontend',
          responsibility: 'Structured intake, live SSE timeline, dossier tabs, and ZIP download.',
          technology: 'React 19, TypeScript, Tailwind CSS v4',
        },
        {
          name: 'Express API Layer',
          layer: 'API',
          responsibility: 'Token verification, Zod validation, rate limiting, SSE, and ZIP export.',
          technology: 'Express, Zod, JSZip',
        },
        {
          name: '13-Stage Agent Orchestrator',
          layer: 'Agent',
          responsibility: 'Bounded parallel research, evidence normalization, synthesis, and quality gate.',
          technology: 'TypeScript State Graph, @google/genai',
        },
        {
          name: 'Cloud Firestore',
          layer: 'Data',
          responsibility: 'Owner-scoped persistence for workspaces and run dossiers.',
          technology: 'Firestore + Eight-Pillar Security Rules',
        },
      ],
      adrs: [
        {
          id: 'ADR-01',
          title: 'Single-Container Modular Monolith over Microservices',
          context: `Delivery window is ${brief.timeBudgetHours}h with ${brief.teamSize} engineer(s).`,
          decision: 'Serve React SPA and Express API from one non-root container with clear internal module boundaries.',
          alternativesConsidered: ['Separate frontend/backend containers', 'Event-driven microservices'],
          tradeoffs: 'Eliminates CORS/deployment friction while preserving strict module boundaries for future extraction.',
          evidenceIds: _evidence.slice(0, 1).map((e) => e.id),
        },
        {
          id: 'ADR-02',
          title: 'Deterministic Quality Gate + Immutable Run Snapshots',
          context: 'AI outputs must remain auditable and clearly separated from human-approved decisions.',
          decision: 'Keep completed run records immutable and evaluate readiness programmatically without fabricating judging scores.',
          alternativesConsidered: ['LLM-only self-scoring', 'Mutable run overwrites'],
          tradeoffs: 'Guarantees truthful readiness checks and audit trails at the cost of explicit human approval actions.',
          evidenceIds: _evidence.slice(0, 2).map((e) => e.id),
        },
      ],
      dataFlow: [
        'Browser submits validated brief with Firebase ID token.',
        'Server executes 13-stage agent workflow and streams SSE events.',
        'Completed dossier persists under users/{uid}/workspaces/{id}/runs/{runId}.',
      ],
      apiContracts: [
        { method: 'GET', path: '/api/v1/health', auth: 'Public', purpose: 'Liveness probe' },
        { method: 'POST', path: '/api/v1/runs/stream', auth: 'Bearer ID Token', purpose: 'Stream 13-stage agent run' },
        { method: 'POST', path: '/api/v1/export', auth: 'Validated payload', purpose: 'Download 7-file ZIP pack' },
      ],
      persistenceModel: 'users/{uid}/workspaces/{workspaceId} and runs/{runId} with schemaVersion=1.',
      securityBoundaries: [
        'GEMINI_API_KEY never leaves server environment.',
        'Firebase ID token verified server-side; ownership enforced per UID.',
        'Untrusted text sanitized and rendered safely without raw HTML.',
      ],
      deploymentTopology: 'Single non-root Docker container on Google Cloud Run listening on $PORT.',
      systemMermaid: `flowchart LR
  UI[React SPA] --> API[Express API]
  API --> AG[Agent Orchestrator]
  AG --> GM[Gemini + Search]
  UI --> FS[(Firestore)]`,
      workflowMermaid: `flowchart LR
  V[validate_brief] --> P[plan_research]
  P --> PR[parallel_research]
  PR --> N[normalize_evidence]
  N --> R[reflect_on_evidence]
  R --> Q[quality_gate]
  Q --> G[generate_artifacts]`,
    };
  }

  async mapRubric(
    brief: ProjectBrief,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    architecture: z.infer<typeof SystemArchitectureSchema>,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<Array<z.infer<typeof RubricMappingItemSchema>>> {
    await this.maybeDelay(signal);
    const firstEvidence = evidence[0]?.id ? [evidence[0].id] : [];
    return brief.rubricCriteria.map((criterion, index) => ({
      criterionId: criterion.id,
      criterionName: criterion.name,
      productFeatures: [
        solutionSpec.coreFeatures[index % solutionSpec.coreFeatures.length]?.name ||
          'Structured Dossier Workflow',
      ],
      implementationComponents: [
        architecture.components[index % architecture.components.length]?.name ||
          'Agent Orchestrator',
      ],
      verificationEvidence: `Verified by automated offline tests and code review for ${criterion.name}.`,
      evidenceIds: firstEvidence,
      readinessStatus: 'Covered',
    }));
  }

  async createExecutionAndQualityPlan(
    brief: ProjectBrief,
    _decomposition: RequirementDecomposition,
    _solutionSpec: z.infer<typeof SolutionSpecSchema>,
    _architecture: z.infer<typeof SystemArchitectureSchema>,
    _rubricMatrix: Array<z.infer<typeof RubricMappingItemSchema>>,
    signal?: AbortSignal
  ): Promise<{
    executionPlan: z.infer<typeof ExecutionPlanSchema>;
    qualityPlan: z.infer<typeof QualityPlanSchema>;
  }> {
    await this.maybeDelay(signal);
    return {
      executionPlan: {
        criticalPath: ['T-01: Contracts', 'T-02: Agent Graph', 'T-03: Workspace UI', 'T-04: Tests & Docker'],
        milestones: [
          {
            id: 'M1',
            name: 'Contracts & Core API',
            window: `Hours 0–${Math.max(4, Math.floor(brief.timeBudgetHours * 0.25))}`,
            objective: 'Establish schemas, auth, and test harness.',
            deliverables: ['Schemas', 'Security middleware'],
          },
          {
            id: 'M2',
            name: 'Agent & Workspace Delivery',
            window: `Hours ${Math.max(4, Math.floor(brief.timeBudgetHours * 0.25))}–${brief.timeBudgetHours}`,
            objective: 'Deliver 13-stage agent, accessible UI, tests, and Cloud Run container.',
            deliverables: ['Agent orchestrator', 'UI workspace', 'CI & Dockerfile'],
          },
        ],
        tasks: [
          {
            id: 'T-01',
            title: 'Implement shared Zod schemas and validation rules',
            milestoneId: 'M1',
            priority: 'P0',
            complexity: 'S',
            ownerRole: 'Backend Engineer',
            dependencies: [],
            acceptanceCriteria: 'Invalid inputs are rejected with stable error envelopes.',
          },
          {
            id: 'T-02',
            title: 'Implement 13-stage bounded agent orchestrator',
            milestoneId: 'M2',
            priority: 'P0',
            complexity: 'L',
            ownerRole: 'AI Systems Engineer',
            dependencies: ['T-01'],
            acceptanceCriteria: 'Hard search ceiling and max 1 follow-up loop pass unit tests.',
          },
          {
            id: 'T-03',
            title: 'Build accessible studio UI and ZIP submission export',
            milestoneId: 'M2',
            priority: 'P0',
            complexity: 'M',
            ownerRole: 'Frontend Engineer',
            dependencies: ['T-02'],
            acceptanceCriteria: 'Keyboard navigation, WCAG AA contrast, and 7-file ZIP export verified.',
          },
        ],
      },
      qualityPlan: {
        unitAndIntegrationTests: [
          {
            suite: 'Agent & Evidence Unit Suite',
            scope: 'Deduplication, URL normalization, loop bounds, quality gate.',
            offlineStrategy: 'Runs with FakeAgentProvider without external credentials.',
          },
          {
            suite: 'API & Authorization Integration Suite',
            scope: 'Health probe, 401 checks, cross-user workspace isolation, ZIP export.',
            offlineStrategy: 'Runs via Supertest against in-memory repository.',
          },
        ],
        securityControls: [
          {
            control: 'Bearer ID Token Verification & Owner Isolation',
            enforcementLayer: 'API middleware & Firestore rules',
            verificationMethod: 'Automated cross-user isolation tests.',
          },
          {
            control: 'Secret Redaction & Env Hygiene',
            enforcementLayer: 'Logger & error handler',
            verificationMethod: 'Unit tests verifying API keys are redacted.',
          },
        ],
        accessibilityCriteria: [
          'Semantic landmarks and logical heading hierarchy.',
          'Keyboard-accessible tabs and visible focus indicators.',
          'WCAG AA contrast and prefers-reduced-motion compliance.',
        ],
        operationalChecks: [
          'GET /api/v1/health returns HTTP 200 without leaking configuration.',
          'Non-root container binds cleanly to PORT env variable.',
        ],
        failureModes: [
          {
            mode: 'Upstream Gemini timeout',
            impact: 'Run halts gracefully.',
            recovery: 'Retryable SSE error emitted; user retries without duplicate workspace creation.',
          },
        ],
      },
    };
  }
}

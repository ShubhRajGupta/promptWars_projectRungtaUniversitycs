import { z } from 'zod';

/**
 * Schema version synchronized across Firestore persistence, API contracts, and exports.
 */
export const SCHEMA_VERSION = 1 as const;

export const ALLOWED_TRACKS = [
  'Build an AI Agent That Gets Things Done',
  'Multimodal Innovation',
  'Developer Productivity',
  'Open Innovation',
] as const;

export type Hack2SkillTrack = (typeof ALLOWED_TRACKS)[number];

export const WORKSPACE_STATUSES = [
  'draft',
  'running',
  'completed',
  'failed',
  'cancelled',
] as const;

export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number];

export const RUN_STATUSES = ['running', 'completed', 'failed', 'cancelled'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const SOURCE_TYPES = [
  'Official Docs',
  'Standard',
  'Research',
  'Vendor Blog',
  'Community',
] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];

export const AGENT_STAGES = [
  {
    id: 'validate_brief',
    label: 'Validate Brief',
    description: 'Normalize constraints, verify bounds, and produce a canonical project brief.',
  },
  {
    id: 'decompose_requirements',
    label: 'Decompose Requirements',
    description: 'Extract problem dimensions, user needs, hard constraints, metrics, and risks.',
  },
  {
    id: 'plan_research',
    label: 'Plan Research',
    description: 'Draft deduplicated search queries grouped across domain, stack, and compliance.',
  },
  {
    id: 'parallel_research',
    label: 'Grounded Research',
    description: 'Run bounded parallel Google Search-grounded lookups with timeouts and budgets.',
  },
  {
    id: 'normalize_evidence',
    label: 'Normalize Evidence',
    description: 'Canonicalize URLs, deduplicate sources, classify domains, and link claims.',
  },
  {
    id: 'reflect_on_evidence',
    label: 'Reflect on Evidence',
    description: 'Detect material evidence gaps, contradictions, and stale or unsupported assumptions.',
  },
  {
    id: 'route_research',
    label: 'Route Research',
    description: 'Decide whether one bounded follow-up pass is required or proceed to synthesis.',
  },
  {
    id: 'synthesize_solution',
    label: 'Synthesize Solution',
    description: 'Compose the problem brief, user journey, MVP features, boundaries, and outcomes.',
  },
  {
    id: 'design_architecture',
    label: 'Design Architecture',
    description: 'Define components, API contracts, data model, security boundaries, and Mermaid diagrams.',
  },
  {
    id: 'map_rubric',
    label: 'Map Judging Rubric',
    description: 'Trace every judging criterion to concrete features, modules, and verification evidence.',
  },
  {
    id: 'create_execution_plan',
    label: 'Create Execution Plan',
    description: 'Sequence milestones, dependencies, complexity bands, acceptance criteria, and critical path.',
  },
  {
    id: 'quality_gate',
    label: 'Deterministic Quality Gate',
    description: 'Run programmatic completeness, citation, security, accessibility, and coverage audits.',
  },
  {
    id: 'generate_artifacts',
    label: 'Generate Submission Pack',
    description: 'Compile the seven submission-ready Markdown documents and ZIP manifest.',
  },
] as const;

export type AgentStageId = (typeof AGENT_STAGES)[number]['id'];

export const RUBRIC_SOURCE_TYPES = [
  'official_event_doc',
  'user_provided',
  'team_quality_target',
] as const;

export type RubricSourceType = (typeof RUBRIC_SOURCE_TYPES)[number];

export const TRACEABILITY_STATUSES = [
  'not_started',
  'planned',
  'in_progress',
  'implemented',
  'verified',
  'evidence_attached',
] as const;

export type TraceabilityStatus = (typeof TRACEABILITY_STATUSES)[number];

export const DEFAULT_HACK2SKILL_RUBRIC = [
  {
    id: 'code-quality',
    name: 'Code Quality',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Modular structure, strict typing, clear boundaries, and readable maintainability.',
    description:
      'Modular architecture, clear naming, strict typing, separation of concerns, and maintainability.',
  },
  {
    id: 'security',
    name: 'Security',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Server-only secrets, input validation, owner-scoped auth, and safe rendering.',
    description:
      'No hardcoded credentials, .env.example, input validation, authentication/authorization, safe errors, least privilege.',
  },
  {
    id: 'efficiency',
    name: 'Efficiency',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Bounded loops, deduplicated queries, caching, and lightweight deployment.',
    description:
      'Bounded research loops, deduplicated queries, bounded concurrency, no redundant model calls, lightweight deployment.',
  },
  {
    id: 'testing',
    name: 'Testing',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Deterministic offline tests across unit, workflow, API, and frontend layers.',
    description:
      'Repeatable automated unit tests, workflow tests, API integration tests, and frontend tests without paid APIs.',
  },
  {
    id: 'accessibility',
    name: 'Accessibility',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Semantic landmarks, keyboard navigation, contrast, and reduced-motion support.',
    description:
      'Semantic HTML, keyboard operation, visible focus, accessible names, sufficient contrast, responsive layout, reduced motion.',
  },
  {
    id: 'problem-alignment',
    name: 'Problem-Statement Alignment',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Clear alignment between user problem, agent workflow, and verifiable evidence.',
    description:
      'Clear explanation of problem, target users, agent workflow, selected track, and criterion-by-criterion proof.',
  },
] as const;

export const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export const RubricCriterionInputSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(100),
  weight: z.string().trim().max(40).default('Core Parameter'),
  description: z.string().trim().min(5).max(400),
  sourceType: z.enum(RUBRIC_SOURCE_TYPES).optional().default('team_quality_target'),
  helperText: z.string().trim().max(240).optional().default(''),
  maxScore: z.coerce.number().min(1).max(1000).optional(),
});

export type RubricCriterionInput = z.infer<typeof RubricCriterionInputSchema>;

export const HumanApprovalsSchema = z.object({
  selectedOptionId: z.string().max(64).optional(),
  approvedAdrIds: z.array(z.string().max(64)).max(20).optional().default([]),
  taskStatuses: z.record(z.string(), z.enum(TRACEABILITY_STATUSES)).optional().default({}),
  criterionStatuses: z.record(z.string(), z.enum(TRACEABILITY_STATUSES)).optional().default({}),
  reviewerNote: z.string().trim().max(1000).optional().default(''),
  updatedAt: z.string().max(64).optional(),
});

export type HumanApprovals = z.infer<typeof HumanApprovalsSchema>;

export const ProjectBriefSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Project title must be at least 3 characters.')
    .max(140, 'Project title must be 140 characters or fewer.'),
  problemStatement: z
    .string()
    .trim()
    .min(30, 'Problem statement must be at least 30 characters so the agent has actionable context.')
    .max(4000, 'Problem statement must be 4,000 characters or fewer.'),
  track: z.enum(ALLOWED_TRACKS).default('Build an AI Agent That Gets Things Done'),
  domain: z.string().trim().max(120).optional().default(''),
  targetUsers: z.string().trim().max(300).optional().default(''),
  timeBudgetHours: z.coerce.number().int().min(4).max(720).default(48),
  teamSize: z.coerce.number().int().min(1).max(12).default(3),
  teamSkills: z.string().trim().max(400).optional().default(''),
  requiredTech: z.string().trim().max(400).optional().default(''),
  prohibitedTech: z.string().trim().max(300).optional().default(''),
  deploymentConstraints: z.string().trim().max(400).optional().default(''),
  rubricScaleLabel: z
    .string()
    .trim()
    .max(80)
    .optional()
    .default('Qualitative Readiness (Unweighted)'),
  rubricSourceNote: z
    .string()
    .trim()
    .max(240)
    .optional()
    .default(
      'Default team quality parameters — official event weights are not assumed unless entered by the user.'
    ),
  rubricCriteria: z
    .array(RubricCriterionInputSchema)
    .min(1)
    .max(12)
    .default([...DEFAULT_HACK2SKILL_RUBRIC]),
  humanApprovals: HumanApprovalsSchema.optional(),
});

export type ProjectBrief = z.infer<typeof ProjectBriefSchema>;

export const EvidenceItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  domain: z.string(),
  sourceType: z.enum(SOURCE_TYPES),
  finding: z.string(),
  relevance: z.string(),
  supportedDecision: z.string(),
  retrievedAt: z.string(),
  queryTheme: z.string(),
  statusFlag: z.enum(['verified', 'caution', 'stale', 'conflict']).default('verified'),
  flagNote: z.string().optional(),
});

export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const RequirementDecompositionSchema = z.object({
  dimensions: z.array(z.string()).min(1).max(10),
  userNeeds: z.array(z.string()).min(1).max(10),
  hardConstraints: z.array(z.string()).min(1).max(10),
  successMetrics: z.array(z.string()).min(1).max(10),
  unknowns: z.array(z.string()).max(10),
  risks: z.array(
    z.object({
      risk: z.string(),
      severity: z.enum(['High', 'Medium', 'Low']),
      mitigation: z.string(),
    })
  ),
});

export type RequirementDecomposition = z.infer<typeof RequirementDecompositionSchema>;

export const ProblemBriefOutputSchema = z.object({
  summary: z.string(),
  targetUsers: z.array(z.string()).min(1),
  context: z.string(),
  constraints: z.array(z.string()).min(1),
  assumptions: z.array(z.string()).min(1),
  measurableOutcomes: z.array(z.string()).min(1),
});

export const SolutionOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  summary: z.string(),
  feasibility: z.enum(['High', 'Medium', 'Low']),
  userImpact: z.enum(['High', 'Medium', 'Low']),
  complexity: z.enum(['Low', 'Medium', 'High']),
  securityPosture: z.string(),
  demoability: z.string(),
  recommended: z.boolean().default(false),
  tradeoffs: z.array(z.string()),
});

export type SolutionOption = z.infer<typeof SolutionOptionSchema>;

export const ArchitectureDecisionRecordSchema = z.object({
  id: z.string(),
  title: z.string(),
  context: z.string(),
  decision: z.string(),
  alternativesConsidered: z.array(z.string()),
  tradeoffs: z.string(),
  evidenceIds: z.array(z.string()).default([]),
});

export type ArchitectureDecisionRecord = z.infer<typeof ArchitectureDecisionRecordSchema>;

export const SolutionSpecSchema = z.object({
  productConcept: z.string(),
  whyAgentNotChatbot: z.string(),
  solutionOptions: z.array(SolutionOptionSchema).max(4).optional(),
  userJourney: z.array(
    z.object({
      step: z.number().int().min(1),
      actor: z.string(),
      action: z.string(),
      outcome: z.string(),
    })
  ),
  coreFeatures: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      evidenceIds: z.array(z.string()),
    })
  ),
  outOfScope: z.array(z.string()),
  differentiators: z.array(z.string()),
});

export const SystemArchitectureSchema = z.object({
  overview: z.string(),
  components: z.array(
    z.object({
      name: z.string(),
      layer: z.enum(['Frontend', 'API', 'Agent', 'Data', 'Infrastructure', 'External']),
      responsibility: z.string(),
      technology: z.string(),
    })
  ),
  adrs: z.array(ArchitectureDecisionRecordSchema).max(8).optional(),
  dataFlow: z.array(z.string()),
  apiContracts: z.array(
    z.object({
      method: z.enum(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']),
      path: z.string(),
      auth: z.string(),
      purpose: z.string(),
    })
  ),
  persistenceModel: z.string(),
  securityBoundaries: z.array(z.string()),
  deploymentTopology: z.string(),
  systemMermaid: z.string(),
  workflowMermaid: z.string(),
});

export const ExecutionPlanSchema = z.object({
  criticalPath: z.array(z.string()),
  milestones: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      window: z.string(),
      objective: z.string(),
      deliverables: z.array(z.string()),
    })
  ),
  tasks: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      milestoneId: z.string(),
      priority: z.enum(['P0', 'P1', 'P2']),
      complexity: z.enum(['S', 'M', 'L']),
      ownerRole: z.string(),
      dependencies: z.array(z.string()),
      acceptanceCriteria: z.string(),
    })
  ),
});

export const QualityPlanSchema = z.object({
  unitAndIntegrationTests: z.array(
    z.object({
      suite: z.string(),
      scope: z.string(),
      offlineStrategy: z.string(),
    })
  ),
  securityControls: z.array(
    z.object({
      control: z.string(),
      enforcementLayer: z.string(),
      verificationMethod: z.string(),
    })
  ),
  accessibilityCriteria: z.array(z.string()),
  operationalChecks: z.array(z.string()),
  failureModes: z.array(
    z.object({
      mode: z.string(),
      impact: z.string(),
      recovery: z.string(),
    })
  ),
});

export const RubricMappingItemSchema = z.object({
  criterionId: z.string(),
  criterionName: z.string(),
  productFeatures: z.array(z.string()),
  implementationComponents: z.array(z.string()),
  verificationEvidence: z.string(),
  evidenceIds: z.array(z.string()),
  readinessStatus: z.enum(['Covered', 'Partial', 'Needs Attention']),
});

export const QualityGateCheckSchema = z.object({
  id: z.string(),
  category: z.enum([
    'Schema',
    'Requirements',
    'Evidence',
    'Citations',
    'Execution',
    'Security',
    'Accessibility',
    'Testing',
  ]),
  label: z.string(),
  status: z.enum(['Pass', 'Warn', 'Fail']),
  detail: z.string(),
});

export const QualityGateReportSchema = z.object({
  label: z.literal('BuildPilot Readiness Check (Not Official Judging Score)'),
  passedCount: z.number().int(),
  warningCount: z.number().int(),
  failedCount: z.number().int(),
  unresolvedIssues: z.array(z.string()),
  checks: z.array(QualityGateCheckSchema),
});

export const ArtifactFileSchema = z.object({
  filename: z.enum([
    'README.md',
    'SOLUTION.md',
    'ARCHITECTURE.md',
    'EXECUTION_PLAN.md',
    'TEST_PLAN.md',
    'SECURITY.md',
    'DEMO_SCRIPT.md',
  ]),
  title: z.string(),
  summary: z.string(),
  content: z.string(),
  byteLength: z.number().int(),
});

export type ArtifactFile = z.infer<typeof ArtifactFileSchema>;

export const StageSummarySchema = z.object({
  stage: z.string(),
  label: z.string(),
  status: z.enum(['pending', 'running', 'completed', 'skipped', 'failed']),
  durationMs: z.number().int().min(0),
  summary: z.string(),
});

export type StageSummary = z.infer<typeof StageSummarySchema>;

export const BlueprintDossierSchema = z.object({
  schemaVersion: z.number().int().default(SCHEMA_VERSION),
  generatedAt: z.string(),
  modelUsed: z.string(),
  isDemoFixture: z.boolean().default(false),
  searchStats: z.object({
    plannedQueries: z.number().int(),
    executedQueries: z.number().int(),
    deduplicatedQueries: z.number().int(),
    followUpPasses: z.number().int(),
    sourcesCollected: z.number().int(),
  }),
  canonicalBrief: ProjectBriefSchema,
  decomposition: RequirementDecompositionSchema,
  problemBrief: ProblemBriefOutputSchema,
  solutionSpec: SolutionSpecSchema,
  evidenceLedger: z.array(EvidenceItemSchema),
  reflectionNotes: z.object({
    sufficient: z.boolean(),
    gapsIdentified: z.array(z.string()),
    contradictionsOrStaleNotes: z.array(z.string()),
    followUpRationale: z.string(),
  }),
  architecture: SystemArchitectureSchema,
  executionPlan: ExecutionPlanSchema,
  qualityPlan: QualityPlanSchema,
  rubricMatrix: z.array(RubricMappingItemSchema),
  qualityGate: QualityGateReportSchema,
  artifacts: z.array(ArtifactFileSchema),
});

export type BlueprintDossier = z.infer<typeof BlueprintDossierSchema>;

export interface WorkspaceRecord {
  id: string;
  ownerId: string;
  schemaVersion: number;
  title: string;
  track: Hack2SkillTrack;
  status: WorkspaceStatus;
  brief: ProjectBrief;
  latestRunId?: string;
  latestSummary?: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface RunRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  schemaVersion: number;
  status: RunStatus;
  modelUsed: string;
  searchQueriesExecuted: number;
  durationMs: number;
  stageSummaries: StageSummary[];
  dossier?: BlueprintDossier;
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
}

export type StreamEvent =
  | {
      type: 'run_started';
      runId: string;
      workspaceId: string;
      modelUsed: string;
      timestamp: string;
    }
  | {
      type: 'stage_started';
      stage: AgentStageId;
      label: string;
      description: string;
      timestamp: string;
    }
  | {
      type: 'stage_completed';
      stage: AgentStageId;
      label: string;
      durationMs: number;
      summary: string;
      timestamp: string;
    }
  | {
      type: 'evidence_found';
      count: number;
      pass: number;
      highlights: Array<{ title: string; domain: string; sourceType: SourceType }>;
      timestamp: string;
    }
  | {
      type: 'run_completed';
      runId: string;
      durationMs: number;
      stageSummaries: StageSummary[];
      dossier: BlueprintDossier;
      timestamp: string;
    }
  | {
      type: 'run_error';
      code: string;
      message: string;
      retryable: boolean;
      timestamp: string;
    };

export const CreateWorkspaceRequestSchema = z.object({
  brief: ProjectBriefSchema,
});

export const UpdateWorkspaceRequestSchema = z.object({
  brief: ProjectBriefSchema,
});

export const StartRunRequestSchema = z.object({
  workspaceId: z.string().regex(ID_REGEX, 'Invalid workspace identifier.').optional(),
  brief: ProjectBriefSchema,
});

export const ExportPackRequestSchema = z.object({
  workspaceTitle: z.string().trim().min(1).max(140),
  artifacts: z.array(ArtifactFileSchema).min(1).max(12),
});

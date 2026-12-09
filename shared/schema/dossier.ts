import { z } from 'zod';
import { SCHEMA_VERSION, SOURCE_TYPES } from './constants.js';
import { ProjectBriefSchema } from './brief.js';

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

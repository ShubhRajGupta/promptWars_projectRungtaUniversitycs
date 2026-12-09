import type {
  EvidenceItem,
  ProjectBrief,
  RequirementDecomposition,
} from '../../shared/schemas.js';
import type { z } from 'zod';
import type {
  ExecutionPlanSchema,
  ProblemBriefOutputSchema,
  QualityPlanSchema,
  RubricMappingItemSchema,
  SolutionSpecSchema,
  SystemArchitectureSchema,
} from '../../shared/schemas.js';

export interface PlannedQuery {
  query: string;
  theme: string;
  rationale: string;
}

export interface RawCitation {
  uri?: string;
  title?: string;
  snippet?: string;
}

export interface GroundedSearchResult {
  query: string;
  theme: string;
  summary: string;
  keyFinding: string;
  supportedDecision: string;
  rawCitations: RawCitation[];
}

export interface EvidenceReflection {
  sufficient: boolean;
  gapsIdentified: string[];
  contradictionsOrStaleNotes: string[];
  followUpRationale: string;
  followUpQueries: PlannedQuery[];
}

export interface SynthesizedSolutionResult {
  problemBrief: z.infer<typeof ProblemBriefOutputSchema>;
  solutionSpec: z.infer<typeof SolutionSpecSchema>;
}

export interface RubricAndExecutionResult {
  rubricMatrix: Array<z.infer<typeof RubricMappingItemSchema>>;
  executionPlan: z.infer<typeof ExecutionPlanSchema>;
  qualityPlan: z.infer<typeof QualityPlanSchema>;
}

export interface AgentProvider {
  readonly modelName: string;
  readonly isDemoOrFake: boolean;

  decomposeRequirements(
    brief: ProjectBrief,
    signal?: AbortSignal
  ): Promise<RequirementDecomposition>;

  planResearch(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    maxQueries: number,
    signal?: AbortSignal
  ): Promise<PlannedQuery[]>;

  groundedSearch(
    planned: PlannedQuery,
    brief: ProjectBrief,
    signal?: AbortSignal
  ): Promise<GroundedSearchResult>;

  reflectOnEvidence(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    evidence: EvidenceItem[],
    passNumber: number,
    maxFollowUpQueries: number,
    signal?: AbortSignal
  ): Promise<EvidenceReflection>;

  synthesizeSolution(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<SynthesizedSolutionResult>;

  designArchitecture(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<z.infer<typeof SystemArchitectureSchema>>;

  mapRubric(
    brief: ProjectBrief,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    architecture: z.infer<typeof SystemArchitectureSchema>,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<Array<z.infer<typeof RubricMappingItemSchema>>>;

  createExecutionAndQualityPlan(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    architecture: z.infer<typeof SystemArchitectureSchema>,
    rubricMatrix: Array<z.infer<typeof RubricMappingItemSchema>>,
    signal?: AbortSignal
  ): Promise<{
    executionPlan: z.infer<typeof ExecutionPlanSchema>;
    qualityPlan: z.infer<typeof QualityPlanSchema>;
  }>;
}

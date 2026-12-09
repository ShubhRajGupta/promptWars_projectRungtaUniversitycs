import { GoogleGenAI, ThinkingLevel, type Schema } from '@google/genai';
import { z } from 'zod';
import {
  ExecutionPlanSchema,
  ProblemBriefOutputSchema,
  QualityPlanSchema,
  RequirementDecompositionSchema,
  RubricMappingItemSchema,
  SolutionSpecSchema,
  SystemArchitectureSchema,
  type EvidenceItem,
  type ProjectBrief,
  type RequirementDecomposition,
} from '../../shared/schemas.js';
import { validateProviderReady, type AppConfig } from '../core/config.js';
import { sanitizeUntrustedText } from '../core/security.js';
import type {
  AgentProvider,
  EvidenceReflection,
  GroundedSearchResult,
  PlannedQuery,
  RawCitation,
  SynthesizedSolutionResult,
} from './types.js';
import {
  parseJsonResponse,
  summarizeEvidenceForPrompt,
  SYSTEM_SECURITY_GUARD,
  withTimeoutAndRetry,
  wrapUntrustedBrief,
} from './geminiHelpers.js';
import {
  ARCHITECTURE_RESPONSE_SCHEMA,
  DECOMPOSE_RESPONSE_SCHEMA,
  EXECUTION_QUALITY_RESPONSE_SCHEMA,
  PLAN_RESEARCH_RESPONSE_SCHEMA,
  REFLECTION_RESPONSE_SCHEMA,
  RUBRIC_MATRIX_RESPONSE_SCHEMA,
  SYNTHESIZE_SOLUTION_RESPONSE_SCHEMA,
} from './geminiSchemas.js';

const PROMPT_VERSION = 'v1.0.0';
const CACHE_TTL_MS = 10 * 60 * 1000;

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const PlannedQueriesZodSchema = z.object({
  queries: z.array(
    z.object({
      query: z.string().min(4).max(200),
      theme: z.string().min(2).max(80),
      rationale: z.string().min(4).max(240),
    })
  ),
});

const ReflectionZodSchema = z.object({
  sufficient: z.boolean(),
  gapsIdentified: z.array(z.string()),
  contradictionsOrStaleNotes: z.array(z.string()),
  followUpRationale: z.string(),
  followUpQueries: z.array(
    z.object({
      query: z.string(),
      theme: z.string(),
      rationale: z.string(),
    })
  ),
});

const SolutionSynthesisZodSchema = z.object({
  problemBrief: ProblemBriefOutputSchema,
  solutionSpec: SolutionSpecSchema,
});

const RubricMatrixZodSchema = z.object({
  rubricMatrix: z.array(RubricMappingItemSchema),
});

const ExecutionQualityZodSchema = z.object({
  executionPlan: ExecutionPlanSchema,
  qualityPlan: QualityPlanSchema,
});

export class GeminiAgentProvider implements AgentProvider {
  readonly modelName: string;
  readonly isDemoOrFake = false;

  private readonly config: AppConfig;
  private client: GoogleGenAI | null = null;
  private readonly searchCache = new Map<string, CacheEntry<GroundedSearchResult>>();

  constructor(config: AppConfig) {
    this.config = config;
    this.modelName = config.geminiModel;
  }

  private getClient(): GoogleGenAI {
    const ready = validateProviderReady(this.config);
    if (!ready.ok) {
      throw new Error(ready.message);
    }
    if (!this.client) {
      this.client = new GoogleGenAI({
        apiKey: this.config.geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return this.client;
  }

  private async generateStructured<T>(
    prompt: string,
    responseSchema: Schema,
    zodSchema: z.ZodType<T>,
    label: string,
    signal?: AbortSignal,
    thinkingLevel: ThinkingLevel = ThinkingLevel.LOW
  ): Promise<T> {
    const ai = this.getClient();
    return withTimeoutAndRetry(
      async () => {
        const response = await ai.models.generateContent({
          model: this.modelName,
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_SECURITY_GUARD,
            responseMimeType: 'application/json',
            responseSchema,
            thinkingConfig: { thinkingLevel },
          },
        });
        return parseJsonResponse(response.text, zodSchema, label);
      },
      this.config.requestTimeoutMs,
      signal
    );
  }

  async decomposeRequirements(
    brief: ProjectBrief,
    signal?: AbortSignal
  ): Promise<RequirementDecomposition> {
    const prompt = [
      'Decompose this hackathon project brief into concrete engineering dimensions, user needs, hard constraints, measurable success metrics, open unknowns, and prioritized delivery risks.',
      wrapUntrustedBrief(brief),
    ].join('\n\n');

    return this.generateStructured(
      prompt,
      DECOMPOSE_RESPONSE_SCHEMA,
      RequirementDecompositionSchema,
      'decompose_requirements',
      signal
    );
  }

  async planResearch(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    maxQueries: number,
    signal?: AbortSignal
  ): Promise<PlannedQuery[]> {
    const prompt = [
      `Create at most ${maxQueries} focused, distinct web search queries to verify authoritative documentation, domain practices, security controls, and accessibility standards for this project.`,
      'Avoid vague or duplicate queries. Prefer queries that surface official documentation and technical standards.',
      wrapUntrustedBrief(brief),
      `Decomposed requirements:\n${JSON.stringify(decomposition, null, 2)}`,
    ].join('\n\n');

    const result = await this.generateStructured(
      prompt,
      PLAN_RESEARCH_RESPONSE_SCHEMA,
      PlannedQueriesZodSchema,
      'plan_research',
      signal
    );
    return result.queries.slice(0, maxQueries);
  }

  async groundedSearch(
    planned: PlannedQuery,
    brief: ProjectBrief,
    signal?: AbortSignal
  ): Promise<GroundedSearchResult> {
    const cacheKey = `${planned.query.toLowerCase().trim()}::${this.modelName}::${PROMPT_VERSION}`;
    const cached = this.searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const ai = this.getClient();
    const prompt = [
      `Research theme: ${sanitizeUntrustedText(planned.theme, 80)}`,
      `Query: ${sanitizeUntrustedText(planned.query, 200)}`,
      `Project context: ${sanitizeUntrustedText(brief.title, 140)} (${sanitizeUntrustedText(brief.domain || 'Engineering', 120)})`,
      'Use Google Search grounding to find authoritative, current documentation or standards relevant to this query.',
      'Summarize the single most concrete technical finding in original wording (2–3 sentences) and state which architecture or engineering decision it informs.',
      'Format strictly as two labeled lines:\nFINDING: <concise original synthesis>\nDECISION: <which engineering decision this informs>',
    ].join('\n');

    const result = await withTimeoutAndRetry(
      async () => {
        const response = await ai.models.generateContent({
          model: this.modelName,
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_SECURITY_GUARD,
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const text = (response.text || '').trim();
        const findingMatch = text.match(/FINDING:\s*(.+?)(?=\nDECISION:|$)/is);
        const decisionMatch = text.match(/DECISION:\s*(.+)$/is);

        const keyFinding =
          findingMatch?.[1]?.trim() ||
          text.slice(0, 360) ||
          `Grounded synthesis for ${planned.theme}.`;
        const supportedDecision =
          decisionMatch?.[1]?.trim() || `Informs ${planned.theme} design choices.`;

        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const rawCitations: RawCitation[] = [];
        for (const chunk of chunks) {
          const web = (chunk as { web?: { uri?: string; title?: string } })?.web;
          if (web?.uri) {
            rawCitations.push({ uri: web.uri, title: web.title });
          }
        }

        return {
          query: planned.query,
          theme: planned.theme,
          summary: text.slice(0, 500),
          keyFinding,
          supportedDecision,
          rawCitations,
        };
      },
      this.config.requestTimeoutMs,
      signal
    );

    this.searchCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value: result,
    });
    return result;
  }

  async reflectOnEvidence(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    evidence: EvidenceItem[],
    passNumber: number,
    maxFollowUpQueries: number,
    signal?: AbortSignal
  ): Promise<EvidenceReflection> {
    const prompt = [
      `Review the normalized evidence gathered after research pass ${passNumber}.`,
      'Determine whether there is a material engineering gap that could change the architecture or security design.',
      `Only propose follow-up queries (at most ${maxFollowUpQueries}) if a material gap exists and passNumber === 1. Never loop merely to collect extra sources.`,
      wrapUntrustedBrief(brief),
      `Requirements:\n${JSON.stringify(decomposition, null, 2)}`,
      summarizeEvidenceForPrompt(evidence),
    ].join('\n\n');

    const parsed = await this.generateStructured(
      prompt,
      REFLECTION_RESPONSE_SCHEMA,
      ReflectionZodSchema,
      'reflect_on_evidence',
      signal
    );

    return {
      ...parsed,
      followUpQueries: parsed.followUpQueries.slice(0, maxFollowUpQueries),
    };
  }

  async synthesizeSolution(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<SynthesizedSolutionResult> {
    const prompt = [
      'Synthesize a crisp Problem Brief and Solution Specification grounded in the verified evidence ledger.',
      'Provide 2–3 distinct solutionOptions comparing realistic approaches (feasibility, userImpact, complexity, securityPosture, demoability, tradeoffs) and mark exactly one recommended.',
      'Reference exact evidence IDs from the evidence list inside coreFeatures.evidenceIds where applicable.',
      'Explicitly state assumptions where evidence is partial, and clearly define realistic Out-of-Scope items for the time budget.',
      wrapUntrustedBrief(brief),
      `Decomposition:\n${JSON.stringify(decomposition, null, 2)}`,
      summarizeEvidenceForPrompt(evidence),
    ].join('\n\n');

    return this.generateStructured(
      prompt,
      SYNTHESIZE_SOLUTION_RESPONSE_SCHEMA,
      SolutionSynthesisZodSchema,
      'synthesize_solution',
      signal,
      ThinkingLevel.MEDIUM
    );
  }

  async designArchitecture(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<z.infer<typeof SystemArchitectureSchema>> {
    const prompt = [
      'Design a practical, single-service modular monolith architecture suited for the team size and hackathon deadline.',
      'Include 2–4 concise Architecture Decision Records (adrs) explaining key technology choices, alternatives considered, tradeoffs, and supporting evidenceIds.',
      'Produce valid Mermaid flowchart syntax (without markdown code fences) for systemMermaid and workflowMermaid using simple alphanumeric node IDs like A[Label] --> B[Label].',
      wrapUntrustedBrief(brief),
      `Decomposition:\n${JSON.stringify(decomposition, null, 2)}`,
      `Solution Spec:\n${JSON.stringify(solutionSpec, null, 2)}`,
      summarizeEvidenceForPrompt(evidence),
    ].join('\n\n');

    return this.generateStructured(
      prompt,
      ARCHITECTURE_RESPONSE_SCHEMA,
      SystemArchitectureSchema,
      'design_architecture',
      signal,
      ThinkingLevel.MEDIUM
    );
  }

  async mapRubric(
    brief: ProjectBrief,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    architecture: z.infer<typeof SystemArchitectureSchema>,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<Array<z.infer<typeof RubricMappingItemSchema>>> {
    const prompt = [
      'Map EVERY supplied judging rubric criterion to concrete product features, implementation components, verification evidence, and relevant evidence IDs.',
      'Do not omit any supplied criterion. Use readinessStatus of Covered, Partial, or Needs Attention honestly.',
      wrapUntrustedBrief(brief),
      `Solution Features:\n${JSON.stringify(solutionSpec.coreFeatures, null, 2)}`,
      `Architecture Components:\n${JSON.stringify(architecture.components, null, 2)}`,
      summarizeEvidenceForPrompt(evidence),
    ].join('\n\n');

    const parsed = await this.generateStructured(
      prompt,
      RUBRIC_MATRIX_RESPONSE_SCHEMA,
      RubricMatrixZodSchema,
      'map_rubric',
      signal
    );
    return parsed.rubricMatrix;
  }

  async createExecutionAndQualityPlan(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    architecture: z.infer<typeof SystemArchitectureSchema>,
    rubricMatrix: Array<z.infer<typeof RubricMappingItemSchema>>,
    signal?: AbortSignal
  ): Promise<{
    executionPlan: z.infer<typeof ExecutionPlanSchema>;
    qualityPlan: z.infer<typeof QualityPlanSchema>;
  }> {
    const prompt = [
      `Produce a realistic Execution Plan for a ${brief.timeBudgetHours}-hour hackathon with ${brief.teamSize} team member(s), plus a concrete Quality Plan covering offline tests, security controls, WCAG AA accessibility criteria, operational checks, and failure modes.`,
      'Use clean task IDs (T-01, T-02, ...) and milestone IDs (M1, M2, ...), ensuring every task dependency references a valid earlier task ID.',
      wrapUntrustedBrief(brief),
      `Risks:\n${JSON.stringify(decomposition.risks, null, 2)}`,
      `Core Features:\n${JSON.stringify(solutionSpec.coreFeatures, null, 2)}`,
      `Components:\n${JSON.stringify(architecture.components, null, 2)}`,
      `Rubric Coverage:\n${JSON.stringify(rubricMatrix, null, 2)}`,
    ].join('\n\n');

    return this.generateStructured(
      prompt,
      EXECUTION_QUALITY_RESPONSE_SCHEMA,
      ExecutionQualityZodSchema,
      'create_execution_plan',
      signal,
      ThinkingLevel.MEDIUM
    );
  }
}

import crypto from 'node:crypto';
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
import {
  FALLBACK_GEMINI_MODEL,
  validateProviderReady,
  type AppConfig,
} from '../core/config.js';
import { logStructured } from '../core/logging.js';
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
  isQuotaOrRateLimitError,
  isRetryableProviderError,
  parseJsonResponse,
  summarizeEvidenceForPrompt,
  SYSTEM_SECURITY_GUARD,
  withTimeoutAndRetry,
  wrapUntrustedBrief,
} from './geminiHelpers.js';
import {
  ARCHITECTURE_RESPONSE_SCHEMA,
  DECOMPOSE_AND_PLAN_RESPONSE_SCHEMA,
  EXECUTION_QUALITY_RESPONSE_SCHEMA,
  PLAN_RESEARCH_RESPONSE_SCHEMA,
  REFLECTION_RESPONSE_SCHEMA,
} from './geminiSchemas.js';

const CACHE_TTL_MS = 10 * 60 * 1000;
const MODEL_COOLDOWN_MS = 10 * 60 * 1000;
const SEARCH_COOLDOWN_MS = 5 * 60 * 1000;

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

const DecomposeAndPlanZodSchema = z.object({
  decomposition: RequirementDecompositionSchema,
  queries: PlannedQueriesZodSchema.shape.queries,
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

const SolutionAndArchitectureZodSchema = z.object({
  problemBrief: ProblemBriefOutputSchema,
  solutionSpec: SolutionSpecSchema,
  architecture: SystemArchitectureSchema,
});

const ExecutionQualityZodSchema = z.object({
  executionPlan: ExecutionPlanSchema,
  qualityPlan: QualityPlanSchema,
});

const RubricAndExecutionZodSchema = z.object({
  rubricMatrix: z.array(RubricMappingItemSchema),
  executionPlan: ExecutionPlanSchema,
  qualityPlan: QualityPlanSchema,
});

function asStringArray(value: unknown, maxLen: number, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
    .filter(Boolean)
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function normalizeEnum<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  const candidate = String(raw || '').trim().toLowerCase();
  const matched = allowed.find((item) => item.toLowerCase() === candidate);
  return matched || fallback;
}

function normalizeSize(raw: unknown): 'S' | 'M' | 'L' {
  const s = String(raw || '').trim().toUpperCase();
  if (s === 'S' || s.startsWith('SMALL') || s === 'LOW') return 'S';
  if (s === 'L' || s.startsWith('LARGE') || s === 'HIGH') return 'L';
  return 'M';
}

function clampQueryList(rawQueries: unknown): Array<{ query: string; theme: string; rationale: string }> {
  if (!Array.isArray(rawQueries)) return [];
  return rawQueries
    .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
    .map((q) => ({
      query:
        String(q.query || 'software architecture best practices').trim().slice(0, 200) ||
        'software architecture best practices',
      theme: String(q.theme || 'Architecture').trim().slice(0, 80) || 'Architecture',
      rationale:
        String(q.rationale || 'Verify technical design tradeoffs.').trim().slice(0, 240) ||
        'Verify technical design tradeoffs.',
    }))
    .filter((q) => q.query.length >= 4 && q.theme.length >= 2 && q.rationale.length >= 4);
}

function normalizeDecompositionObject(raw: unknown, brief: ProjectBrief): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const obj = raw as Record<string, unknown>;
  const risksRaw = Array.isArray(obj.risks) ? obj.risks : [];
  const risks =
    risksRaw.length > 0
      ? risksRaw
          .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
          .slice(0, 8)
          .map((r) => ({
            risk: String(r.risk || 'Delivery schedule risk').trim(),
            severity: normalizeEnum(r.severity, ['High', 'Medium', 'Low'] as const, 'Medium'),
            mitigation: String(r.mitigation || 'Prioritize core MVP scope.').trim(),
          }))
      : [
          {
            risk: 'Scope creep within limited build window',
            severity: 'Medium' as const,
            mitigation: 'Lock MVP deliverables early.',
          },
        ];

  return {
    dimensions: asStringArray(obj.dimensions, 10, [
      `Core workflow for ${brief.title}`,
      'Security & reliability',
    ]),
    userNeeds: asStringArray(obj.userNeeds, 10, [
      `Reliable workflow for ${brief.targetUsers || 'engineers'}`,
    ]),
    hardConstraints: asStringArray(obj.hardConstraints, 10, [`${brief.timeBudgetHours}h delivery window`]),
    successMetrics: asStringArray(obj.successMetrics, 10, ['Core user workflow verified end-to-end']),
    unknowns: asStringArray(obj.unknowns, 10, []),
    risks,
  };
}

function normalizeSolutionPayload(
  raw: unknown,
  brief: ProjectBrief,
  decomposition: RequirementDecomposition
): {
  problemBrief: z.infer<typeof ProblemBriefOutputSchema>;
  solutionSpec: z.infer<typeof SolutionSpecSchema>;
} {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pb = (obj.problemBrief && typeof obj.problemBrief === 'object' ? obj.problemBrief : {}) as Record<
    string,
    unknown
  >;
  const ss = (obj.solutionSpec && typeof obj.solutionSpec === 'object' ? obj.solutionSpec : {}) as Record<
    string,
    unknown
  >;

  const rawOptions = Array.isArray(ss.solutionOptions) ? ss.solutionOptions : [];
  const solutionOptions = rawOptions
    .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
    .slice(0, 4)
    .map((o, idx) => ({
      id: String(o.id || `opt-${idx + 1}`).trim(),
      name: String(o.name || `Option ${idx + 1}`).trim(),
      summary: String(o.summary || 'Proposed engineering approach.').trim(),
      feasibility: normalizeEnum(o.feasibility, ['High', 'Medium', 'Low'] as const, 'High'),
      userImpact: normalizeEnum(o.userImpact, ['High', 'Medium', 'Low'] as const, 'High'),
      complexity: normalizeEnum(o.complexity, ['Low', 'Medium', 'High'] as const, 'Medium'),
      securityPosture: String(o.securityPosture || 'Standard least-privilege controls.').trim(),
      demoability: String(o.demoability || 'Ready for live end-to-end demonstration.').trim(),
      recommended: Boolean(o.recommended ?? idx === 0),
      tradeoffs: asStringArray(o.tradeoffs, 6, ['Balances delivery speed against horizontal scale.']),
    }));

  const rawJourney = Array.isArray(ss.userJourney) ? ss.userJourney : [];
  const userJourney =
    rawJourney.length > 0
      ? rawJourney
          .filter((j): j is Record<string, unknown> => Boolean(j && typeof j === 'object'))
          .slice(0, 8)
          .map((j, idx) => ({
            step: typeof j.step === 'number' && Number.isInteger(j.step) && j.step >= 1 ? j.step : idx + 1,
            actor: String(j.actor || 'User').trim(),
            action: String(j.action || 'Interacts with the workspace').trim(),
            outcome: String(j.outcome || 'Receives verified plan output').trim(),
          }))
      : [
          {
            step: 1,
            actor: 'Engineer',
            action: 'Submits structured brief and constraints',
            outcome: 'Generates architecture and delivery tasks',
          },
        ];

  const rawFeatures = Array.isArray(ss.coreFeatures) ? ss.coreFeatures : [];
  const coreFeatures =
    rawFeatures.length > 0
      ? rawFeatures
          .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
          .slice(0, 8)
          .map((f, idx) => ({
            name: String(f.name || `Core Capability ${idx + 1}`).trim(),
            description: String(f.description || 'Essential system capability.').trim(),
            evidenceIds: asStringArray(f.evidenceIds, 8, []),
          }))
      : [
          {
            name: 'Core Workflow Engine',
            description: 'Executes the primary user journey end-to-end.',
            evidenceIds: [],
          },
        ];

  return {
    problemBrief: {
      summary: String(pb.summary || brief.problemStatement).trim(),
      targetUsers: asStringArray(pb.targetUsers, 8, [brief.targetUsers || 'End users']),
      context: String(pb.context || `${brief.track} (${brief.timeBudgetHours}h)`).trim(),
      constraints: asStringArray(pb.constraints, 10, decomposition.hardConstraints),
      assumptions: asStringArray(pb.assumptions, 10, [
        'Engineering assumptions should be verified prior to launch.',
      ]),
      measurableOutcomes: asStringArray(pb.measurableOutcomes, 10, decomposition.successMetrics),
    },
    solutionSpec: {
      productConcept: String(ss.productConcept || `${brief.title} execution workspace.`).trim(),
      whyAgentNotChatbot: String(
        ss.whyAgentNotChatbot ||
          'Enforces structured state stages, bounded research, and deterministic quality checks.'
      ).trim(),
      solutionOptions: solutionOptions.length > 0 ? solutionOptions : undefined,
      userJourney,
      coreFeatures,
      outOfScope: asStringArray(ss.outOfScope, 8, ['Multi-region failover outside MVP window']),
      differentiators: asStringArray(ss.differentiators, 8, [
        'Deterministic quality gate and exportable engineering plan.',
      ]),
    },
  };
}

function normalizeArchitecturePayload(
  raw: unknown,
  brief: ProjectBrief
): z.infer<typeof SystemArchitectureSchema> {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawComponents = Array.isArray(obj.components) ? obj.components : [];
  const components =
    rawComponents.length > 0
      ? rawComponents
          .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
          .slice(0, 10)
          .map((c, idx) => ({
            name: String(c.name || `Component ${idx + 1}`).trim(),
            layer: normalizeEnum(
              c.layer,
              ['Frontend', 'API', 'Agent', 'Data', 'Infrastructure', 'External'] as const,
              'API'
            ),
            responsibility: String(c.responsibility || 'Handles core application logic.').trim(),
            technology: String(c.technology || 'TypeScript / Node.js').trim(),
          }))
      : [
          {
            name: 'Web Frontend',
            layer: 'Frontend' as const,
            responsibility: 'User interface and interactive state management.',
            technology: 'React + TypeScript',
          },
          {
            name: 'Application Service',
            layer: 'API' as const,
            responsibility: 'Business logic, validation, and data persistence.',
            technology: 'Express + Node.js',
          },
        ];

  const rawAdrs = Array.isArray(obj.adrs) ? obj.adrs : [];
  const adrs = rawAdrs
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
    .slice(0, 8)
    .map((a, idx) => ({
      id: String(a.id || `ADR-0${idx + 1}`).trim(),
      title: String(a.title || `Architecture Decision ${idx + 1}`).trim(),
      context: String(a.context || `Delivery constraints for ${brief.title}.`).trim(),
      decision: String(a.decision || 'Adopt modular monolith deployment.').trim(),
      alternativesConsidered: asStringArray(a.alternativesConsidered, 5, ['Microservices split']),
      tradeoffs: String(a.tradeoffs || 'Faster delivery vs. independent service scaling.').trim(),
      evidenceIds: asStringArray(a.evidenceIds, 8, []),
    }));

  const rawApis = Array.isArray(obj.apiContracts) ? obj.apiContracts : [];
  const apiContracts =
    rawApis.length > 0
      ? rawApis
          .filter((api): api is Record<string, unknown> => Boolean(api && typeof api === 'object'))
          .slice(0, 10)
          .map((api) => ({
            method: normalizeEnum(
              api.method,
              ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'] as const,
              'POST'
            ),
            path: String(api.path || '/api/v1/resource').trim(),
            auth: String(api.auth || 'Bearer ID Token').trim(),
            purpose: String(api.purpose || 'Executes core API operation.').trim(),
          }))
      : [
          {
            method: 'GET' as const,
            path: '/api/v1/health',
            auth: 'Public',
            purpose: 'Service health verification',
          },
        ];

  return {
    overview: String(obj.overview || `Modular monolith architecture for ${brief.title}.`).trim(),
    components,
    adrs: adrs.length > 0 ? adrs : undefined,
    dataFlow: asStringArray(obj.dataFlow, 10, [
      'Client sends validated payload to API layer',
      'API orchestrates processing and persists state',
    ]),
    apiContracts,
    persistenceModel: String(obj.persistenceModel || 'Owner-scoped document collections.').trim(),
    securityBoundaries: asStringArray(obj.securityBoundaries, 10, [
      'Server-side secret isolation (no keys in client bundle)',
      'Strict input schema validation and per-user authorization',
    ]),
    deploymentTopology: String(obj.deploymentTopology || 'Single containerized web service.').trim(),
    systemMermaid: stripMermaidFences(
      String(obj.systemMermaid || 'flowchart LR\n  UI[Frontend] --> API[Backend API]\n  API --> DB[(Database)]')
    ),
    workflowMermaid: stripMermaidFences(
      String(obj.workflowMermaid || 'flowchart LR\n  A[Input] --> B[Process]\n  B --> C[Output]')
    ),
  };
}

function normalizeExecutionAndQualityPayload(raw: unknown, brief: ProjectBrief) {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const execRaw = (obj.executionPlan && typeof obj.executionPlan === 'object'
    ? obj.executionPlan
    : {}) as Record<string, unknown>;
  const qualRaw = (obj.qualityPlan && typeof obj.qualityPlan === 'object'
    ? obj.qualityPlan
    : {}) as Record<string, unknown>;

  const rawMilestones = Array.isArray(execRaw.milestones) ? execRaw.milestones : [];
  const milestones =
    rawMilestones.length > 0
      ? rawMilestones
          .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
          .slice(0, 6)
          .map((m, idx) => ({
            id: String(m.id || `M${idx + 1}`).trim(),
            name: String(m.name || `Milestone ${idx + 1}`).trim(),
            window: String(m.window || `Phase ${idx + 1}`).trim(),
            objective: String(m.objective || 'Deliver core milestone capability.').trim(),
            deliverables: asStringArray(m.deliverables, 6, ['Verified milestone deliverable']),
          }))
      : [
          {
            id: 'M1',
            name: 'Core MVP Build',
            window: `Hours 0–${brief.timeBudgetHours}`,
            objective: 'Ship end-to-end functional prototype with tests.',
            deliverables: ['Core application', 'Automated verification'],
          },
        ];

  const rawTasks = Array.isArray(execRaw.tasks) ? execRaw.tasks : [];
  const tasksRawNorm =
    rawTasks.length > 0
      ? rawTasks
          .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
          .slice(0, 14)
          .map((t, idx) => ({
            id: String(t.id || `T-0${idx + 1}`).trim(),
            title: String(t.title || `Implementation Task ${idx + 1}`).trim(),
            milestoneId: String(t.milestoneId || milestones[0].id).trim(),
            priority: normalizeEnum(t.priority, ['P0', 'P1', 'P2'] as const, 'P0'),
            complexity: normalizeSize(t.complexity),
            ownerRole: String(t.ownerRole || 'Full-Stack Engineer').trim(),
            dependencies: asStringArray(t.dependencies, 6, []),
            acceptanceCriteria: String(
              t.acceptanceCriteria || 'Verified cleanly via automated tests and manual check.'
            ).trim(),
          }))
      : [
          {
            id: 'T-01',
            title: 'Implement core application pipeline and validation',
            milestoneId: milestones[0].id,
            priority: 'P0' as const,
            complexity: 'M' as const,
            ownerRole: 'Full-Stack Engineer',
            dependencies: [],
            acceptanceCriteria: 'Core API and UI workflow verified end-to-end.',
          },
        ];

  const taskIds = new Set(tasksRawNorm.map((t) => t.id));
  const tasks = tasksRawNorm.map((t) => ({
    ...t,
    dependencies: t.dependencies.filter((dep) => dep !== t.id && taskIds.has(dep)),
  }));

  const rawTests = Array.isArray(qualRaw.unitAndIntegrationTests) ? qualRaw.unitAndIntegrationTests : [];
  const unitAndIntegrationTests =
    rawTests.length >= 2
      ? rawTests
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .slice(0, 6)
          .map((s, idx) => ({
            suite: String(s.suite || `Test Suite ${idx + 1}`).trim(),
            scope: String(s.scope || 'Core business logic and contracts.').trim(),
            offlineStrategy: String(s.offlineStrategy || 'Mock upstream external services locally.').trim(),
          }))
      : [
          {
            suite: 'Unit & Schema Suite',
            scope: 'Validation rules, state transitions, and edge-case handling.',
            offlineStrategy: 'Runs deterministically in-memory without network calls.',
          },
          {
            suite: 'API Integration Suite',
            scope: 'Endpoint authorization, error envelopes, and end-to-end data flow.',
            offlineStrategy: 'Runs against test providers and temporary state.',
          },
        ];

  const rawSecurity = Array.isArray(qualRaw.securityControls) ? qualRaw.securityControls : [];
  const securityControls =
    rawSecurity.length >= 2
      ? rawSecurity
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .slice(0, 6)
          .map((s, idx) => ({
            control: String(s.control || `Security Control ${idx + 1}`).trim(),
            enforcementLayer: String(s.enforcementLayer || 'API Middleware').trim(),
            verificationMethod: String(s.verificationMethod || 'Automated integration assertion.').trim(),
          }))
      : [
          {
            control: 'Server-Side Secret & API Key Isolation',
            enforcementLayer: 'Backend Runtime & Config',
            verificationMethod: 'Verify client bundle and responses never contain secrets.',
          },
          {
            control: 'Strict Schema Validation & Authorization',
            enforcementLayer: 'API Gateway & Data Rules',
            verificationMethod: 'Reject malformed payloads and cross-user access.',
          },
        ];

  const rawFailures = Array.isArray(qualRaw.failureModes) ? qualRaw.failureModes : [];
  const failureModes =
    rawFailures.length > 0
      ? rawFailures
          .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
          .slice(0, 6)
          .map((f) => ({
            mode: String(f.mode || 'Upstream API timeout or 503').trim(),
            impact: String(f.impact || 'Request stalls temporarily').trim(),
            recovery: String(f.recovery || 'Bounded retry + model fallback + clear user message').trim(),
          }))
      : [
          {
            mode: 'Upstream API rate limit or timeout',
            impact: 'Request degrades or pauses.',
            recovery: 'Retry with bounded backoff and surface actionable recovery.',
          },
        ];

  return {
    executionPlan: {
      criticalPath: asStringArray(
        execRaw.criticalPath,
        8,
        tasks.slice(0, 4).map((t) => `${t.id}: ${t.title}`)
      ),
      milestones,
      tasks,
    },
    qualityPlan: {
      unitAndIntegrationTests,
      securityControls,
      accessibilityCriteria: asStringArray(qualRaw.accessibilityCriteria, 8, [
        'Keyboard-navigable controls with visible focus rings',
        'WCAG AA text contrast and prefers-reduced-motion support',
      ]),
      operationalChecks: asStringArray(qualRaw.operationalChecks, 8, [
        'Health and readiness endpoints respond HTTP 200 without leaking secrets',
      ]),
      failureModes,
    },
  };
}

function normalizeRubricAndExecutionPayload(raw: unknown, brief: ProjectBrief): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const obj = raw as Record<string, unknown>;
  const rawMatrix = Array.isArray(obj.rubricMatrix) ? obj.rubricMatrix : [];
  const rubricMatrix = rawMatrix
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object'))
    .map((row, idx) => ({
      criterionId: String(row.criterionId || brief.rubricCriteria[idx]?.id || `crit-${idx + 1}`).trim(),
      criterionName: String(
        row.criterionName || brief.rubricCriteria[idx]?.name || `Criterion ${idx + 1}`
      ).trim(),
      productFeatures: asStringArray(row.productFeatures, 6, ['Core Product Workflow']),
      implementationComponents: asStringArray(row.implementationComponents, 6, ['Application Service']),
      verificationEvidence: String(
        row.verificationEvidence || 'Verified by automated tests and manual inspection.'
      ).trim(),
      evidenceIds: asStringArray(row.evidenceIds, 8, []),
      readinessStatus: normalizeEnum(
        row.readinessStatus,
        ['Covered', 'Partial', 'Needs Attention'] as const,
        'Covered'
      ),
    }));

  const { executionPlan, qualityPlan } = normalizeExecutionAndQualityPayload(obj, brief);
  return {
    rubricMatrix,
    executionPlan,
    qualityPlan,
  };
}

function stripMermaidFences(diagram: string): string {
  return diagram
    .replace(/^```(?:mermaid)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function filterValidEvidenceIds(ids: string[], validSet: Set<string>): string[] {
  if (validSet.size === 0) return [];
  return ids.filter((id) => validSet.has(id));
}

function hashKey(input: unknown): string {
  return crypto.createHash('sha1').update(JSON.stringify(input)).digest('hex').slice(0, 16);
}

export class GeminiAgentProvider implements AgentProvider {
  readonly modelName: string;
  readonly isDemoOrFake = false;

  private readonly config: AppConfig;
  private client: GoogleGenAI | null = null;
  private primaryCooldownUntil = 0;
  private searchCooldownUntil = 0;
  private readonly searchCache = new Map<string, CacheEntry<GroundedSearchResult>>();
  private readonly plannedQueryCache = new Map<string, CacheEntry<PlannedQuery[]>>();
  private readonly architectureCache = new Map<
    string,
    CacheEntry<z.infer<typeof SystemArchitectureSchema>>
  >();
  private readonly executionPlanCache = new Map<
    string,
    CacheEntry<{
      executionPlan: z.infer<typeof ExecutionPlanSchema>;
      qualityPlan: z.infer<typeof QualityPlanSchema>;
    }>
  >();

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

  private getModelOrder(): string[] {
    if (this.modelName === FALLBACK_GEMINI_MODEL) {
      return [this.modelName];
    }
    if (Date.now() < this.primaryCooldownUntil) {
      return [FALLBACK_GEMINI_MODEL];
    }
    return [this.modelName, FALLBACK_GEMINI_MODEL];
  }

  private buildThinkingConfig(model: string): { thinkingConfig?: { thinkingLevel: ThinkingLevel } } {
    if (model === FALLBACK_GEMINI_MODEL) {
      return {};
    }
    return { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } };
  }

  private async runAcrossModels<T>(
    label: string,
    fn: (model: string, signal: AbortSignal) => Promise<T>,
    outerSignal?: AbortSignal
  ): Promise<T> {
    const models = this.getModelOrder();
    let lastError: unknown;

    for (let i = 0; i < models.length; i += 1) {
      const model = models[i];
      const hasFallbackNext = i < models.length - 1;
      const timeoutMs = hasFallbackNext
        ? Math.min(this.config.requestTimeoutMs, 10_000)
        : this.config.requestTimeoutMs;
      const maxRetries = hasFallbackNext ? 0 : 4;

      try {
        return await withTimeoutAndRetry(
          (signal) => fn(model, signal),
          timeoutMs,
          outerSignal,
          maxRetries
        );
      } catch (error) {
        lastError = error;
        if (outerSignal?.aborted || !isRetryableProviderError(error)) {
          throw error;
        }
        if (model === this.modelName && model !== FALLBACK_GEMINI_MODEL) {
          this.primaryCooldownUntil = Date.now() + MODEL_COOLDOWN_MS;
        }
        if (hasFallbackNext) {
          logStructured(
            'warn',
            `Primary model ${model} unavailable on ${label}; switching to ${models[i + 1]}`,
            { stage: label }
          );
        }
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Gemini request failed during ${label}.`);
  }

  private async generateStructured<T>(
    prompt: string,
    responseSchema: Schema | undefined,
    zodSchema: z.ZodType<T>,
    label: string,
    signal?: AbortSignal,
    normalize?: (raw: unknown) => unknown
  ): Promise<T> {
    const ai = this.getClient();
    return this.runAcrossModels(
      label,
      async (model, attemptSignal) => {
        const useGrammar = Boolean(responseSchema && model !== FALLBACK_GEMINI_MODEL);
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: attemptSignal,
            systemInstruction: SYSTEM_SECURITY_GUARD,
            responseMimeType: 'application/json',
            ...(useGrammar ? { responseSchema } : {}),
            ...this.buildThinkingConfig(model),
          },
        });
        return parseJsonResponse(response.text, zodSchema, label, normalize);
      },
      signal
    );
  }

  async decomposeRequirements(
    brief: ProjectBrief,
    signal?: AbortSignal
  ): Promise<RequirementDecomposition> {
    const cacheKey = hashKey(brief);
    const prompt = [
      'Decompose this software engineering brief and generate research search queries. Return ONLY valid JSON with this exact shape:',
      JSON.stringify({
        decomposition: {
          dimensions: ['string'],
          userNeeds: ['string'],
          hardConstraints: ['string'],
          successMetrics: ['string'],
          unknowns: ['string'],
          risks: [{ risk: 'string', severity: 'High|Medium|Low', mitigation: 'string' }],
        },
        queries: [{ query: 'string', theme: 'string', rationale: 'string' }],
      }),
      `Provide ${this.config.maxInitialSearches} distinct technical search queries covering architecture, security, and accessibility.`,
      wrapUntrustedBrief(brief),
    ].join('\n\n');

    const result = await this.generateStructured(
      prompt,
      DECOMPOSE_AND_PLAN_RESPONSE_SCHEMA,
      DecomposeAndPlanZodSchema,
      'decompose_requirements',
      signal,
      (raw) => {
        if (!raw || typeof raw !== 'object') return raw;
        const obj = raw as Record<string, unknown>;
        return {
          decomposition: normalizeDecompositionObject(obj.decomposition, brief),
          queries: clampQueryList(obj.queries),
        };
      }
    );

    if (result.queries.length > 0) {
      this.plannedQueryCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        value: result.queries,
      });
    }

    return result.decomposition;
  }

  async planResearch(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    maxQueries: number,
    signal?: AbortSignal
  ): Promise<PlannedQuery[]> {
    const cacheKey = hashKey(brief);
    const cached = this.plannedQueryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      this.plannedQueryCache.delete(cacheKey);
      return cached.value.slice(0, maxQueries);
    }

    const prompt = [
      `Create at most ${maxQueries} focused, distinct web search queries. Return JSON: {"queries":[{"query":"...","theme":"...","rationale":"..."}]}`,
      wrapUntrustedBrief(brief),
      `Decomposed requirements:\n${JSON.stringify(decomposition, null, 2)}`,
    ].join('\n\n');

    const result = await this.generateStructured(
      prompt,
      PLAN_RESEARCH_RESPONSE_SCHEMA,
      PlannedQueriesZodSchema,
      'plan_research',
      signal,
      (raw) => {
        if (!raw || typeof raw !== 'object') return raw;
        const obj = raw as Record<string, unknown>;
        return { queries: clampQueryList(obj.queries) };
      }
    );
    return result.queries.slice(0, maxQueries);
  }

  async groundedSearch(
    planned: PlannedQuery,
    brief: ProjectBrief,
    signal?: AbortSignal
  ): Promise<GroundedSearchResult> {
    const cacheKey = `${planned.query.toLowerCase().trim()}`;
    const cached = this.searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const ai = this.getClient();
    const safeTheme = sanitizeUntrustedText(planned.theme, 80);
    const safeQuery = sanitizeUntrustedText(planned.query, 200);
    const safeContext = `${sanitizeUntrustedText(brief.title, 140)} (${sanitizeUntrustedText(brief.domain || 'Engineering', 120)})`;

    if (Date.now() < this.searchCooldownUntil) {
      return {
        query: planned.query,
        theme: planned.theme,
        summary: `Live web search skipped during quota cooldown for ${safeTheme}.`,
        keyFinding: `[Engineering Assumption — live web search quota unavailable] Verify ${safeTheme} practices manually.`,
        supportedDecision: `Informs ${safeTheme} architecture choices (verify externally).`,
        rawCitations: [],
      };
    }

    const searchPrompt = [
      `Research theme: ${safeTheme}`,
      `Query: ${safeQuery}`,
      `Project context: ${safeContext}`,
      'Use Google Search grounding to find authoritative documentation or technical standards relevant to this query.',
      'Summarize the key technical finding in 2 sentences and state which architecture decision it informs.',
      'Format strictly as two labeled lines:\nFINDING: <concise original synthesis>\nDECISION: <which engineering decision this informs>',
    ].join('\n');

    try {
      const searchTimeout = Math.min(9_000, this.config.requestTimeoutMs);
      const searchModel = this.getModelOrder()[0];
      const grounded = await withTimeoutAndRetry(
        async (attemptSignal) => {
          const response = await ai.models.generateContent({
            model: searchModel,
            contents: searchPrompt,
            config: {
              abortSignal: attemptSignal,
              systemInstruction: SYSTEM_SECURITY_GUARD,
              tools: [{ googleSearch: {} }],
              ...this.buildThinkingConfig(searchModel),
            },
          });

          const text = (response.text || '').trim();
          const findingMatch = text.match(/FINDING:\s*(.+?)(?=\nDECISION:|$)/is);
          const decisionMatch = text.match(/DECISION:\s*(.+)$/is);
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
            keyFinding:
              findingMatch?.[1]?.trim() ||
              text.slice(0, 360) ||
              `Grounded synthesis for ${planned.theme}.`,
            supportedDecision:
              decisionMatch?.[1]?.trim() || `Informs ${planned.theme} design choices.`,
            rawCitations,
          };
        },
        searchTimeout,
        signal,
        0
      );

      this.searchCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        value: grounded,
      });
      return grounded;
    } catch (err) {
      if (signal?.aborted) {
        throw err;
      }
      if (isQuotaOrRateLimitError(err)) {
        this.searchCooldownUntil = Date.now() + SEARCH_COOLDOWN_MS;
      }
      logStructured(
        'warn',
        `Google Search grounding unavailable for "${safeTheme}"; proceeding with explicit engineering-assumption mode.`,
        { stage: 'parallel_research' }
      );
      return {
        query: planned.query,
        theme: planned.theme,
        summary: `Web search grounding unavailable for ${safeTheme}; proceeding without external URLs.`,
        keyFinding: `[Engineering Assumption — live web search unavailable] Apply standard ${safeTheme} best practices and verify externally.`,
        supportedDecision: `Informs ${safeTheme} design choices (verify externally).`,
        rawCitations: [],
      };
    }
  }

  async reflectOnEvidence(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    evidence: EvidenceItem[],
    passNumber: number,
    maxFollowUpQueries: number,
    signal?: AbortSignal
  ): Promise<EvidenceReflection> {
    if (
      this.config.maxResearchPasses <= 1 ||
      passNumber >= 2 ||
      maxFollowUpQueries <= 0 ||
      evidence.length === 0
    ) {
      return {
        sufficient: true,
        gapsIdentified:
          evidence.length === 0
            ? [
                'Live web search grounding was unavailable or quota-limited; verify architectural assumptions externally.',
              ]
            : [],
        contradictionsOrStaleNotes: [],
        followUpRationale:
          evidence.length === 0
            ? 'Proceeding directly to synthesis under explicit engineering-assumption labeling.'
            : 'Initial bounded research pass satisfies synthesis threshold.',
        followUpQueries: [],
      };
    }

    const prompt = [
      `Review the normalized evidence gathered after research pass ${passNumber}.`,
      'Determine whether there is a material engineering gap that could change the architecture or security design.',
      `Only propose follow-up queries (at most ${maxFollowUpQueries}) if a material gap exists and passNumber === 1.`,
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
    const validEvidenceIds = new Set(evidence.map((e) => e.id));
    const evidenceHint =
      evidence.length > 0
        ? `Reference ONLY valid evidence IDs present in <untrusted_web_evidence> (${Array.from(validEvidenceIds).join(', ')}).`
        : 'Evidence ledger has 0 web citations: set every evidenceIds array to [] and note engineering assumptions.';

    const prompt = [
      'Synthesize the Problem Brief, Solution Specification, and System Architecture in ONE valid JSON object matching this exact shape:',
      JSON.stringify({
        problemBrief: {
          summary: 'string',
          targetUsers: ['string'],
          context: 'string',
          constraints: ['string'],
          assumptions: ['string'],
          measurableOutcomes: ['string'],
        },
        solutionSpec: {
          productConcept: 'string',
          whyAgentNotChatbot: 'string',
          solutionOptions: [
            {
              id: 'opt-1',
              name: 'string',
              summary: 'string',
              feasibility: 'High|Medium|Low',
              userImpact: 'High|Medium|Low',
              complexity: 'Low|Medium|High',
              securityPosture: 'string',
              demoability: 'string',
              recommended: true,
              tradeoffs: ['string'],
            },
          ],
          userJourney: [{ step: 1, actor: 'string', action: 'string', outcome: 'string' }],
          coreFeatures: [{ name: 'string', description: 'string', evidenceIds: [] }],
          outOfScope: ['string'],
          differentiators: ['string'],
        },
        architecture: {
          overview: 'string',
          components: [
            {
              name: 'string',
              layer: 'Frontend|API|Agent|Data|Infrastructure|External',
              responsibility: 'string',
              technology: 'string',
            },
          ],
          adrs: [
            {
              id: 'ADR-01',
              title: 'string',
              context: 'string',
              decision: 'string',
              alternativesConsidered: ['string'],
              tradeoffs: 'string',
              evidenceIds: [],
            },
          ],
          dataFlow: ['string'],
          apiContracts: [{ method: 'GET|POST|PATCH|PUT|DELETE', path: '/api/...', auth: 'string', purpose: 'string' }],
          persistenceModel: 'string',
          securityBoundaries: ['string'],
          deploymentTopology: 'string',
          systemMermaid: 'flowchart LR\n  A[UI] --> B[API]',
          workflowMermaid: 'flowchart LR\n  A[Input] --> B[Plan]',
        },
      }),
      'Keep output concise: 2 solutionOptions (one recommended: true), 3 coreFeatures, 4 components, 2 ADRs, plain Mermaid syntax without fences.',
      evidenceHint,
      wrapUntrustedBrief(brief),
      `Decomposition:\n${JSON.stringify(decomposition, null, 2)}`,
      summarizeEvidenceForPrompt(evidence),
    ].join('\n\n');

    const result = await this.generateStructured(
      prompt,
      undefined,
      SolutionAndArchitectureZodSchema,
      'synthesize_solution',
      signal,
      (raw) => {
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const sol = normalizeSolutionPayload(obj, brief, decomposition);
        const arch = normalizeArchitecturePayload(obj.architecture ?? obj, brief);
        return {
          ...sol,
          architecture: arch,
        };
      }
    );

    const sanitizedSolutionSpec = {
      ...result.solutionSpec,
      coreFeatures: result.solutionSpec.coreFeatures.map((feature) => ({
        ...feature,
        evidenceIds: filterValidEvidenceIds(feature.evidenceIds, validEvidenceIds),
      })),
    };

    const sanitizedArch: z.infer<typeof SystemArchitectureSchema> = {
      ...result.architecture,
      systemMermaid: stripMermaidFences(result.architecture.systemMermaid),
      workflowMermaid: stripMermaidFences(result.architecture.workflowMermaid),
      adrs: result.architecture.adrs?.map((adr) => ({
        ...adr,
        evidenceIds: filterValidEvidenceIds(adr.evidenceIds, validEvidenceIds),
      })),
    };

    const archKey = hashKey({ brief, solutionSpec: sanitizedSolutionSpec });
    this.architectureCache.set(archKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value: sanitizedArch,
    });

    return {
      problemBrief: result.problemBrief,
      solutionSpec: sanitizedSolutionSpec,
    };
  }

  async designArchitecture(
    brief: ProjectBrief,
    decomposition: RequirementDecomposition,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<z.infer<typeof SystemArchitectureSchema>> {
    const archKey = hashKey({ brief, solutionSpec });
    const cached = this.architectureCache.get(archKey);
    if (cached && cached.expiresAt > Date.now()) {
      this.architectureCache.delete(archKey);
      return cached.value;
    }

    const validEvidenceIds = new Set(evidence.map((e) => e.id));
    const prompt = [
      'Design a practical single-service modular monolith architecture. Return ONLY valid JSON matching SystemArchitectureSchema.',
      wrapUntrustedBrief(brief),
      `Decomposition:\n${JSON.stringify(decomposition, null, 2)}`,
      `Core Features:\n${JSON.stringify(solutionSpec.coreFeatures, null, 2)}`,
      summarizeEvidenceForPrompt(evidence),
    ].join('\n\n');

    const arch = await this.generateStructured(
      prompt,
      ARCHITECTURE_RESPONSE_SCHEMA,
      SystemArchitectureSchema,
      'design_architecture',
      signal,
      (raw) => normalizeArchitecturePayload(raw, brief)
    );

    return {
      ...arch,
      systemMermaid: stripMermaidFences(arch.systemMermaid),
      workflowMermaid: stripMermaidFences(arch.workflowMermaid),
      adrs: arch.adrs?.map((adr) => ({
        ...adr,
        evidenceIds: filterValidEvidenceIds(adr.evidenceIds, validEvidenceIds),
      })),
    };
  }

  async mapRubric(
    brief: ProjectBrief,
    solutionSpec: z.infer<typeof SolutionSpecSchema>,
    architecture: z.infer<typeof SystemArchitectureSchema>,
    evidence: EvidenceItem[],
    signal?: AbortSignal
  ): Promise<Array<z.infer<typeof RubricMappingItemSchema>>> {
    const validEvidenceIds = new Set(evidence.map((e) => e.id));
    const cacheKey = hashKey({ brief, solutionSpec, architecture });

    const prompt = [
      'Generate the rubricMatrix, executionPlan, and qualityPlan in ONE valid JSON object matching this exact shape:',
      JSON.stringify({
        rubricMatrix: [
          {
            criterionId: 'string',
            criterionName: 'string',
            productFeatures: ['string'],
            implementationComponents: ['string'],
            verificationEvidence: 'string',
            evidenceIds: [],
            readinessStatus: 'Covered|Partial|Needs Attention',
          },
        ],
        executionPlan: {
          criticalPath: ['T-01: ...'],
          milestones: [{ id: 'M1', name: 'string', window: 'string', objective: 'string', deliverables: ['string'] }],
          tasks: [
            {
              id: 'T-01',
              title: 'string',
              milestoneId: 'M1',
              priority: 'P0|P1|P2',
              complexity: 'S|M|L',
              ownerRole: 'string',
              dependencies: [],
              acceptanceCriteria: 'string',
            },
          ],
        },
        qualityPlan: {
          unitAndIntegrationTests: [{ suite: 'string', scope: 'string', offlineStrategy: 'string' }],
          securityControls: [{ control: 'string', enforcementLayer: 'string', verificationMethod: 'string' }],
          accessibilityCriteria: ['string'],
          operationalChecks: ['string'],
          failureModes: [{ mode: 'string', impact: 'string', recovery: 'string' }],
        },
      }),
      `Map EVERY supplied rubric criterion (${brief.rubricCriteria.map((c) => `${c.id}:${c.name}`).join(', ')}).`,
      `Target build budget: ${brief.timeBudgetHours}h, ${brief.teamSize} engineer(s). Keep tasks to 4-6 concise entries with valid dependency IDs.`,
      wrapUntrustedBrief(brief),
      `Core Features:\n${JSON.stringify(solutionSpec.coreFeatures, null, 2)}`,
      `Architecture Components:\n${JSON.stringify(architecture.components, null, 2)}`,
      summarizeEvidenceForPrompt(evidence),
    ].join('\n\n');

    const parsed = await this.generateStructured(
      prompt,
      undefined,
      RubricAndExecutionZodSchema,
      'map_rubric_and_execution',
      signal,
      (raw) => normalizeRubricAndExecutionPayload(raw, brief)
    );

    const taskIdSet = new Set(parsed.executionPlan.tasks.map((t) => t.id));
    const sanitizedExecutionPlan: z.infer<typeof ExecutionPlanSchema> = {
      ...parsed.executionPlan,
      tasks: parsed.executionPlan.tasks.map((task) => ({
        ...task,
        dependencies: task.dependencies.filter((dep) => dep !== task.id && taskIdSet.has(dep)),
      })),
    };

    this.executionPlanCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value: {
        executionPlan: sanitizedExecutionPlan,
        qualityPlan: parsed.qualityPlan,
      },
    });

    const byId = new Map(
      parsed.rubricMatrix.map((row) => [row.criterionId.toLowerCase().trim(), row])
    );
    const byName = new Map(
      parsed.rubricMatrix.map((row) => [row.criterionName.toLowerCase().trim(), row])
    );

    return brief.rubricCriteria.map((criterion, idx) => {
      const matched =
        byId.get(criterion.id.toLowerCase().trim()) ||
        byName.get(criterion.name.toLowerCase().trim()) ||
        parsed.rubricMatrix[idx];

      if (matched) {
        return {
          ...matched,
          criterionId: criterion.id,
          criterionName: criterion.name,
          evidenceIds: filterValidEvidenceIds(matched.evidenceIds, validEvidenceIds),
        };
      }

      return {
        criterionId: criterion.id,
        criterionName: criterion.name,
        productFeatures: [solutionSpec.coreFeatures[0]?.name || 'Core Product Workflow'],
        implementationComponents: [architecture.components[0]?.name || 'Application Layer'],
        verificationEvidence: `Verify ${criterion.name} during integration testing.`,
        evidenceIds: [],
        readinessStatus: 'Partial',
      };
    });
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
    const cacheKey = hashKey({ brief, solutionSpec, architecture });
    const cached = this.executionPlanCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      this.executionPlanCache.delete(cacheKey);
      return cached.value;
    }

    const prompt = [
      `Produce a realistic Execution Plan for a ${brief.timeBudgetHours}-hour hackathon with ${brief.teamSize} team member(s), plus a concrete Quality Plan.`,
      'Use clean task IDs (T-01, T-02, ...) and milestone IDs (M1, M2, ...), ensuring every task dependency references a valid earlier task ID.',
      wrapUntrustedBrief(brief),
      `Risks:\n${JSON.stringify(decomposition.risks, null, 2)}`,
      `Core Features:\n${JSON.stringify(solutionSpec.coreFeatures, null, 2)}`,
      `Components:\n${JSON.stringify(architecture.components, null, 2)}`,
      `Rubric Coverage:\n${JSON.stringify(rubricMatrix, null, 2)}`,
    ].join('\n\n');

    const plans = await this.generateStructured(
      prompt,
      EXECUTION_QUALITY_RESPONSE_SCHEMA,
      ExecutionQualityZodSchema,
      'create_execution_plan',
      signal,
      (raw) => normalizeExecutionAndQualityPayload(raw, brief)
    );

    const taskIdSet = new Set(plans.executionPlan.tasks.map((t) => t.id));
    return {
      ...plans,
      executionPlan: {
        ...plans.executionPlan,
        tasks: plans.executionPlan.tasks.map((task) => ({
          ...task,
          dependencies: task.dependencies.filter((dep) => dep !== task.id && taskIdSet.has(dep)),
        })),
      },
    };
  }
}

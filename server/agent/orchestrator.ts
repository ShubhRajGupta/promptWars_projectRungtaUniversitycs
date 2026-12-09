import crypto from 'node:crypto';
import {
  AGENT_STAGES,
  ProjectBriefSchema,
  SCHEMA_VERSION,
  type AgentStageId,
  type BlueprintDossier,
  type EvidenceItem,
  type ProjectBrief,
  type StageSummary,
  type StreamEvent,
} from '../../shared/schemas.js';
import type { AppConfig } from '../core/config.js';
import { logStructured } from '../core/logging.js';
import type { AgentProvider, GroundedSearchResult, PlannedQuery } from '../providers/types.js';
import { deduplicateQueries, normalizeEvidence } from './evidence.js';
import { runDeterministicQualityGate } from './qualityGate.js';
import { compileSubmissionArtifacts } from '../services/artifactService.js';

export interface OrchestratorRunOptions {
  brief: ProjectBrief;
  workspaceId: string;
  requestId: string;
  config: AppConfig;
  provider: AgentProvider;
  signal?: AbortSignal;
  onEvent?: (event: StreamEvent) => void;
}

export interface OrchestratorRunResult {
  runId: string;
  durationMs: number;
  stageSummaries: StageSummary[];
  dossier: BlueprintDossier;
}

async function runWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  worker: (item: TInput) => Promise<TOutput>
): Promise<TOutput[]> {
  const results: TOutput[] = new Array(items.length);
  let nextIndex = 0;

  async function next(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

function getStageMeta(stageId: AgentStageId) {
  const found = AGENT_STAGES.find((s) => s.id === stageId);
  if (!found) {
    return { id: stageId, label: stageId, description: '' };
  }
  return found;
}

/**
 * Executes the explicit, bounded 13-stage BuildPilot agent state graph.
 * Guarantees hard search budgets, query deduplication, max 1 follow-up loop,
 * deterministic quality gating, and observable SSE telemetry.
 */
export async function runBuildPilotWorkflow(
  options: OrchestratorRunOptions
): Promise<OrchestratorRunResult> {
  const { workspaceId, requestId, config, provider, signal, onEvent } = options;
  const runId = `run-${crypto.randomUUID().slice(0, 12)}`;
  const workflowStart = Date.now();
  const stageSummaries: StageSummary[] = [];

  const emit = (event: StreamEvent) => {
    onEvent?.(event);
  };

  const checkAbort = () => {
    if (signal?.aborted) {
      throw new Error('Run cancelled by user.');
    }
  };

  async function executeStage<T>(
    stageId: AgentStageId,
    fn: () => Promise<{ value: T; summary: string }>
  ): Promise<T> {
    checkAbort();
    const meta = getStageMeta(stageId);
    const start = Date.now();
    emit({
      type: 'stage_started',
      stage: stageId,
      label: meta.label,
      description: meta.description,
      timestamp: new Date().toISOString(),
    });

    const { value, summary } = await fn();
    const durationMs = Date.now() - start;
    stageSummaries.push({
      stage: stageId,
      label: meta.label,
      status: 'completed',
      durationMs,
      summary,
    });

    logStructured('info', `Completed stage ${stageId}`, {
      requestId,
      workspaceId,
      runId,
      stage: stageId,
      durationMs,
    });

    emit({
      type: 'stage_completed',
      stage: stageId,
      label: meta.label,
      durationMs,
      summary,
      timestamp: new Date().toISOString(),
    });
    return value;
  }

  emit({
    type: 'run_started',
    runId,
    workspaceId,
    modelUsed: provider.modelName,
    timestamp: new Date().toISOString(),
  });

  // 1. validate_brief
  const canonicalBrief = await executeStage('validate_brief', async () => {
    const parsed = ProjectBriefSchema.parse(options.brief);
    return {
      value: parsed,
      summary: `Validated "${parsed.title}" (${parsed.timeBudgetHours}h, ${parsed.teamSize} engineers, ${parsed.rubricCriteria.length} rubric criteria).`,
    };
  });

  // 2. decompose_requirements
  const decomposition = await executeStage('decompose_requirements', async () => {
    const res = await provider.decomposeRequirements(canonicalBrief, signal);
    return {
      value: res,
      summary: `Extracted ${res.dimensions.length} dimensions, ${res.hardConstraints.length} constraints, and ${res.risks.length} risks.`,
    };
  });

  // 3. plan_research
  const executedQuerySet = new Set<string>();
  let totalPlannedQueries = 0;
  let totalExecutedQueries = 0;
  let totalDroppedDuplicates = 0;

  const initialQueries = await executeStage('plan_research', async () => {
    const rawPlanned = await provider.planResearch(
      canonicalBrief,
      decomposition,
      config.maxInitialSearches,
      signal
    );
    totalPlannedQueries += rawPlanned.length;
    const { accepted, droppedCount } = deduplicateQueries(
      rawPlanned,
      executedQuerySet,
      config.maxInitialSearches
    );
    totalDroppedDuplicates += droppedCount;
    return {
      value: accepted,
      summary: `Scheduled ${accepted.length} distinct grounded queries (budget ${config.maxInitialSearches}, deduplicated ${droppedCount}).`,
    };
  });

  // Bounded research loop: pass 1 + at most 1 follow-up pass (hard ceiling: config.maxResearchPasses <= 2)
  const hardMaxPasses = Math.min(2, Math.max(1, config.maxResearchPasses));
  let currentPass = 1;
  let activeQueries: PlannedQuery[] = initialQueries;
  let evidenceLedger: EvidenceItem[] = [];
  let followUpPasses = 0;
  let finalReflection = {
    sufficient: true,
    gapsIdentified: [] as string[],
    contradictionsOrStaleNotes: [] as string[],
    followUpRationale: 'Initial evidence pass completed.',
  };

  while (currentPass <= hardMaxPasses) {
    // 4. parallel_research
    const searchResults = await executeStage('parallel_research', async () => {
      if (activeQueries.length === 0) {
        return {
          value: [] as GroundedSearchResult[],
          summary: `Pass ${currentPass}: no new queries required.`,
        };
      }
      const results = await runWithConcurrency(
        activeQueries,
        config.maxConcurrency,
        (plannedQuery) => provider.groundedSearch(plannedQuery, canonicalBrief, signal)
      );
      totalExecutedQueries += results.length;
      const totalCitations = results.reduce((acc, r) => acc + r.rawCitations.length, 0);
      return {
        value: results,
        summary: `Pass ${currentPass}: executed ${results.length} bounded parallel lookups (${totalCitations} raw citation hits).`,
      };
    });

    // 5. normalize_evidence
    evidenceLedger = await executeStage('normalize_evidence', async () => {
      const normalized = normalizeEvidence(searchResults, evidenceLedger);
      if (normalized.addedCount > 0) {
        emit({
          type: 'evidence_found',
          count: normalized.merged.length,
          pass: currentPass,
          highlights: normalized.merged.slice(-normalized.addedCount).map((e) => ({
            title: e.title,
            domain: e.domain,
            sourceType: e.sourceType,
          })),
          timestamp: new Date().toISOString(),
        });
      }
      return {
        value: normalized.merged,
        summary: `Normalized ${normalized.merged.length} unique canonical sources (+${normalized.addedCount} new, ${normalized.droppedMalformedCount} invalid/malformed filtered).`,
      };
    });

    // 6. reflect_on_evidence
    const reflection = await executeStage('reflect_on_evidence', async () => {
      const ref = await provider.reflectOnEvidence(
        canonicalBrief,
        decomposition,
        evidenceLedger,
        currentPass,
        config.maxFollowUpSearches,
        signal
      );
      return {
        value: ref,
        summary: ref.sufficient
          ? `Evidence sufficient after pass ${currentPass} (${ref.gapsIdentified.length} minor notes).`
          : `Identified ${ref.gapsIdentified.length} material gap(s) for potential bounded follow-up.`,
      };
    });

    finalReflection = {
      sufficient: reflection.sufficient,
      gapsIdentified: reflection.gapsIdentified,
      contradictionsOrStaleNotes: reflection.contradictionsOrStaleNotes,
      followUpRationale: reflection.followUpRationale,
    };

    // 7. route_research
    const shouldFollowUp = await executeStage('route_research', async () => {
      if (
        currentPass < hardMaxPasses &&
        !reflection.sufficient &&
        reflection.followUpQueries.length > 0 &&
        config.maxFollowUpSearches > 0
      ) {
        totalPlannedQueries += reflection.followUpQueries.length;
        const deduped = deduplicateQueries(
          reflection.followUpQueries,
          executedQuerySet,
          config.maxFollowUpSearches
        );
        totalDroppedDuplicates += deduped.droppedCount;
        if (deduped.accepted.length > 0) {
          activeQueries = deduped.accepted;
          followUpPasses += 1;
          return {
            value: true,
            summary: `Routing to bounded follow-up pass (${deduped.accepted.length} query/queries; hard ceiling ${hardMaxPasses} passes).`,
          };
        }
      }
      return {
        value: false,
        summary:
          currentPass >= hardMaxPasses && !reflection.sufficient
            ? `Hard pass ceiling (${hardMaxPasses}) reached; proceeding to synthesis with documented gaps.`
            : 'Evidence threshold satisfied; proceeding directly to synthesis.',
      };
    });

    if (!shouldFollowUp) {
      break;
    }
    currentPass += 1;
  }

  // 8. synthesize_solution
  const { problemBrief, solutionSpec } = await executeStage('synthesize_solution', async () => {
    const res = await provider.synthesizeSolution(
      canonicalBrief,
      decomposition,
      evidenceLedger,
      signal
    );
    return {
      value: res,
      summary: `Synthesized solution spec with ${res.solutionSpec.coreFeatures.length} MVP features and ${res.solutionSpec.outOfScope.length} scope boundaries.`,
    };
  });

  // 9. design_architecture
  const architecture = await executeStage('design_architecture', async () => {
    const arch = await provider.designArchitecture(
      canonicalBrief,
      decomposition,
      solutionSpec,
      evidenceLedger,
      signal
    );
    return {
      value: arch,
      summary: `Designed ${arch.components.length} components, ${arch.apiContracts.length} API contracts, and 2 Mermaid diagrams.`,
    };
  });

  // 10. map_rubric
  const rubricMatrix = await executeStage('map_rubric', async () => {
    const matrix = await provider.mapRubric(
      canonicalBrief,
      solutionSpec,
      architecture,
      evidenceLedger,
      signal
    );
    return {
      value: matrix,
      summary: `Mapped ${matrix.length} judging criteria to product features, modules, and tests.`,
    };
  });

  // 11. create_execution_plan
  const { executionPlan, qualityPlan } = await executeStage('create_execution_plan', async () => {
    const plans = await provider.createExecutionAndQualityPlan(
      canonicalBrief,
      decomposition,
      solutionSpec,
      architecture,
      rubricMatrix,
      signal
    );
    return {
      value: plans,
      summary: `Built ${plans.executionPlan.milestones.length} milestones, ${plans.executionPlan.tasks.length} tasks, and ${plans.qualityPlan.unitAndIntegrationTests.length} test suites.`,
    };
  });

  const dossierBase = {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    modelUsed: provider.modelName,
    isDemoFixture: false,
    searchStats: {
      plannedQueries: totalPlannedQueries,
      executedQueries: totalExecutedQueries,
      deduplicatedQueries: totalExecutedQueries,
      followUpPasses,
      sourcesCollected: evidenceLedger.length,
    },
    canonicalBrief,
    decomposition,
    problemBrief,
    solutionSpec,
    evidenceLedger,
    reflectionNotes: finalReflection,
    architecture,
    executionPlan,
    qualityPlan,
    rubricMatrix,
  };

  // 12. quality_gate (deterministic programmatic audit)
  const qualityGate = await executeStage('quality_gate', async () => {
    const gate = runDeterministicQualityGate(dossierBase);
    return {
      value: gate,
      summary: `Deterministic checks complete: ${gate.passedCount} Pass, ${gate.warningCount} Warn, ${gate.failedCount} Fail.`,
    };
  });

  // 13. generate_artifacts
  const artifacts = await executeStage('generate_artifacts', async () => {
    const compiled = compileSubmissionArtifacts({
      ...dossierBase,
      qualityGate,
    });
    return {
      value: compiled,
      summary: `Compiled ${compiled.length} Markdown submission artifacts ready for ZIP export.`,
    };
  });

  const dossier: BlueprintDossier = {
    ...dossierBase,
    qualityGate,
    artifacts,
  };

  const durationMs = Date.now() - workflowStart;

  emit({
    type: 'run_completed',
    runId,
    durationMs,
    stageSummaries,
    dossier,
    timestamp: new Date().toISOString(),
  });

  return {
    runId,
    durationMs,
    stageSummaries,
    dossier,
  };
}

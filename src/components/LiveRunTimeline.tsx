import React from 'react';
import { AlertCircle, CheckCircle2, Circle, Loader2, RotateCcw, Square } from 'lucide-react';
import { AGENT_STAGES, type SourceType, type StageSummary } from '../../shared/schemas';

export interface LiveEvidenceHighlight {
  title: string;
  domain: string;
  sourceType: SourceType;
}

interface LiveRunTimelineProps {
  workspaceTitle: string;
  modelUsed: string;
  isRunning: boolean;
  activeStageId: string | null;
  stageMap: Record<string, StageSummary>;
  evidenceHighlights: LiveEvidenceHighlight[];
  errorMessage: string | null;
  wasCancelled: boolean;
  onCancelRun: () => void;
  onRetryRun: () => void;
  onOpenDemo: () => void;
}

export const LiveRunTimeline: React.FC<LiveRunTimelineProps> = ({
  workspaceTitle,
  modelUsed,
  isRunning,
  activeStageId,
  stageMap,
  evidenceHighlights,
  errorMessage,
  wasCancelled,
  onCancelRun,
  onRetryRun,
  onOpenDemo,
}) => {
  const completedCount = AGENT_STAGES.filter((s) => stageMap[s.id]?.status === 'completed').length;
  const totalCount = AGENT_STAGES.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <header className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#475569]">
              Live Agent Execution · {modelUsed || 'Configured Gemini Model'}
            </p>
            <h1 className="text-xl font-bold text-[#0F172A]">{workspaceTitle}</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isRunning && (
              <button
                type="button"
                onClick={onCancelRun}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] rounded-md transition-colors whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                Cancel Run
              </button>
            )}
            {!isRunning && (errorMessage || wasCancelled) && (
              <button
                type="button"
                onClick={onRetryRun}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Retry Run
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span aria-live="polite">
              {isRunning
                ? `Executing stage ${Math.min(completedCount + 1, totalCount)} of ${totalCount}`
                : wasCancelled
                  ? 'Run cancelled by user.'
                  : errorMessage
                    ? 'Run halted due to an error.'
                    : 'All 13 stages completed.'}
            </span>
            <span className="font-mono tabular-nums font-medium text-[#0F172A]">
              {completedCount}/{totalCount} ({progressPct}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workflow completion progress"
            className="h-2 w-full bg-[#F1F5F9] rounded-sm overflow-hidden"
          >
            <div
              className="h-full bg-[#1D4ED8] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-md flex flex-wrap items-start justify-between gap-4"
          >
            <div className="flex items-start gap-2.5 text-sm text-[#991B1B]">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">Execution could not complete</p>
                <p className="text-xs text-[#7F1D1D] leading-relaxed">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenDemo}
              className="px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
            >
              Inspect Demo Workspace Instead
            </button>
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-6 items-start">
        {/* 13-Stage Operational Timeline */}
        <section
          aria-labelledby="stage-timeline-heading"
          className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
            <h2 id="stage-timeline-heading" className="text-sm font-semibold text-[#0F172A]">
              Bounded 13-Stage Workflow Timeline
            </h2>
            <span className="text-xs text-[#475569]">Operational status only · No hidden CoT</span>
          </div>

          <ol className="divide-y divide-[#E2E8F0]">
            {AGENT_STAGES.map((stage, index) => {
              const summary = stageMap[stage.id];
              const isActive = isRunning && activeStageId === stage.id;
              const isDone = summary?.status === 'completed';
              const isFailed = summary?.status === 'failed';

              return (
                <li
                  key={stage.id}
                  className={`px-5 py-3.5 flex items-start justify-between gap-4 ${
                    isActive ? 'bg-[#EFF6FF]/60' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 shrink-0" aria-hidden="true">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                      ) : isActive ? (
                        <Loader2 className="w-4 h-4 text-[#1D4ED8] animate-spin" />
                      ) : isFailed ? (
                        <AlertCircle className="w-4 h-4 text-[#B91C1C]" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#CBD5E1]" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono tabular-nums text-[#64748B]">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-medium text-[#0F172A]">{stage.label}</span>
                        <span className="text-xs font-mono text-[#64748B]">· {stage.id}</span>
                      </div>
                      <p className="text-xs text-[#475569] leading-relaxed">
                        {summary?.summary || stage.description}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="text-xs font-mono tabular-nums text-[#475569]">
                      {isDone
                        ? `${summary.durationMs} ms`
                        : isActive
                          ? 'Running'
                          : isFailed
                            ? 'Failed'
                            : 'Queued'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Live Evidence Stream Sidebar */}
        <aside
          aria-labelledby="live-evidence-heading"
          className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
            <h2 id="live-evidence-heading" className="text-sm font-semibold text-[#0F172A]">
              Verified Evidence Feed
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#475569]">
              {evidenceHighlights.length} sources
            </span>
          </div>

          <div className="p-5">
            {evidenceHighlights.length === 0 ? (
              <p className="text-xs text-[#475569] leading-relaxed">
                Canonicalized HTTPS sources from Google Search grounding will appear here as stage
                05 normalizes citations.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {evidenceHighlights.map((item, idx) => (
                  <li key={`${item.domain}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                    <p className="text-xs font-medium text-[#0F172A] leading-snug">{item.title}</p>
                    <p className="text-xs text-[#475569]">
                      {item.domain} · {item.sourceType}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

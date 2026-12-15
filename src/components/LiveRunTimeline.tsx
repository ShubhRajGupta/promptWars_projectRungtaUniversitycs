import React from 'react';
import { AlertCircle, CheckCircle2, Circle, Loader2, RotateCcw, Square } from 'lucide-react';
import { AGENT_STAGES, type SourceType, type StageSummary } from '../../shared/schemas';
import { AnimatedNumber } from './ui/MotionPrimitives';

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
  const progressRatio = Math.max(isRunning ? 0.04 : 0, Math.min(1, progressPct / 100));

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="space-y-4 pb-6 border-b border-[#E2E8F0]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-[#0F172A]">{workspaceTitle}</h1>
            <p className="text-xs text-[#64748B] font-mono">
              {modelUsed || 'Configured Gemini Model'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isRunning && (
              <button
                type="button"
                onClick={onCancelRun}
                className="bp-btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] rounded-md whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                Cancel Run
              </button>
            )}
            {!isRunning && (errorMessage || wasCancelled) && (
              <button
                type="button"
                onClick={onRetryRun}
                className="bp-btn-sheen inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry Run
              </button>
            )}
          </div>
        </div>

        {/* Liquid Shimmer Progress Bar (GPU scaleX transform) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span aria-live="polite">
              {isRunning
                ? `Running step ${Math.min(completedCount + 1, totalCount)} of ${totalCount}`
                : wasCancelled
                  ? 'Run cancelled.'
                  : errorMessage
                    ? 'Run stopped with an error.'
                    : 'All stages completed.'}
            </span>
            <span className="font-mono tabular-nums font-medium text-[#0F172A]">
              <AnimatedNumber value={completedCount} />/{totalCount} ({progressPct}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workflow completion progress"
            className="h-1.5 w-full bg-[#F1F5F9] rounded-sm overflow-hidden"
          >
            <div
              className={`h-full w-full bg-[#1D4ED8] ${isRunning ? 'bp-progress-fill' : 'origin-left transition-transform duration-300'}`}
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="animate-pop-in p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-md flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-2 text-xs text-[#991B1B]">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={onOpenDemo}
              className="bp-btn-tactile px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] rounded-md whitespace-nowrap"
            >
              Inspect Demo Workspace Instead
            </button>
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-8 items-start">
        <section aria-labelledby="stage-timeline-heading" className="space-y-3">
          <h2 id="stage-timeline-heading" className="text-sm font-semibold text-[#0F172A]">
            Workflow Progress
          </h2>

          <ol className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
            {AGENT_STAGES.map((stage, index) => {
              const summary = stageMap[stage.id];
              const isActive = isRunning && activeStageId === stage.id;
              const isDone = summary?.status === 'completed';
              const isFailed = summary?.status === 'failed';

              return (
                <li
                  key={stage.id}
                  className={`py-3 px-2 flex items-start justify-between gap-4 transition-colors duration-200 ${
                    isActive ? 'bg-[#EFF6FF]/60' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 shrink-0" aria-hidden="true">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[#15803D] animate-pop-in" />
                      ) : isActive ? (
                        <span className="bp-live-ripple inline-flex items-center justify-center rounded-full">
                          <Loader2 className="w-4 h-4 text-[#1D4ED8] animate-spin" />
                        </span>
                      ) : isFailed ? (
                        <AlertCircle className="w-4 h-4 text-[#B91C1C] animate-pop-in" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#CBD5E1]" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-medium text-[#0F172A]">{stage.label}</span>
                      </div>
                      {(isDone || isActive || isFailed) && summary?.summary && (
                        <p className="animate-view-enter text-xs text-[#475569] leading-relaxed">
                          {summary.summary}
                        </p>
                      )}
                    </div>
                  </div>

                  <span className="text-xs font-mono tabular-nums text-[#64748B] shrink-0">
                    {isDone
                      ? `${summary.durationMs} ms`
                      : isActive
                        ? 'Running'
                        : isFailed
                          ? 'Failed'
                          : 'Queued'}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <aside aria-labelledby="live-evidence-heading" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 id="live-evidence-heading" className="text-sm font-semibold text-[#0F172A]">
              Sources Found
            </h2>
            <AnimatedNumber value={evidenceHighlights.length} className="text-xs text-[#64748B]" />
          </div>

          <div className="border-t border-[#E2E8F0] pt-3">
            {evidenceHighlights.length === 0 ? (
              <p className="text-xs text-[#64748B] leading-relaxed">
                Verified documentation sources will appear here as research runs.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {evidenceHighlights.map((item, idx) => (
                  <li
                    key={`${item.domain}-${idx}`}
                    className="animate-fade-up py-2.5 first:pt-0 space-y-0.5"
                  >
                    <p className="text-xs font-medium text-[#0F172A] leading-snug">{item.title}</p>
                    <p className="text-xs text-[#64748B]">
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

import React, { useEffect, useRef, useState } from 'react';
import { Download, Pencil, RotateCcw } from 'lucide-react';
import type {
  BlueprintDossier,
  HumanApprovals,
  StageSummary,
} from '../../shared/schemas';
import { downloadSubmissionZip } from '../lib/apiClient';
import { AnimatedNumber } from './ui/MotionPrimitives';
import { OverviewTab } from './dossier/OverviewTab';
import { SolutionTab } from './dossier/SolutionTab';
import { EvidenceTab } from './dossier/EvidenceTab';
import { ArchitectureTab } from './dossier/ArchitectureTab';
import { ExecutionTab } from './dossier/ExecutionTab';
import { QualityRubricTab } from './dossier/QualityRubricTab';
import { SubmissionPackTab } from './dossier/SubmissionPackTab';

interface DossierViewProps {
  dossier: BlueprintDossier;
  stageSummaries?: StageSummary[];
  humanApprovals?: HumanApprovals;
  onUpdateApprovals?: (next: HumanApprovals) => void;
  onEditBrief?: () => void;
  onRerun?: () => void;
  onStartOwnWorkspace?: () => void;
}

const DOSSIER_TABS = [
  { id: 'overview', label: 'Overview & Brief' },
  { id: 'solution', label: 'Solution Spec' },
  { id: 'evidence', label: 'Evidence Ledger' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'execution', label: 'Execution Plan' },
  { id: 'quality', label: 'Quality Gate & Rubric' },
  { id: 'pack', label: 'Submission Pack' },
] as const;

type DossierTabId = (typeof DOSSIER_TABS)[number]['id'];

export const DossierView: React.FC<DossierViewProps> = ({
  dossier,
  stageSummaries = [],
  humanApprovals,
  onUpdateApprovals,
  onEditBrief,
  onRerun,
  onStartOwnWorkspace,
}) => {
  const [activeTab, setActiveTab] = useState<DossierTabId>('overview');
  const [zipLoading, setZipLoading] = useState(false);
  const [zipFeedback, setZipFeedback] = useState<string | null>(null);

  // Sliding shared-layout ink underline measurements
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({ left: 0, width: 0 });

  useEffect(() => {
    const updateIndicator = () => {
      const btn = tabRefs.current[activeTab];
      if (btn && btn.offsetWidth > 0) {
        setIndicator({ left: btn.offsetLeft, width: btn.offsetWidth });
      }
    };
    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [activeTab]);

  const [localApprovals, setLocalApprovals] = useState<HumanApprovals>(
    humanApprovals ?? {
      approvedAdrIds: [],
      taskStatuses: {},
      criterionStatuses: {},
      reviewerNote: '',
    }
  );
  const approvals = humanApprovals ?? localApprovals;

  const commitApprovals = (updater: (prev: HumanApprovals) => HumanApprovals) => {
    const next: HumanApprovals = {
      ...updater(approvals),
      updatedAt: new Date().toISOString(),
    };
    setLocalApprovals(next);
    onUpdateApprovals?.(next);
  };

  const handleTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = DOSSIER_TABS[(index + 1) % DOSSIER_TABS.length];
      setActiveTab(next.id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = DOSSIER_TABS[(index - 1 + DOSSIER_TABS.length) % DOSSIER_TABS.length];
      setActiveTab(prev.id);
    }
  };

  const handleDownloadZip = async () => {
    setZipLoading(true);
    setZipFeedback(null);
    try {
      const downloaded = await downloadSubmissionZip(dossier.canonicalBrief.title, dossier.artifacts);
      setZipFeedback(`Downloaded ${downloaded}`);
    } catch (error) {
      setZipFeedback(error instanceof Error ? error.message : 'Unable to export ZIP archive.');
    } finally {
      setZipLoading(false);
    }
  };

  const hasMeasuredIndicator = indicator.width > 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Compact Demo Mode Notice */}
      {dossier.isDemoFixture && (
        <div
          role="region"
          aria-label="Demo Workspace Disclosure"
          className="px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <p className="text-[#475569]">
            <strong className="font-semibold text-[#0F172A]">Demo Workspace Fixture:</strong>{' '}
            Curated static sample data — does not impersonate a live Gemini search run.
          </p>
          {onStartOwnWorkspace && (
            <button
              type="button"
              onClick={onStartOwnWorkspace}
              className="bp-underline-slide font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
            >
              Run your own brief
            </button>
          )}
        </div>
      )}

      {/* Flat Workspace Header with Kinetic Counter Metrics */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {dossier.canonicalBrief.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
              <span>{dossier.canonicalBrief.track}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{dossier.canonicalBrief.timeBudgetHours}h</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{dossier.canonicalBrief.teamSize} eng</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0F172A]">
                <AnimatedNumber value={dossier.evidenceLedger.length} /> sources
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0F172A]">
                <AnimatedNumber value={dossier.qualityGate.passedCount} />/
                <span className="font-mono tabular-nums">{dossier.qualityGate.checks.length}</span> checks passed
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0F172A]">
                <AnimatedNumber value={dossier.artifacts.length} /> files
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!dossier.isDemoFixture && onEditBrief && (
              <button
                type="button"
                onClick={onEditBrief}
                className="bp-btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] rounded-md whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                Edit
              </button>
            )}
            {!dossier.isDemoFixture && onRerun && (
              <button
                type="button"
                onClick={onRerun}
                className="bp-btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] rounded-md whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Re-Run
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              disabled={zipLoading}
              className="bp-btn-sheen inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {zipLoading ? 'Packaging...' : 'Download ZIP'}
            </button>
          </div>
        </div>

        {zipFeedback && (
          <p role="status" className="animate-pop-in text-xs font-medium text-[#15803D]">
            {zipFeedback}
          </p>
        )}
      </header>

      {/* Keyboard-Accessible Dossier Tabs with Gliding Ink Underline */}
      <div className="border-b border-[#E2E8F0] overflow-x-auto">
        <div
          role="tablist"
          aria-label="Blueprint dossier sections"
          className="relative flex items-center gap-1 min-w-max"
        >
          {DOSSIER_TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`px-3.5 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  selected
                    ? hasMeasuredIndicator
                      ? 'border-transparent text-[#1D4ED8]'
                      : 'border-[#1D4ED8] text-[#1D4ED8]'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          {hasMeasuredIndicator && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-[#1D4ED8] origin-left transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{
                width: '1px',
                transform: `translate3d(${indicator.left}px, 0, 0) scaleX(${indicator.width})`,
              }}
            />
          )}
        </div>
      </div>

      {/* Animated Tab Panel Swap */}
      <div key={activeTab} className="animate-view-enter">
        {activeTab === 'overview' && (
          <OverviewTab dossier={dossier} stageSummaries={stageSummaries} />
        )}
        {activeTab === 'solution' && (
          <SolutionTab
            dossier={dossier}
            approvals={approvals}
            onCommitApprovals={commitApprovals}
          />
        )}
        {activeTab === 'evidence' && <EvidenceTab dossier={dossier} />}
        {activeTab === 'architecture' && (
          <ArchitectureTab
            dossier={dossier}
            approvals={approvals}
            onCommitApprovals={commitApprovals}
          />
        )}
        {activeTab === 'execution' && (
          <ExecutionTab
            dossier={dossier}
            approvals={approvals}
            onCommitApprovals={commitApprovals}
          />
        )}
        {activeTab === 'quality' && <QualityRubricTab dossier={dossier} />}
        {activeTab === 'pack' && (
          <SubmissionPackTab
            artifacts={dossier.artifacts}
            zipLoading={zipLoading}
            onDownloadZip={() => void handleDownloadZip()}
          />
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Download, Pencil, RotateCcw } from 'lucide-react';
import type {
  BlueprintDossier,
  HumanApprovals,
  StageSummary,
} from '../../shared/schemas';
import { downloadSubmissionZip } from '../lib/apiClient';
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

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Demo Mode Disclosure Banner */}
      {dossier.isDemoFixture && (
        <div
          role="region"
          aria-label="Demo Workspace Disclosure"
          className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#1E3A8A]">
              Demo Workspace Fixture (Read-Only Sample Data)
            </p>
            <p className="text-xs text-[#1E40AF]">
              This dossier uses curated static fixture data so judges can inspect all 8 BuildPilot
              outputs without signing in. It does not impersonate a live Gemini search run.
            </p>
          </div>
          {onStartOwnWorkspace && (
            <button
              type="button"
              onClick={onStartOwnWorkspace}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Run Your Own Problem Brief
            </button>
          )}
        </div>
      )}

      {/* Workspace Summary Header */}
      <header className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
              <span>{dossier.canonicalBrief.track}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{dossier.canonicalBrief.timeBudgetHours}h budget</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{dossier.canonicalBrief.teamSize} engineers</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{dossier.modelUsed}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {dossier.canonicalBrief.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!dossier.isDemoFixture && onEditBrief && (
              <button
                type="button"
                onClick={onEditBrief}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                Edit Brief
              </button>
            )}
            {!dossier.isDemoFixture && onRerun && (
              <button
                type="button"
                onClick={onRerun}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Re-Run Agent
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              disabled={zipLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {zipLoading ? 'Packaging ZIP...' : 'Download Submission ZIP'}
            </button>
          </div>
        </div>

        {zipFeedback && (
          <p role="status" className="text-xs font-medium text-[#15803D]">
            {zipFeedback}
          </p>
        )}

        {/* Compact Key Metric Strip */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E2E8F0]">
          <div>
            <dt className="text-xs text-[#475569]">Verified Sources</dt>
            <dd className="text-lg font-mono tabular-nums font-semibold text-[#0F172A]">
              {dossier.evidenceLedger.length}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#475569]">Grounded Searches</dt>
            <dd className="text-lg font-mono tabular-nums font-semibold text-[#0F172A]">
              {dossier.searchStats.executedQueries}
              <span className="text-xs font-sans font-normal text-[#475569]">
                {' '}({dossier.searchStats.followUpPasses} follow-up)
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#475569]">Readiness Checks</dt>
            <dd className="text-lg font-mono tabular-nums font-semibold text-[#0F172A]">
              {dossier.qualityGate.passedCount}/{dossier.qualityGate.checks.length}
              <span className="text-xs font-sans font-normal text-[#475569]"> passed</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#475569]">Submission Pack</dt>
            <dd className="text-lg font-mono tabular-nums font-semibold text-[#0F172A]">
              {dossier.artifacts.length} files
            </dd>
          </div>
        </dl>
      </header>

      {/* Keyboard-Accessible Dossier Tabs */}
      <div className="border-b border-[#E2E8F0] overflow-x-auto">
        <div role="tablist" aria-label="Blueprint dossier sections" className="flex items-center gap-1 min-w-max">
          {DOSSIER_TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  selected
                    ? 'border-[#1D4ED8] text-[#1D4ED8]'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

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
  );
};

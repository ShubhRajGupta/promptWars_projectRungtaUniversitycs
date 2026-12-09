import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  SOURCE_TYPES,
  TRACEABILITY_STATUSES,
  type BlueprintDossier,
  type HumanApprovals,
  type SourceType,
  type StageSummary,
  type TraceabilityStatus,
} from '../../shared/schemas';
import { inspectSubmissionHygiene, type SubmissionHygieneReport } from '../../shared/hygieneChecker';
import { downloadSubmissionZip } from '../lib/apiClient';
import { MermaidDiagram } from './MermaidDiagram';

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

const STATUS_LABELS: Record<TraceabilityStatus, string> = {
  not_started: 'Not Started',
  planned: 'Planned',
  in_progress: 'In Progress',
  implemented: 'Implemented',
  verified: 'Verified',
  evidence_attached: 'Evidence Attached',
};

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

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
  const [evidenceSearch, setEvidenceSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'All' | SourceType>('All');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState<'All' | 'P0' | 'P1' | 'P2'>('All');
  const [selectedArtifactName, setSelectedArtifactName] = useState<string>(
    dossier.artifacts[0]?.filename || 'README.md'
  );
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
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

  // Offline deterministic Submission Hygiene Checker state
  const [hygieneReadme, setHygieneReadme] = useState(
    dossier.artifacts.find((a) => a.filename === 'README.md')?.content || ''
  );
  const [hygieneEnvOk, setHygieneEnvOk] = useState(true);
  const [hygieneTestsOk, setHygieneTestsOk] = useState(true);
  const [hygieneBranchOk, setHygieneBranchOk] = useState(true);
  const [hygieneSizeOk, setHygieneSizeOk] = useState(true);
  const [hygieneReport, setHygieneReport] = useState<SubmissionHygieneReport | null>(null);

  const handleRunHygieneCheck = () => {
    setHygieneReport(
      inspectSubmissionHygiene({
        readmeText: hygieneReadme,
        hasEnvExample: hygieneEnvOk,
        hasOfflineTests: hygieneTestsOk,
        singleBranchConfirmed: hygieneBranchOk,
        underTenMbConfirmed: hygieneSizeOk,
      })
    );
  };

  const handleExportBacklogCsv = () => {
    const header = ['Task ID', 'Milestone', 'Title', 'Priority', 'Complexity', 'Owner', 'Dependencies', 'Status', 'Acceptance Criteria'];
    const rows = dossier.executionPlan.tasks.map((t) => [
      t.id,
      t.milestoneId,
      t.title,
      t.priority,
      t.complexity,
      t.ownerRole,
      t.dependencies.join('; '),
      STATUS_LABELS[approvals.taskStatuses?.[t.id] || 'planned'],
      t.acceptanceCriteria,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dossier.canonicalBrief.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'buildpilot'}-backlog.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filteredEvidence = useMemo(() => {
    const needle = evidenceSearch.trim().toLowerCase();
    return dossier.evidenceLedger.filter((item) => {
      if (sourceFilter !== 'All' && item.sourceType !== sourceFilter) return false;
      if (!needle) return true;
      return (
        item.title.toLowerCase().includes(needle) ||
        item.domain.toLowerCase().includes(needle) ||
        item.finding.toLowerCase().includes(needle) ||
        item.supportedDecision.toLowerCase().includes(needle)
      );
    });
  }, [dossier.evidenceLedger, evidenceSearch, sourceFilter]);

  const filteredTasks = useMemo(() => {
    if (taskPriorityFilter === 'All') return dossier.executionPlan.tasks;
    return dossier.executionPlan.tasks.filter((t) => t.priority === taskPriorityFilter);
  }, [dossier.executionPlan.tasks, taskPriorityFilter]);

  const activeArtifact =
    dossier.artifacts.find((a) => a.filename === selectedArtifactName) || dossier.artifacts[0];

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

  const handleCopyArtifact = async (filename: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFile(filename);
      setTimeout(() => setCopiedFile(null), 1800);
    } catch {
      // clipboard unavailable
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
              onClick={handleDownloadZip}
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

        {/* Compact Key Metric Strip (No nested cards, clean hairline dividers) */}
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

      {/* TAB 1: Overview & Brief */}
      {activeTab === 'overview' && (
        <div
          id="panel-overview"
          role="tabpanel"
          aria-labelledby="tab-overview"
          className="space-y-6"
        >
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-[#0F172A]">Problem Brief</h2>
              <p className="text-sm text-[#0F172A] leading-relaxed">{dossier.problemBrief.summary}</p>
              <p className="text-xs text-[#475569] leading-relaxed">{dossier.problemBrief.context}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E2E8F0]">
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">Target Users</h3>
                <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                  {dossier.problemBrief.targetUsers.map((user, i) => (
                    <li key={i}>{user}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">Measurable Outcomes</h3>
                <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                  {dossier.problemBrief.measurableOutcomes.map((outcome, i) => (
                    <li key={i}>{outcome}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">Hard Constraints</h3>
                <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                  {dossier.problemBrief.constraints.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">Explicit Assumptions</h3>
                <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                  {dossier.problemBrief.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Requirement Decomposition & Risk Register
              </h2>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Core Problem Dimensions</h3>
                  <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                    {dossier.decomposition.dimensions.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Open Unknowns</h3>
                  <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                    {dossier.decomposition.unknowns.length > 0 ? (
                      dossier.decomposition.unknowns.map((u, i) => <li key={i}>{u}</li>)
                    ) : (
                      <li>No critical unknowns remaining after evidence reflection.</li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="overflow-x-auto border-t border-[#E2E8F0] pt-4">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#475569]">
                      <th className="py-2 pr-4">Risk</th>
                      <th className="py-2 px-4">Severity</th>
                      <th className="py-2 pl-4">Mitigation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {dossier.decomposition.risks.map((risk, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-4 font-medium text-[#0F172A]">{risk.risk}</td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              risk.severity === 'High'
                                ? 'text-[#B91C1C]'
                                : risk.severity === 'Medium'
                                  ? 'text-[#B45309]'
                                  : 'text-[#15803D]'
                            }`}
                          >
                            {risk.severity}
                          </span>
                        </td>
                        <td className="py-3 pl-4 text-[#475569]">{risk.mitigation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {stageSummaries.length > 0 && (
            <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <h2 className="text-sm font-semibold text-[#0F172A]">Completed Agent Stage Audit</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[#475569]">
                      <th className="py-2.5 px-5">Stage</th>
                      <th className="py-2.5 px-4">Operational Output</th>
                      <th className="py-2.5 px-5 text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {stageSummaries.map((stage, i) => (
                      <tr key={`${stage.stage}-${i}`}>
                        <td className="py-2.5 px-5 font-medium text-[#0F172A] whitespace-nowrap">
                          {stage.label}
                        </td>
                        <td className="py-2.5 px-4 text-[#475569]">{stage.summary}</td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                          {stage.durationMs} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: Solution Spec */}
      {activeTab === 'solution' && (
        <div
          id="panel-solution"
          role="tabpanel"
          aria-labelledby="tab-solution"
          className="space-y-6"
        >
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-[#0F172A]">Product Concept</h2>
              <p className="text-sm text-[#0F172A] leading-relaxed">
                {dossier.solutionSpec.productConcept}
              </p>
            </div>
            <div className="pt-4 border-t border-[#E2E8F0] space-y-2">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Why This Is an Agent (Not a Generic Chatbot)
              </h3>
              <p className="text-sm text-[#334155] leading-relaxed">
                {dossier.solutionSpec.whyAgentNotChatbot}
              </p>
            </div>
          </section>

          {dossier.solutionSpec.solutionOptions && dossier.solutionSpec.solutionOptions.length > 0 && (
            <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Solution Alternatives & Trade-Off Comparison
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Generated options remain draft proposals until your team explicitly selects an approach.
                  </p>
                </div>
                <span className="text-xs font-mono text-[#1D4ED8]">
                  {approvals.selectedOptionId
                    ? `User-Approved: ${approvals.selectedOptionId}`
                    : 'Model Draft — Awaiting Human Selection'}
                </span>
              </div>
              <div className="divide-y divide-[#E2E8F0]">
                {dossier.solutionSpec.solutionOptions.map((opt) => {
                  const isApproved = approvals.selectedOptionId === opt.id;
                  return (
                    <div key={opt.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <h3 className="text-sm font-semibold text-[#0F172A]">
                            {opt.name}
                            {opt.recommended && (
                              <span className="ml-2 text-xs font-normal text-[#475569]">
                                · AI Draft Recommendation
                              </span>
                            )}
                          </h3>
                          <p className="text-xs text-[#334155] leading-relaxed">{opt.summary}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            commitApprovals((prev) => ({
                              ...prev,
                              selectedOptionId: isApproved ? undefined : opt.id,
                            }))
                          }
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                            isApproved
                              ? 'bg-[#15803D] text-white border-[#15803D]'
                              : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:border-[#1D4ED8]'
                          }`}
                        >
                          {isApproved ? 'User-Approved Approach' : 'Approve Approach'}
                        </button>
                      </div>
                      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-[#F1F5F9]">
                        <div>
                          <dt className="text-[#64748B]">Feasibility / Impact / Complexity</dt>
                          <dd className="font-mono text-[#0F172A]">
                            {opt.feasibility} / {opt.userImpact} / {opt.complexity}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#64748B]">Security Posture</dt>
                          <dd className="text-[#334155]">{opt.securityPosture}</dd>
                        </div>
                        <div>
                          <dt className="text-[#64748B]">Demoability</dt>
                          <dd className="text-[#334155]">{opt.demoability}</dd>
                        </div>
                      </dl>
                      {opt.tradeoffs.length > 0 && (
                        <p className="text-xs text-[#475569]">
                          Trade-offs: {opt.tradeoffs.join(' · ')}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-sm font-semibold text-[#0F172A]">End-to-End User Journey</h2>
            </div>
            <ol className="divide-y divide-[#E2E8F0]">
              {dossier.solutionSpec.userJourney.map((step) => (
                <li key={step.step} className="p-5 grid grid-cols-1 md:grid-cols-[120px_1fr_1fr] gap-4">
                  <div className="text-xs font-mono tabular-nums font-semibold text-[#1D4ED8]">
                    Step {String(step.step).padStart(2, '0')} · {step.actor}
                  </div>
                  <div className="text-sm text-[#0F172A]">{step.action}</div>
                  <div className="text-sm text-[#475569]">{step.outcome}</div>
                </li>
              ))}
            </ol>
          </section>

          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-sm font-semibold text-[#0F172A]">Core MVP Features</h2>
            </div>
            <ul className="divide-y divide-[#E2E8F0]">
              {dossier.solutionSpec.coreFeatures.map((feature, i) => (
                <li key={i} className="p-5 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#0F172A]">{feature.name}</h3>
                    <span className="text-xs font-mono text-[#475569]">
                      {feature.evidenceIds.length > 0
                        ? `Evidence: ${feature.evidenceIds.join(', ')}`
                        : 'Engineering assumption'}
                    </span>
                  </div>
                  <p className="text-sm text-[#475569] leading-relaxed">{feature.description}</p>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-2.5">
              <h2 className="text-sm font-semibold text-[#0F172A]">Explicitly Out of Scope</h2>
              <ul className="space-y-1.5 text-sm text-[#475569] list-disc pl-5">
                {dossier.solutionSpec.outOfScope.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
            <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-2.5">
              <h2 className="text-sm font-semibold text-[#0F172A]">Key Differentiators</h2>
              <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                {dossier.solutionSpec.differentiators.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: Evidence Ledger */}
      {activeTab === 'evidence' && (
        <div
          id="panel-evidence"
          role="tabpanel"
          aria-labelledby="tab-evidence"
          className="space-y-6"
        >
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="relative flex-1 min-w-[240px]">
                <Search
                  className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <label htmlFor="evidence-search-input" className="sr-only">
                  Filter evidence sources
                </label>
                <input
                  id="evidence-search-input"
                  type="search"
                  value={evidenceSearch}
                  onChange={(e) => setEvidenceSearch(e.target.value)}
                  placeholder="Search sources, domains, findings, or supported decisions..."
                  className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                />
              </div>

              <div
                role="group"
                aria-label="Filter by source category"
                className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md overflow-x-auto"
              >
                {(['All', ...SOURCE_TYPES] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSourceFilter(type)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      sourceFilter === type
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] text-xs text-[#475569] flex flex-wrap items-center justify-between gap-2">
              <span>
                Reflection Summary: {dossier.reflectionNotes.followUpRationale}
              </span>
              <span className="font-mono tabular-nums">
                Showing {filteredEvidence.length} of {dossier.evidenceLedger.length} sources
              </span>
            </div>
          </section>

          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            {filteredEvidence.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-medium text-[#0F172A]">No matching evidence records</p>
                <p className="text-xs text-[#475569]">
                  Adjust your search query or category filter to view all verified sources.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#475569]">
                      <th className="py-3 px-4">ID & Source</th>
                      <th className="py-3 px-4">Finding</th>
                      <th className="py-3 px-4">Supported Decision</th>
                      <th className="py-3 px-4 text-right">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {filteredEvidence.map((item) => (
                      <tr key={item.id} className="align-top hover:bg-[#F8FAFC]/60">
                        <td className="py-4 px-4 min-w-[220px] space-y-1">
                          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
                            {item.id} · {item.sourceType}
                          </div>
                          <div className="font-medium text-[#0F172A] leading-snug">{item.title}</div>
                          <div className="text-xs text-[#475569]">
                            {item.domain} · {item.retrievedAt.slice(0, 10)}
                          </div>
                          {item.flagNote && (
                            <div className="text-xs text-[#B45309] pt-1">{item.flagNote}</div>
                          )}
                        </td>
                        <td className="py-4 px-4 text-[#334155] leading-relaxed max-w-md">
                          {item.finding}
                        </td>
                        <td className="py-4 px-4 text-[#475569] leading-relaxed max-w-xs">
                          {item.supportedDecision}
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          {isSafeExternalUrl(item.url) ? (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2"
                            >
                              Open Source
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="text-xs text-[#B91C1C]">Invalid URL blocked</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: System Architecture */}
      {activeTab === 'architecture' && (
        <div
          id="panel-architecture"
          role="tabpanel"
          aria-labelledby="tab-architecture"
          className="space-y-6"
        >
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Architecture Overview</h2>
            <p className="text-sm text-[#334155] leading-relaxed">{dossier.architecture.overview}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-[#E2E8F0] text-sm">
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-[#0F172A]">Persistence Model</h3>
                <p className="text-[#475569] leading-relaxed">
                  {dossier.architecture.persistenceModel}
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-[#0F172A]">Deployment Topology</h3>
                <p className="text-[#475569] leading-relaxed">
                  {dossier.architecture.deploymentTopology}
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <MermaidDiagram
              title="System Topology Diagram"
              definition={dossier.architecture.systemMermaid}
            />
            <MermaidDiagram
              title="Agent Workflow Diagram"
              definition={dossier.architecture.workflowMermaid}
            />
          </div>

          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-sm font-semibold text-[#0F172A]">Component Responsibilities</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#475569]">
                    <th className="py-2.5 px-5">Component</th>
                    <th className="py-2.5 px-4">Layer</th>
                    <th className="py-2.5 px-4">Technology</th>
                    <th className="py-2.5 px-5">Responsibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {dossier.architecture.components.map((comp, i) => (
                    <tr key={i}>
                      <td className="py-3 px-5 font-medium text-[#0F172A] whitespace-nowrap">
                        {comp.name}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[#475569] whitespace-nowrap">
                        {comp.layer}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#334155]">{comp.technology}</td>
                      <td className="py-3 px-5 text-[#475569]">{comp.responsibility}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-sm font-semibold text-[#0F172A]">API Contracts</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#475569]">
                    <th className="py-2.5 px-5">Method</th>
                    <th className="py-2.5 px-4">Endpoint</th>
                    <th className="py-2.5 px-4">Authentication</th>
                    <th className="py-2.5 px-5">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {dossier.architecture.apiContracts.map((api, i) => (
                    <tr key={i}>
                      <td className="py-3 px-5 font-mono text-xs font-semibold text-[#1D4ED8] whitespace-nowrap">
                        {api.method}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#0F172A] whitespace-nowrap">
                        {api.path}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475569]">{api.auth}</td>
                      <td className="py-3 px-5 text-[#334155]">{api.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-2.5">
              <h2 className="text-sm font-semibold text-[#0F172A]">Data Flow</h2>
              <ol className="space-y-1.5 text-sm text-[#334155] list-decimal pl-5">
                {dossier.architecture.dataFlow.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </section>
            <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-2.5">
              <h2 className="text-sm font-semibold text-[#0F172A]">Security Boundaries</h2>
              <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                {dossier.architecture.securityBoundaries.map((boundary, i) => (
                  <li key={i}>{boundary}</li>
                ))}
              </ul>
            </section>
          </div>

          {dossier.architecture.adrs && dossier.architecture.adrs.length > 0 && (
            <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Architecture Decision Records (ADRs)
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Review tradeoffs and mark approved decisions separately from raw model drafts.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#475569]">
                  {(approvals.approvedAdrIds || []).length} / {dossier.architecture.adrs.length} approved
                </span>
              </div>
              <div className="divide-y divide-[#E2E8F0]">
                {dossier.architecture.adrs.map((adr) => {
                  const approved = (approvals.approvedAdrIds || []).includes(adr.id);
                  return (
                    <div key={adr.id} className="p-5 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-mono font-semibold text-[#1D4ED8]">
                            {adr.id} · {approved ? 'User-Approved Decision' : 'AI Draft Proposal'}
                          </div>
                          <h3 className="text-sm font-semibold text-[#0F172A]">{adr.title}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            commitApprovals((prev) => {
                              const current = new Set(prev.approvedAdrIds || []);
                              if (current.has(adr.id)) {
                                current.delete(adr.id);
                              } else {
                                current.add(adr.id);
                              }
                              return { ...prev, approvedAdrIds: Array.from(current) };
                            })
                          }
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                            approved
                              ? 'bg-[#15803D] text-white border-[#15803D]'
                              : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:border-[#1D4ED8]'
                          }`}
                        >
                          {approved ? 'Approved' : 'Approve ADR'}
                        </button>
                      </div>
                      <p className="text-xs text-[#334155]">
                        <strong className="font-semibold text-[#0F172A]">Decision:</strong> {adr.decision}
                      </p>
                      <p className="text-xs text-[#475569]">
                        <strong className="font-semibold text-[#0F172A]">Context:</strong> {adr.context}
                      </p>
                      <p className="text-xs text-[#475569]">
                        <strong className="font-semibold text-[#0F172A]">Trade-offs:</strong> {adr.tradeoffs}
                      </p>
                      <p className="text-xs text-[#64748B] font-mono">
                        Alternatives: {adr.alternativesConsidered.join(', ')}
                        {adr.evidenceIds.length > 0 ? ` · Evidence: ${adr.evidenceIds.join(', ')}` : ''}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 5: Execution Plan */}
      {activeTab === 'execution' && (
        <div
          id="panel-execution"
          role="tabpanel"
          aria-labelledby="tab-execution"
          className="space-y-6"
        >
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Critical Path Sequence</h2>
            <ol className="space-y-2 text-sm text-[#0F172A]">
              {dossier.executionPlan.criticalPath.map((step, idx) => (
                <li key={idx} className="flex items-baseline gap-3">
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#1D4ED8]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-sm font-semibold text-[#0F172A]">Milestones</h2>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {dossier.executionPlan.milestones.map((m) => (
                <div key={m.id} className="p-5 grid grid-cols-1 md:grid-cols-[180px_1fr] gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-mono font-semibold text-[#1D4ED8]">{m.id}</div>
                    <div className="text-sm font-semibold text-[#0F172A]">{m.name}</div>
                    <div className="text-xs text-[#475569]">{m.window}</div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm text-[#334155]">{m.objective}</p>
                    <p className="text-xs text-[#475569]">
                      Deliverables: {m.deliverables.join(' · ')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#0F172A]">Prioritized Implementation Backlog</h2>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportBacklogCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export Backlog CSV
                </button>
                <div role="group" aria-label="Filter tasks by priority" className="flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-md">
                  {(['All', 'P0', 'P1', 'P2'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setTaskPriorityFilter(p)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        taskPriorityFilter === p
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#475569]">
                    <th className="py-2.5 px-4">ID</th>
                    <th className="py-2.5 px-4">Task & Acceptance Criteria</th>
                    <th className="py-2.5 px-4">Priority / Size</th>
                    <th className="py-2.5 px-4">Owner</th>
                    <th className="py-2.5 px-4">Progress Status</th>
                    <th className="py-2.5 px-4">Depends On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredTasks.map((task) => {
                    const currentStatus = approvals.taskStatuses?.[task.id] || 'planned';
                    return (
                      <tr key={task.id} className="align-top">
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#1D4ED8] whitespace-nowrap">
                          {task.id}
                          <div className="text-[#64748B] font-normal">{task.milestoneId}</div>
                        </td>
                        <td className="py-3.5 px-4 space-y-1">
                          <div className="font-medium text-[#0F172A]">{task.title}</div>
                          <div className="text-xs text-[#475569]">
                            Acceptance: {task.acceptanceCriteria}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono whitespace-nowrap">
                          <span
                            className={
                              task.priority === 'P0'
                                ? 'font-semibold text-[#B91C1C]'
                                : 'font-medium text-[#475569]'
                            }
                          >
                            {task.priority}
                          </span>
                          <span className="text-[#64748B]"> / {task.complexity}</span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#334155] whitespace-nowrap">
                          {task.ownerRole}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <label htmlFor={`task-status-${task.id}`} className="sr-only">
                            Status for {task.id}
                          </label>
                          <select
                            id={`task-status-${task.id}`}
                            value={currentStatus}
                            onChange={(e) =>
                              commitApprovals((prev) => ({
                                ...prev,
                                taskStatuses: {
                                  ...(prev.taskStatuses || {}),
                                  [task.id]: e.target.value as TraceabilityStatus,
                                },
                              }))
                            }
                            className="px-2 py-1 text-xs bg-white border border-[#CBD5E1] rounded text-[#0F172A]"
                          >
                            {TRACEABILITY_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#475569] whitespace-nowrap">
                          {task.dependencies.length > 0 ? task.dependencies.join(', ') : 'None'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 6: Quality Gate & Rubric */}
      {activeTab === 'quality' && (
        <div
          id="panel-quality"
          role="tabpanel"
          aria-labelledby="tab-quality"
          className="space-y-6"
        >
          {/* Deterministic Readiness Gate */}
          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  {dossier.qualityGate.label}
                </h2>
                <p className="text-xs text-[#475569]">
                  Deterministic programmatic verification of completeness, citation integrity, security, and accessibility.
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#0F172A]">
                <span className="text-[#15803D] font-semibold">{dossier.qualityGate.passedCount} Pass</span>
                {' · '}
                <span className="text-[#B45309] font-semibold">{dossier.qualityGate.warningCount} Warn</span>
                {' · '}
                <span className="text-[#B91C1C] font-semibold">{dossier.qualityGate.failedCount} Fail</span>
              </div>
            </div>

            {dossier.qualityGate.unresolvedIssues.length > 0 && (
              <div className="px-6 py-4 bg-[#FFFBEB] border-b border-[#FDE68A] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Unresolved Readiness Notes
                </div>
                <ul className="space-y-1 text-xs text-[#78350F] list-disc pl-5">
                  {dossier.qualityGate.unresolvedIssues.map((issue, idx) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#475569]">
                    <th className="py-2.5 px-5">Category</th>
                    <th className="py-2.5 px-4">Deterministic Check</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-5">Result Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {dossier.qualityGate.checks.map((check) => (
                    <tr key={check.id}>
                      <td className="py-3 px-5 text-xs font-mono text-[#475569] whitespace-nowrap">
                        {check.category}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F172A]">{check.label}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            check.status === 'Pass'
                              ? 'text-[#15803D]'
                              : check.status === 'Warn'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                          }`}
                        >
                          {check.status === 'Pass' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : check.status === 'Warn' ? (
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {check.status}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-xs text-[#475569]">{check.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Judging-Rubric Traceability Matrix */}
          <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Judging-Rubric Traceability Matrix
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#475569]">
                    <th className="py-2.5 px-5">Criterion</th>
                    <th className="py-2.5 px-4">Product Features</th>
                    <th className="py-2.5 px-4">Implementation Components</th>
                    <th className="py-2.5 px-4">Verification Evidence</th>
                    <th className="py-2.5 px-5 text-right">Readiness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {dossier.rubricMatrix.map((row) => (
                    <tr key={row.criterionId} className="align-top">
                      <td className="py-3.5 px-5 font-medium text-[#0F172A] whitespace-nowrap">
                        {row.criterionName}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#334155]">
                        {row.productFeatures.join(' · ')}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#475569]">
                        {row.implementationComponents.join(', ')}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#475569]">
                        {row.verificationEvidence}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            row.readinessStatus === 'Covered'
                              ? 'text-[#15803D]'
                              : row.readinessStatus === 'Partial'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                          }`}
                        >
                          {row.readinessStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Quality, Security, Accessibility & Failure Modes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
              <h2 className="text-sm font-semibold text-[#0F172A]">Offline Test Strategy</h2>
              <ul className="divide-y divide-[#E2E8F0]">
                {dossier.qualityPlan.unitAndIntegrationTests.map((t, i) => (
                  <li key={i} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="text-sm font-medium text-[#0F172A]">{t.suite}</div>
                    <p className="text-xs text-[#475569]">{t.scope}</p>
                    <p className="text-xs text-[#1D4ED8]">Offline: {t.offlineStrategy}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Security Controls & Failure Modes
              </h2>
              <ul className="divide-y divide-[#E2E8F0]">
                {dossier.qualityPlan.securityControls.map((s, i) => (
                  <li key={i} className="py-2.5 first:pt-0 space-y-0.5">
                    <div className="text-sm font-medium text-[#0F172A]">
                      {s.control}{' '}
                      <span className="text-xs font-normal text-[#475569]">· {s.enforcementLayer}</span>
                    </div>
                    <p className="text-xs text-[#475569]">{s.verificationMethod}</p>
                  </li>
                ))}
              </ul>
              <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                <h3 className="text-xs font-semibold text-[#0F172A]">WCAG 2.2 AA Criteria</h3>
                <ul className="space-y-1 text-xs text-[#475569] list-disc pl-5">
                  {dossier.qualityPlan.accessibilityCriteria.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          {/* Offline Deterministic Submission Hygiene Checker */}
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Submission Hygiene & Secret Leak Pre-Flight Check (Offline Static Inspection)
              </h2>
              <p className="text-xs text-[#475569]">
                Inspect your README or submission notes locally without executing code. Outputs an internal readiness ratio — never an official judging score or rank prediction.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="hygiene-readme-input" className="block text-xs font-medium text-[#0F172A]">
                README / Submission Markdown to Inspect
              </label>
              <textarea
                id="hygiene-readme-input"
                rows={4}
                value={hygieneReadme}
                onChange={(e) => setHygieneReadme(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md"
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-[#334155]">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={hygieneEnvOk} onChange={(e) => setHygieneEnvOk(e.target.checked)} />
                .env.example verified
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={hygieneTestsOk} onChange={(e) => setHygieneTestsOk(e.target.checked)} />
                Offline tests pass
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={hygieneBranchOk} onChange={(e) => setHygieneBranchOk(e.target.checked)} />
                Single public branch
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={hygieneSizeOk} onChange={(e) => setHygieneSizeOk(e.target.checked)} />
                Repo under 10 MB
              </label>
              <button
                type="button"
                onClick={handleRunHygieneCheck}
                className="ml-auto px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
              >
                Run Hygiene Check
              </button>
            </div>

            {hygieneReport && (
              <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-[#0F172A]">{hygieneReport.label}</p>
                  <p className="text-xs font-mono tabular-nums text-[#1D4ED8] font-semibold">
                    {hygieneReport.completedChecks}/{hygieneReport.totalChecks} checks passed ({hygieneReport.readinessPercent}%)
                  </p>
                </div>
                <p className="text-[11px] text-[#64748B]">Formula: {hygieneReport.formula}</p>
                <ul className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] text-xs">
                  {hygieneReport.checks.map((chk) => (
                    <li key={chk.id} className="py-2 flex items-start justify-between gap-4">
                      <div>
                        <span className="font-medium text-[#0F172A]">{chk.label}</span>
                        <p className="text-[#475569]">{chk.detail}</p>
                      </div>
                      <span
                        className={`font-semibold shrink-0 ${
                          chk.status === 'Pass'
                            ? 'text-[#15803D]'
                            : chk.status === 'Warn'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {chk.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 7: Submission Pack */}
      {activeTab === 'pack' && (
        <div
          id="panel-pack"
          role="tabpanel"
          aria-labelledby="tab-pack"
          className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start"
        >
          <aside className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-xs font-semibold text-[#0F172A]">
                Submission Artifacts ({dossier.artifacts.length})
              </h2>
            </div>
            <ul className="divide-y divide-[#E2E8F0]">
              {dossier.artifacts.map((artifact) => {
                const selected = activeArtifact?.filename === artifact.filename;
                return (
                  <li key={artifact.filename}>
                    <button
                      type="button"
                      onClick={() => setSelectedArtifactName(artifact.filename)}
                      className={`w-full text-left px-4 py-3 transition-colors space-y-0.5 ${
                        selected
                          ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="text-xs font-mono font-semibold">{artifact.filename}</div>
                      <div className="text-xs text-[#475569] truncate">{artifact.title}</div>
                      <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        {(artifact.byteLength / 1024).toFixed(1)} KB
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {activeArtifact && (
            <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-mono font-semibold text-[#0F172A]">
                    {activeArtifact.filename}
                  </h2>
                  <p className="text-xs text-[#475569]">{activeArtifact.summary}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyArtifact(activeArtifact.filename, activeArtifact.content)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                  >
                    {copiedFile === activeArtifact.filename ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copy Markdown
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={zipLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Download ZIP
                  </button>
                </div>
              </div>

              <div className="p-6 overflow-x-auto">
                <pre className="text-xs font-mono text-[#0F172A] whitespace-pre-wrap leading-relaxed">
                  {activeArtifact.content}
                </pre>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

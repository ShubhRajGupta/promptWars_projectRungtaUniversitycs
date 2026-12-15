import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { BlueprintDossier } from '../../../shared/schemas';
import {
  inspectSubmissionHygiene,
  type SubmissionHygieneReport,
} from '../../../shared/hygieneChecker';

interface QualityRubricTabProps {
  dossier: BlueprintDossier;
}

export const QualityRubricTab: React.FC<QualityRubricTabProps> = ({ dossier }) => {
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

  return (
    <div
      id="panel-quality"
      role="tabpanel"
      aria-labelledby="tab-quality"
      className="space-y-8"
    >
      {/* Deterministic Readiness Gate */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[#0F172A]">{dossier.qualityGate.label}</h2>
          <div className="text-xs font-mono tabular-nums text-[#0F172A]">
            <span className="text-[#15803D] font-semibold">{dossier.qualityGate.passedCount} Pass</span>
            {' · '}
            <span className="text-[#B45309] font-semibold">{dossier.qualityGate.warningCount} Warn</span>
            {' · '}
            <span className="text-[#B91C1C] font-semibold">{dossier.qualityGate.failedCount} Fail</span>
          </div>
        </div>

        {dossier.qualityGate.unresolvedIssues.length > 0 && (
          <div className="px-4 py-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-md space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Unresolved Readiness Notes
            </div>
            <ul className="space-y-0.5 text-xs text-[#78350F] list-disc pl-5">
              {dossier.qualityGate.unresolvedIssues.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Check</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {dossier.qualityGate.checks.map((check) => (
                <tr key={check.id}>
                  <td className="py-2.5 px-4 text-xs font-mono text-[#64748B] whitespace-nowrap">
                    {check.category}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-[#0F172A]">{check.label}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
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
                  <td className="py-2.5 px-4 text-xs text-[#475569]">{check.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Judging-Rubric Traceability Matrix */}
      <section className="space-y-3 pt-6 border-t border-[#E2E8F0]">
        <h2 className="text-base font-semibold text-[#0F172A]">Rubric Traceability Matrix</h2>
        <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="py-2.5 px-4">Criterion</th>
                <th className="py-2.5 px-4">Features</th>
                <th className="py-2.5 px-4">Components</th>
                <th className="py-2.5 px-4">Verification</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {dossier.rubricMatrix.map((row) => (
                <tr key={row.criterionId} className="align-top">
                  <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                    {row.criterionName}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155]">
                    {row.productFeatures.join(' · ')}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#64748B]">
                    {row.implementationComponents.join(', ')}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#475569]">
                    {row.verificationEvidence}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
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

      {/* Quality, Security, Accessibility */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6 border-t border-[#E2E8F0]">
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-[#64748B]">Offline Test Strategy</h2>
          <ul className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
            {dossier.qualityPlan.unitAndIntegrationTests.map((t, i) => (
              <li key={i} className="py-2.5 space-y-0.5">
                <div className="text-sm font-medium text-[#0F172A]">{t.suite}</div>
                <p className="text-xs text-[#475569]">{t.scope}</p>
                <p className="text-xs text-[#1D4ED8]">{t.offlineStrategy}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-[#64748B]">Security & Accessibility</h2>
          <ul className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
            {dossier.qualityPlan.securityControls.map((s, i) => (
              <li key={i} className="py-2.5 space-y-0.5">
                <div className="text-sm font-medium text-[#0F172A]">
                  {s.control}{' '}
                  <span className="text-xs font-normal text-[#64748B]">· {s.enforcementLayer}</span>
                </div>
                <p className="text-xs text-[#475569]">{s.verificationMethod}</p>
              </li>
            ))}
          </ul>
          <ul className="space-y-1 text-xs text-[#475569] list-disc pl-4 pt-1">
            {dossier.qualityPlan.accessibilityCriteria.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </section>
      </div>

      {/* Offline Submission Hygiene Check */}
      <section className="pt-6 border-t border-[#E2E8F0] space-y-3">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-[#0F172A]">Offline Submission Hygiene Check</h2>
          <p className="text-xs text-[#64748B]">
            Static check for README sections and secret leaks (internal readiness check, not an official score).
          </p>
        </div>

        <label htmlFor="hygiene-readme-input" className="sr-only">
          README or Submission Markdown to Inspect
        </label>
        <textarea
          id="hygiene-readme-input"
          rows={3}
          value={hygieneReadme}
          onChange={(e) => setHygieneReadme(e.target.value)}
          className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md"
        />

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#334155]">
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={hygieneEnvOk} onChange={(e) => setHygieneEnvOk(e.target.checked)} />
            .env.example verified
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={hygieneTestsOk} onChange={(e) => setHygieneTestsOk(e.target.checked)} />
            Offline tests pass
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={hygieneBranchOk} onChange={(e) => setHygieneBranchOk(e.target.checked)} />
            Single branch
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={hygieneSizeOk} onChange={(e) => setHygieneSizeOk(e.target.checked)} />
            Under 10 MB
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
          <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-[#0F172A]">{hygieneReport.label}</p>
              <p className="text-xs font-mono tabular-nums text-[#1D4ED8] font-semibold">
                {hygieneReport.completedChecks}/{hygieneReport.totalChecks} passed ({hygieneReport.readinessPercent}%)
              </p>
            </div>
            <ul className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] text-xs">
              {hygieneReport.checks.map((chk) => (
                <li key={chk.id} className="py-2 flex items-start justify-between gap-4">
                  <div>
                    <span className="font-medium text-[#0F172A]">{chk.label}</span>
                    <span className="text-[#64748B]"> — {chk.detail}</span>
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
  );
};

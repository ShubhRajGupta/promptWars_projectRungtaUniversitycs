import React from 'react';
import type { BlueprintDossier, StageSummary } from '../../../shared/schemas';

interface OverviewTabProps {
  dossier: BlueprintDossier;
  stageSummaries: StageSummary[];
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ dossier, stageSummaries }) => {
  return (
    <div
      id="panel-overview"
      role="tabpanel"
      aria-labelledby="tab-overview"
      className="space-y-8"
    >
      {/* Problem Brief */}
      <section className="space-y-5">
        <div className="space-y-2 max-w-3xl">
          <h2 className="text-base font-semibold text-[#0F172A]">Problem Brief</h2>
          <p className="text-sm text-[#0F172A] leading-relaxed">{dossier.problemBrief.summary}</p>
          <p className="text-xs text-[#475569] leading-relaxed">{dossier.problemBrief.context}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5 pt-5 border-t border-[#E2E8F0]">
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#64748B]">Target Users</h3>
            <ul className="space-y-1 text-sm text-[#334155] list-disc pl-4">
              {dossier.problemBrief.targetUsers.map((user, i) => (
                <li key={i}>{user}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#64748B]">Measurable Outcomes</h3>
            <ul className="space-y-1 text-sm text-[#334155] list-disc pl-4">
              {dossier.problemBrief.measurableOutcomes.map((outcome, i) => (
                <li key={i}>{outcome}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#64748B]">Hard Constraints</h3>
            <ul className="space-y-1 text-sm text-[#334155] list-disc pl-4">
              {dossier.problemBrief.constraints.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#64748B]">Explicit Assumptions</h3>
            <ul className="space-y-1 text-sm text-[#334155] list-disc pl-4">
              {dossier.problemBrief.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Risk Register & Scope */}
      <section className="space-y-4 pt-6 border-t border-[#E2E8F0]">
        <h2 className="text-base font-semibold text-[#0F172A]">Risks & Open Unknowns</h2>

        <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="py-2.5 px-4">Risk</th>
                <th className="py-2.5 px-4">Severity</th>
                <th className="py-2.5 px-4">Mitigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {dossier.decomposition.risks.map((risk, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-4 font-medium text-[#0F172A]">{risk.risk}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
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
                  <td className="py-2.5 px-4 text-[#475569]">{risk.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#64748B]">Core Problem Dimensions</h3>
            <ul className="space-y-1 text-sm text-[#334155] list-disc pl-4">
              {dossier.decomposition.dimensions.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#64748B]">Open Unknowns</h3>
            <ul className="space-y-1 text-sm text-[#334155] list-disc pl-4">
              {dossier.decomposition.unknowns.length > 0 ? (
                dossier.decomposition.unknowns.map((u, i) => <li key={i}>{u}</li>)
              ) : (
                <li>No critical unknowns remaining.</li>
              )}
            </ul>
          </div>
        </div>
      </section>

      {/* Collapsible Stage Audit */}
      {stageSummaries.length > 0 && (
        <details className="pt-4 border-t border-[#E2E8F0]">
          <summary className="cursor-pointer text-xs font-medium text-[#64748B] hover:text-[#0F172A] select-none">
            Run stage audit ({stageSummaries.length} stages completed)
          </summary>
          <div className="mt-3 overflow-x-auto border border-[#E2E8F0] rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-2 px-4">Stage</th>
                  <th className="py-2 px-4">Output</th>
                  <th className="py-2 px-4 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {stageSummaries.map((stage, i) => (
                  <tr key={`${stage.stage}-${i}`}>
                    <td className="py-2 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                      {stage.label}
                    </td>
                    <td className="py-2 px-4 text-[#475569]">{stage.summary}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                      {stage.durationMs} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
};

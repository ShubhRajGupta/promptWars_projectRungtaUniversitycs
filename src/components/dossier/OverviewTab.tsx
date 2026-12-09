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
  );
};

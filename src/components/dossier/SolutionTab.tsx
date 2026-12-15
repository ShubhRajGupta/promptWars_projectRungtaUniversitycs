import React from 'react';
import type { BlueprintDossier, HumanApprovals } from '../../../shared/schemas';

interface SolutionTabProps {
  dossier: BlueprintDossier;
  approvals: HumanApprovals;
  onCommitApprovals: (updater: (prev: HumanApprovals) => HumanApprovals) => void;
}

export const SolutionTab: React.FC<SolutionTabProps> = ({
  dossier,
  approvals,
  onCommitApprovals,
}) => {
  return (
    <div
      id="panel-solution"
      role="tabpanel"
      aria-labelledby="tab-solution"
      className="space-y-8"
    >
      <section className="space-y-4 max-w-3xl">
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#0F172A]">Product Concept</h2>
          <p className="text-sm text-[#0F172A] leading-relaxed">
            {dossier.solutionSpec.productConcept}
          </p>
        </div>
        <div className="space-y-1">
          <h3 className="text-xs font-semibold text-[#64748B]">Why an Agent</h3>
          <p className="text-sm text-[#475569] leading-relaxed">
            {dossier.solutionSpec.whyAgentNotChatbot}
          </p>
        </div>
      </section>

      {dossier.solutionSpec.solutionOptions && dossier.solutionSpec.solutionOptions.length > 0 && (
        <section className="space-y-3 pt-6 border-t border-[#E2E8F0]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0F172A]">Solution Alternatives</h2>
            <span className="text-xs font-mono text-[#64748B]">
              {approvals.selectedOptionId
                ? `Approved: ${approvals.selectedOptionId}`
                : 'Awaiting selection'}
            </span>
          </div>
          <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
            {dossier.solutionSpec.solutionOptions.map((opt) => {
              const isApproved = approvals.selectedOptionId === opt.id;
              return (
                <div key={opt.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5 max-w-2xl">
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        {opt.name}
                        {opt.recommended && (
                          <span className="ml-2 text-xs font-normal text-[#64748B]">
                            · Recommended draft
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-[#475569] leading-relaxed">{opt.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onCommitApprovals((prev) => ({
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
                      {isApproved ? 'Approved Approach' : 'Approve Approach'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                    <span className="font-mono text-[#0F172A]">
                      Feasibility: {opt.feasibility} · Impact: {opt.userImpact} · Complexity: {opt.complexity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{opt.securityPosture}</span>
                    {opt.tradeoffs.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Trade-offs: {opt.tradeoffs.join(', ')}</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-3 pt-6 border-t border-[#E2E8F0]">
        <h2 className="text-base font-semibold text-[#0F172A]">User Journey</h2>
        <ol className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
          {dossier.solutionSpec.userJourney.map((step) => (
            <li key={step.step} className="py-3 grid grid-cols-1 md:grid-cols-[140px_1fr_1fr] gap-3 text-sm">
              <div className="text-xs font-mono tabular-nums font-semibold text-[#1D4ED8]">
                {String(step.step).padStart(2, '0')} · {step.actor}
              </div>
              <div className="text-[#0F172A]">{step.action}</div>
              <div className="text-[#475569]">{step.outcome}</div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3 pt-6 border-t border-[#E2E8F0]">
        <h2 className="text-base font-semibold text-[#0F172A]">Core MVP Features</h2>
        <ul className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
          {dossier.solutionSpec.coreFeatures.map((feature, i) => (
            <li key={i} className="py-3 space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-medium text-[#0F172A]">{feature.name}</h3>
                <span className="text-xs font-mono text-[#64748B]">
                  {feature.evidenceIds.length > 0
                    ? feature.evidenceIds.join(', ')
                    : 'Assumption'}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">{feature.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-[#E2E8F0]">
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-[#64748B]">Out of Scope</h2>
          <ul className="space-y-1 text-sm text-[#475569] list-disc pl-4">
            {dossier.solutionSpec.outOfScope.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-[#64748B]">Key Differentiators</h2>
          <ul className="space-y-1 text-sm text-[#334155] list-disc pl-4">
            {dossier.solutionSpec.differentiators.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};

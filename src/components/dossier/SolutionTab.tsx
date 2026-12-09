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
  );
};

import React from 'react';
import type { BlueprintDossier, HumanApprovals } from '../../../shared/schemas';
import { MermaidDiagram } from '../MermaidDiagram';

interface ArchitectureTabProps {
  dossier: BlueprintDossier;
  approvals: HumanApprovals;
  onCommitApprovals: (updater: (prev: HumanApprovals) => HumanApprovals) => void;
}

export const ArchitectureTab: React.FC<ArchitectureTabProps> = ({
  dossier,
  approvals,
  onCommitApprovals,
}) => {
  return (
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
                        onCommitApprovals((prev) => {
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
  );
};

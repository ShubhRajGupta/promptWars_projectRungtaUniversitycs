import React, { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import {
  SOURCE_TYPES,
  type BlueprintDossier,
  type SourceType,
} from '../../../shared/schemas';

interface EvidenceTabProps {
  dossier: BlueprintDossier;
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const EvidenceTab: React.FC<EvidenceTabProps> = ({ dossier }) => {
  const [evidenceSearch, setEvidenceSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'All' | SourceType>('All');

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

  return (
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
  );
};

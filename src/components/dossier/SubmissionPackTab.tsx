import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { ArtifactFile } from '../../../shared/schemas';

interface SubmissionPackTabProps {
  artifacts: ArtifactFile[];
  zipLoading: boolean;
  onDownloadZip: () => void;
}

export const SubmissionPackTab: React.FC<SubmissionPackTabProps> = ({
  artifacts,
  zipLoading,
  onDownloadZip,
}) => {
  const [selectedArtifactName, setSelectedArtifactName] = useState<string>(
    artifacts[0]?.filename || 'README.md'
  );
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

  const activeArtifact =
    artifacts.find((a) => a.filename === selectedArtifactName) || artifacts[0];

  const handleCopyArtifact = async (filename: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFile(filename);
      setTimeout(() => setCopiedFile(null), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div
      id="panel-pack"
      role="tabpanel"
      aria-labelledby="tab-pack"
      className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start"
    >
      <aside className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <h2 className="text-xs font-semibold text-[#0F172A]">
            Submission Artifacts ({artifacts.length})
          </h2>
        </div>
        <ul className="divide-y divide-[#E2E8F0]">
          {artifacts.map((artifact) => {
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
                onClick={() => void handleCopyArtifact(activeArtifact.filename, activeArtifact.content)}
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
                onClick={onDownloadZip}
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
  );
};

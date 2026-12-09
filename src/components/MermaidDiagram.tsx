import React, { useEffect, useId, useState } from 'react';
import { Check, Code2, Copy } from 'lucide-react';

interface MermaidDiagramProps {
  title: string;
  definition: string;
}

export const MermaidDiagram: React.FC<MermaidDiagramProps> = ({ title, definition }) => {
  const rawId = useId();
  const safeId = `mermaid-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [renderError, setRenderError] = useState<string>('');
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setRenderError('');
    setSvgMarkup('');

    async function renderDiagram() {
      try {
        const mermaidModule = await import('mermaid');
        const mermaid = mermaidModule.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'neutral',
          fontFamily: 'DM Sans, sans-serif',
          flowchart: { curve: 'linear', htmlLabels: false },
        });

        const cleaned = definition
          .replace(/^```mermaid\s*/i, '')
          .replace(/\s*```$/, '')
          .trim();

        const { svg } = await mermaid.render(safeId, cleaned);
        if (active) {
          setSvgMarkup(svg);
        }
      } catch {
        if (active) {
          setRenderError('Diagram preview unavailable for this syntax; inspect Mermaid source below.');
        }
      }
    }

    if (definition.trim()) {
      void renderDiagram();
    }

    return () => {
      active = false;
    };
  }, [definition, safeId]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(definition);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable in restricted contexts
    }
  };

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
        <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSource((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#E2E8F0] rounded-md transition-colors whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            {showSource ? 'View Diagram' : 'View Source'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#E2E8F0] rounded-md transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy Mermaid
              </>
            )}
          </button>
        </div>
      </div>

      <div className="p-5 overflow-x-auto">
        {!showSource && svgMarkup ? (
          <div
            role="img"
            aria-label={title}
            className="min-w-[460px] flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
            // Mermaid initialized with securityLevel: 'strict' and htmlLabels: false produces sanitized static SVG
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div className="space-y-2">
            {renderError && !showSource && (
              <p className="text-xs text-[#B45309]">{renderError}</p>
            )}
            <pre className="p-4 text-xs font-mono text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md overflow-x-auto leading-relaxed">
              <code>{definition}</code>
            </pre>
          </div>
        )}
      </div>
    </section>
  );
};

import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { ProjectBrief } from '../../shared/schemas';
import { SAMPLE_BRIEF_PRESETS } from '../../shared/demoFixture';
import { MagneticButton, SpotlightSurface } from './ui/MotionPrimitives';

const DELIVERABLES = [
  'Problem Brief',
  'Solution Spec',
  'Evidence Ledger',
  'System Architecture',
  'Execution Plan',
  'Quality Gate',
  'Rubric Matrix',
  '7-File Submission Pack',
] as const;

interface HomeViewProps {
  onStartNewIntake: (presetBrief?: ProjectBrief) => void;
  onOpenDemo: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onStartNewIntake, onOpenDemo }) => {
  return (
    <div className="max-w-4xl mx-auto py-4 space-y-12 relative">
      {/* Focused Hero with Staggered Choreographed Entrance */}
      <section className="relative z-10 space-y-5">
        <h1 className="animate-fade-up text-3xl md:text-4xl font-bold tracking-tight text-[#0F172A] max-w-2xl leading-[1.15]">
          Turn a problem statement into an{' '}
          <span className="bp-kinetic-text">evidence-backed execution plan.</span>
        </h1>
        <p className="animate-fade-up stagger-1 text-base text-[#475569] max-w-xl leading-relaxed">
          Enter your brief, rubric, and team constraints. BuildPilot grounds architecture and
          tasks in live documentation and exports a ready-to-submit engineering dossier.
        </p>

        <div className="animate-fade-up stagger-2 flex flex-wrap items-center gap-3 pt-1">
          <MagneticButton
            type="button"
            onClick={() => onStartNewIntake()}
            className="group bp-btn-sheen inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
          >
            Create Project Blueprint
            <ArrowRight
              className="w-4 h-4 transition-transform duration-200 ease-out group-hover:translate-x-1"
              aria-hidden="true"
            />
          </MagneticButton>
          <button
            type="button"
            onClick={onOpenDemo}
            className="bp-btn-tactile px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md whitespace-nowrap"
          >
            Open Demo Workspace
          </button>
        </div>

        {/* Quiet unboxed deliverables summary */}
        <div className="animate-fade-up stagger-3 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
          <span className="font-medium text-[#475569]">Outputs:</span>
          {DELIVERABLES.map((item, idx) => (
            <React.Fragment key={item}>
              <span>{item}</span>
              {idx < DELIVERABLES.length - 1 && <span aria-hidden="true">·</span>}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Sample Briefs with Cursor-Tracking Radial Spotlight */}
      <section aria-labelledby="examples-heading" className="relative z-10 space-y-3 animate-fade-up stagger-4">
        <h2 id="examples-heading" className="text-sm font-semibold text-[#0F172A]">
          Start from a sample brief
        </h2>

        <SpotlightSurface className="bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
          {SAMPLE_BRIEF_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="group relative z-10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC]/60 transition-colors duration-150"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                    {preset.brief.title}
                  </h3>
                  <span className="text-xs text-[#64748B] font-mono tabular-nums">
                    {preset.category} · {preset.brief.timeBudgetHours}h · {preset.brief.teamSize} eng
                  </span>
                </div>
                <p className="text-xs text-[#475569] line-clamp-1">
                  {preset.brief.problemStatement}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartNewIntake(preset.brief)}
                className="bp-underline-slide self-start sm:self-center inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
              >
                Use Brief
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          ))}
        </SpotlightSurface>
      </section>
    </div>
  );
};

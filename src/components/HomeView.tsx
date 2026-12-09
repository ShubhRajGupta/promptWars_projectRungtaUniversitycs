import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { ProjectBrief } from '../../shared/schemas';
import { SAMPLE_BRIEF_PRESETS } from '../../shared/demoFixture';

const DELIVERABLES: ReadonlyArray<readonly [string, string]> = [
  ['01. Problem Brief', 'Target users, constraints, explicit assumptions, and measurable outcomes.'],
  ['02. Solution Spec', 'Product concept, user journey, MVP features, and realistic out-of-scope limits.'],
  ['03. Evidence Ledger', 'Canonical HTTPS URLs, domain classification, findings, and supported decisions.'],
  ['04. System Architecture', 'Mermaid topology & workflow diagrams, API contracts, and security boundaries.'],
  ['05. Execution Plan', 'Milestones, dependency-ordered tasks, complexity bands, and critical path.'],
  ['06. Quality Plan', 'Offline test suites, security controls, WCAG AA criteria, and failure recovery.'],
  ['07. Rubric Matrix', 'Every supplied judging criterion mapped to modules, tests, and evidence.'],
  ['08. Submission Pack', 'Downloadable ZIP of README, SOLUTION, ARCHITECTURE, EXECUTION, TEST, SECURITY, and DEMO.'],
];

interface HomeViewProps {
  onStartNewIntake: (presetBrief?: ProjectBrief) => void;
  onOpenDemo: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onStartNewIntake, onOpenDemo }) => {
  return (
    <div className="max-w-5xl mx-auto space-y-12">
      {/* Hero */}
      <section className="space-y-5 pt-2">
        <p className="text-xs font-medium text-[#1D4ED8]">
          BuildPilot · Build an AI Agent That Gets Things Done
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#0F172A] max-w-3xl leading-tight">
          From hackathon problem statement to evidence-backed engineering execution plan.
        </h1>
        <p className="text-base text-[#475569] max-w-2xl leading-relaxed">
          Give BuildPilot your problem statement, judging rubric, time limit, and team
          constraints. Its bounded 13-stage agent researches authoritative documentation via
          Google Search grounding and delivers a verified architecture, execution backlog,
          deterministic readiness gate, and downloadable 7-file submission pack.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => onStartNewIntake()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
          >
            Create Project Blueprint
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenDemo}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
          >
            Open Demo Workspace
          </button>
        </div>
      </section>

      {/* 8 Structured Outputs Summary Grid */}
      <section aria-labelledby="outputs-heading" className="space-y-4">
        <h2 id="outputs-heading" className="text-lg font-semibold text-[#0F172A]">
          Eight Verified Deliverables Produced Every Run
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#E2E8F0] bg-white rounded-lg overflow-hidden">
          {DELIVERABLES.map(([title, desc]) => (
            <div key={title} className="p-5 border-r border-b border-[#E2E8F0] space-y-1.5">
              <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
              <p className="text-xs text-[#475569] leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quick-Start Sample Briefs */}
      <section aria-labelledby="examples-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="examples-heading" className="text-lg font-semibold text-[#0F172A]">
            Start From a Sample Hackathon Brief
          </h2>
          <span className="text-xs text-[#475569]">
            Pre-fills structured intake with all 6 Hack2Skill judging criteria
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SAMPLE_BRIEF_PRESETS.map((preset) => (
            <article
              key={preset.id}
              className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-xs text-[#475569]">
                  {preset.category} · {preset.brief.timeBudgetHours}h · {preset.brief.teamSize} engineers
                </p>
                <h3 className="text-sm font-semibold text-[#0F172A] leading-snug">
                  {preset.brief.title}
                </h3>
                <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                  {preset.brief.problemStatement}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartNewIntake(preset.brief)}
                className="self-start text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-4 whitespace-nowrap"
              >
                Use This Brief
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

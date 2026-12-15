import React, { useState } from 'react';
import { ChevronDown, Play } from 'lucide-react';
import {
  ALLOWED_TRACKS,
  DEFAULT_HACK2SKILL_RUBRIC,
  ProjectBriefSchema,
  type Hack2SkillTrack,
  type ProjectBrief,
} from '../../shared/schemas';
import { SAMPLE_BRIEF_PRESETS } from '../../shared/demoFixture';
import { RubricCriteriaSection } from './intake/RubricCriteriaSection';

interface IntakeFormProps {
  initialBrief?: ProjectBrief;
  editingWorkspaceTitle?: string;
  isSubmitting: boolean;
  onSubmit: (brief: ProjectBrief) => void;
  onCancel?: () => void;
}

const EMPTY_BRIEF: ProjectBrief = {
  title: '',
  problemStatement: '',
  track: 'Build an AI Agent That Gets Things Done',
  domain: '',
  targetUsers: '',
  timeBudgetHours: 48,
  teamSize: 3,
  teamSkills: '',
  requiredTech: '',
  prohibitedTech: '',
  deploymentConstraints: '',
  rubricScaleLabel: 'Qualitative Readiness (Unweighted)',
  rubricSourceNote:
    'Default team quality parameters — official event weights are not assumed unless entered by the user.',
  rubricCriteria: [...DEFAULT_HACK2SKILL_RUBRIC],
};

function hasOptionalConstraintValues(brief?: ProjectBrief): boolean {
  if (!brief) return false;
  return Boolean(
    brief.domain ||
      brief.targetUsers ||
      brief.teamSkills ||
      brief.requiredTech ||
      brief.prohibitedTech ||
      brief.deploymentConstraints
  );
}

export const IntakeForm: React.FC<IntakeFormProps> = ({
  initialBrief,
  editingWorkspaceTitle,
  isSubmitting,
  onSubmit,
  onCancel,
}) => {
  const [form, setForm] = useState<ProjectBrief>(initialBrief ?? EMPTY_BRIEF);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showOptional, setShowOptional] = useState<boolean>(() =>
    hasOptionalConstraintValues(initialBrief)
  );

  const updateField = <K extends keyof ProjectBrief>(key: K, value: ProjectBrief[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const applyPreset = (brief: ProjectBrief) => {
    setForm({
      ...brief,
      rubricCriteria: brief.rubricCriteria.map((c) => ({ ...c })),
    });
    setErrors({});
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = ProjectBriefSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    onSubmit(parsed.data);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-3xl mx-auto space-y-6">
      <header className="space-y-3 pb-5 border-b border-[#E2E8F0]">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {editingWorkspaceTitle ? `Edit Brief — ${editingWorkspaceTitle}` : 'New Project Blueprint'}
        </h1>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          <span className="text-[#64748B]">Presets:</span>
          {SAMPLE_BRIEF_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.brief)}
              className="bp-underline-slide font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </header>

      {/* Core Brief Fields */}
      <section aria-labelledby="intake-problem-heading" className="space-y-5">
        <h2 id="intake-problem-heading" className="sr-only">
          Problem Definition
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="brief-title" className="block text-sm font-medium text-[#0F172A]">
              Project Title <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id="brief-title"
              name="title"
              type="text"
              required
              maxLength={140}
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., CareBridge Discharge Follow-Up Planner"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'brief-title-error' : undefined}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
            {errors.title && (
              <p id="brief-title-error" role="alert" className="text-xs text-[#B91C1C]">
                {errors.title}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="brief-track" className="block text-sm font-medium text-[#0F172A]">
              Hackathon Track <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              id="brief-track"
              name="track"
              value={form.track}
              onChange={(e) => updateField('track', e.target.value as Hack2SkillTrack)}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            >
              {ALLOWED_TRACKS.map((track) => (
                <option key={track} value={track}>
                  {track}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="brief-problem" className="block text-sm font-medium text-[#0F172A]">
              Problem Statement <span className="text-[#B91C1C]">*</span>
            </label>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {form.problemStatement.length} / 4000
            </span>
          </div>
          <textarea
            id="brief-problem"
            name="problemStatement"
            required
            rows={4}
            maxLength={4000}
            value={form.problemStatement}
            onChange={(e) => updateField('problemStatement', e.target.value)}
            placeholder="Describe the concrete user problem, operational bottleneck, and measurable outcome..."
            aria-invalid={Boolean(errors.problemStatement)}
            aria-describedby={errors.problemStatement ? 'brief-problem-error' : undefined}
            className="w-full px-3 py-2.5 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md leading-relaxed focus:border-[#1D4ED8]"
          />
          {errors.problemStatement && (
            <p id="brief-problem-error" role="alert" className="text-xs text-[#B91C1C]">
              {errors.problemStatement}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="brief-hours" className="block text-sm font-medium text-[#0F172A]">
              Time Budget (Hours)
            </label>
            <input
              id="brief-hours"
              name="timeBudgetHours"
              type="number"
              min={4}
              max={720}
              value={form.timeBudgetHours}
              onChange={(e) => updateField('timeBudgetHours', Number(e.target.value) || 48)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
            {errors.timeBudgetHours && (
              <p role="alert" className="text-xs text-[#B91C1C]">
                {errors.timeBudgetHours}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="brief-team-size" className="block text-sm font-medium text-[#0F172A]">
              Team Size (Engineers)
            </label>
            <input
              id="brief-team-size"
              name="teamSize"
              type="number"
              min={1}
              max={12}
              value={form.teamSize}
              onChange={(e) => updateField('teamSize', Number(e.target.value) || 1)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
          </div>
        </div>
      </section>

      {/* Collapsible Optional Constraints */}
      <section aria-labelledby="intake-constraints-heading" className="border-t border-[#E2E8F0] pt-4">
        <button
          type="button"
          onClick={() => setShowOptional((v) => !v)}
          aria-expanded={showOptional}
          className="w-full flex items-center justify-between py-1 text-left"
        >
          <span id="intake-constraints-heading" className="text-sm font-semibold text-[#0F172A]">
            Optional Constraints
            <span className="ml-2 text-xs font-normal text-[#64748B]">
              Domain, users, stack, deployment
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#64748B] transition-transform ${showOptional ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {showOptional && (
          <div className="animate-view-enter grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
            <div className="space-y-1.5">
              <label htmlFor="brief-domain" className="block text-xs font-medium text-[#475569]">
                Domain
              </label>
              <input
                id="brief-domain"
                name="domain"
                type="text"
                maxLength={120}
                value={form.domain}
                onChange={(e) => updateField('domain', e.target.value)}
                placeholder="e.g., Healthcare Operations, FinTech"
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brief-users" className="block text-xs font-medium text-[#475569]">
                Target Users
              </label>
              <input
                id="brief-users"
                name="targetUsers"
                type="text"
                maxLength={300}
                value={form.targetUsers}
                onChange={(e) => updateField('targetUsers', e.target.value)}
                placeholder="e.g., Community nurses, discharge coordinators"
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brief-skills" className="block text-xs font-medium text-[#475569]">
                Team Skills
              </label>
              <input
                id="brief-skills"
                name="teamSkills"
                type="text"
                maxLength={400}
                value={form.teamSkills}
                onChange={(e) => updateField('teamSkills', e.target.value)}
                placeholder="e.g., React, TypeScript, Node.js, Firebase"
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brief-required-tech" className="block text-xs font-medium text-[#475569]">
                Required Technologies
              </label>
              <input
                id="brief-required-tech"
                name="requiredTech"
                type="text"
                maxLength={400}
                value={form.requiredTech}
                onChange={(e) => updateField('requiredTech', e.target.value)}
                placeholder="e.g., Gemini API, Firestore, Cloud Run"
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brief-prohibited-tech" className="block text-xs font-medium text-[#475569]">
                Prohibited Technologies
              </label>
              <input
                id="brief-prohibited-tech"
                name="prohibitedTech"
                type="text"
                maxLength={300}
                value={form.prohibitedTech}
                onChange={(e) => updateField('prohibitedTech', e.target.value)}
                placeholder="e.g., Paid closed SaaS APIs"
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brief-deploy" className="block text-xs font-medium text-[#475569]">
                Deployment Constraints
              </label>
              <input
                id="brief-deploy"
                name="deploymentConstraints"
                type="text"
                maxLength={400}
                value={form.deploymentConstraints}
                onChange={(e) => updateField('deploymentConstraints', e.target.value)}
                placeholder="e.g., Single Cloud Run container, HTTPS"
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
              />
            </div>
          </div>
        )}
      </section>

      {/* Collapsible Judging Rubric */}
      <RubricCriteriaSection
        rubricCriteria={form.rubricCriteria}
        rubricScaleLabel={form.rubricScaleLabel || ''}
        error={errors.rubricCriteria}
        onChangeCriteria={(next) => updateField('rubricCriteria', next)}
        onChangeScaleLabel={(next) => updateField('rubricScaleLabel', next)}
        onChangeSourceNote={(next) => updateField('rubricSourceNote', next)}
        onError={(message) => setErrors((prev) => ({ ...prev, rubricCriteria: message }))}
      />

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="bp-btn-tactile px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#E2E8F0] rounded-md whitespace-nowrap"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="bp-btn-sheen inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md whitespace-nowrap"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          {isSubmitting ? 'Starting Workflow...' : 'Generate Engineering Blueprint'}
        </button>
      </div>
    </form>
  );
};

import React, { useState } from 'react';
import { Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  ALLOWED_TRACKS,
  DEFAULT_HACK2SKILL_RUBRIC,
  ProjectBriefSchema,
  RUBRIC_SOURCE_TYPES,
  type Hack2SkillTrack,
  type ProjectBrief,
  type RubricCriterionInput,
  type RubricSourceType,
} from '../../shared/schemas';
import { SAMPLE_BRIEF_PRESETS } from '../../shared/demoFixture';
import { parsePastedRubricText } from '../../shared/hygieneChecker';

const SOURCE_LABELS: Record<RubricSourceType, string> = {
  official_event_doc: 'Official Event Doc',
  user_provided: 'User Provided',
  team_quality_target: 'Team Quality Target',
};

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

export const IntakeForm: React.FC<IntakeFormProps> = ({
  initialBrief,
  editingWorkspaceTitle,
  isSubmitting,
  onSubmit,
  onCancel,
}) => {
  const [form, setForm] = useState<ProjectBrief>(initialBrief ?? EMPTY_BRIEF);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newCriterionName, setNewCriterionName] = useState('');
  const [newCriterionDesc, setNewCriterionDesc] = useState('');
  const [newCriterionSource, setNewCriterionSource] = useState<RubricSourceType>('user_provided');
  const [pasteModeOpen, setPasteModeOpen] = useState(false);
  const [pastedRubricText, setPastedRubricText] = useState('');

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

  const handleAddCriterion = () => {
    const name = newCriterionName.trim();
    const desc = newCriterionDesc.trim();
    if (name.length < 2 || desc.length < 5) {
      setErrors((prev) => ({
        ...prev,
        rubricCriteria: 'Provide a criterion name (2+ chars) and description (5+ chars).',
      }));
      return;
    }
    if (form.rubricCriteria.length >= 12) {
      setErrors((prev) => ({
        ...prev,
        rubricCriteria: 'Maximum of 12 judging rubric criteria reached.',
      }));
      return;
    }
    const id = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || `criterion-${form.rubricCriteria.length + 1}`;

    const nextCriteria: RubricCriterionInput[] = [
      ...form.rubricCriteria,
      {
        id,
        name,
        weight: 'Custom Criterion',
        description: desc,
        sourceType: newCriterionSource,
        helperText: '',
      },
    ];
    updateField('rubricCriteria', nextCriteria);
    setNewCriterionName('');
    setNewCriterionDesc('');
  };

  const handleImportPastedRubric = () => {
    const imported = parsePastedRubricText(pastedRubricText, newCriterionSource);
    if (imported.length === 0) {
      setErrors((prev) => ({
        ...prev,
        rubricCriteria: 'Paste at least one line formatted as "Criterion Name: Description".',
      }));
      return;
    }
    updateField('rubricCriteria', imported);
    updateField(
      'rubricSourceNote',
      `Imported ${imported.length} criteria marked as ${SOURCE_LABELS[newCriterionSource]}.`
    );
    setPastedRubricText('');
    setPasteModeOpen(false);
  };

  const handleRemoveCriterion = (id: string) => {
    if (form.rubricCriteria.length <= 1) return;
    updateField(
      'rubricCriteria',
      form.rubricCriteria.filter((c) => c.id !== id)
    );
  };

  const handleResetRubric = () => {
    updateField('rubricCriteria', [...DEFAULT_HACK2SKILL_RUBRIC]);
    updateField('rubricScaleLabel', 'Qualitative Readiness (Unweighted)');
    updateField(
      'rubricSourceNote',
      'Default team quality parameters — official event weights are not assumed unless entered by the user.'
    );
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
    <form onSubmit={handleSubmit} noValidate className="max-w-4xl mx-auto space-y-8">
      <header className="space-y-2 border-b border-[#E2E8F0] pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {editingWorkspaceTitle
            ? `Update Project Brief — ${editingWorkspaceTitle}`
            : 'Create Project Blueprint'}
        </h1>
        <p className="text-sm text-[#475569] leading-relaxed max-w-2xl">
          Supply your hackathon problem statement, judging rubric, and delivery constraints.
          BuildPilot executes a bounded 13-stage workflow with Google Search grounding to return an
          auditable engineering dossier.
        </p>

        <div className="pt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#475569] mr-1">Load sample brief:</span>
          {SAMPLE_BRIEF_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.brief)}
              className="px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </header>

      {/* Section 1: Problem & Track */}
      <section aria-labelledby="intake-problem-heading" className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
        <div className="space-y-1">
          <h2 id="intake-problem-heading" className="text-base font-semibold text-[#0F172A]">
            01. Problem Definition & Track
          </h2>
          <p className="text-xs text-[#475569]">Required context used to scope research and architectural feasibility.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
              className="w-full px-3.5 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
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
              className="w-full px-3.5 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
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
            <span className="text-xs font-mono tabular-nums text-[#475569]">
              {form.problemStatement.length} / 4000
            </span>
          </div>
          <textarea
            id="brief-problem"
            name="problemStatement"
            required
            rows={5}
            maxLength={4000}
            value={form.problemStatement}
            onChange={(e) => updateField('problemStatement', e.target.value)}
            placeholder="Describe the concrete user problem, operational bottleneck, technical constraints, and desired measurable outcome..."
            aria-invalid={Boolean(errors.problemStatement)}
            aria-describedby={errors.problemStatement ? 'brief-problem-error' : undefined}
            className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md leading-relaxed focus:border-[#1D4ED8]"
          />
          {errors.problemStatement && (
            <p id="brief-problem-error" role="alert" className="text-xs text-[#B91C1C]">
              {errors.problemStatement}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label htmlFor="brief-domain" className="block text-sm font-medium text-[#0F172A]">
              Domain <span className="text-xs font-normal text-[#475569]">(Optional)</span>
            </label>
            <input
              id="brief-domain"
              name="domain"
              type="text"
              maxLength={120}
              value={form.domain}
              onChange={(e) => updateField('domain', e.target.value)}
              placeholder="e.g., Healthcare Operations, FinTech, AgriTech"
              className="w-full px-3.5 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="brief-users" className="block text-sm font-medium text-[#0F172A]">
              Target Users <span className="text-xs font-normal text-[#475569]">(Optional)</span>
            </label>
            <input
              id="brief-users"
              name="targetUsers"
              type="text"
              maxLength={300}
              value={form.targetUsers}
              onChange={(e) => updateField('targetUsers', e.target.value)}
              placeholder="e.g., Community nurses, discharge coordinators, quality leads"
              className="w-full px-3.5 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Team & Technical Constraints */}
      <section aria-labelledby="intake-constraints-heading" className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
        <div className="space-y-1">
          <h2 id="intake-constraints-heading" className="text-base font-semibold text-[#0F172A]">
            02. Time Budget, Team & Technology Constraints
          </h2>
          <p className="text-xs text-[#475569]">
            Used to size the critical path, milestones, and single-service architecture realistically.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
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
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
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
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label htmlFor="brief-skills" className="block text-sm font-medium text-[#0F172A]">
              Team Skills <span className="text-xs font-normal text-[#475569]">(Optional)</span>
            </label>
            <input
              id="brief-skills"
              name="teamSkills"
              type="text"
              maxLength={400}
              value={form.teamSkills}
              onChange={(e) => updateField('teamSkills', e.target.value)}
              placeholder="e.g., React, TypeScript, Node.js, Firebase, Cloud Run"
              className="w-full px-3.5 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="brief-required-tech" className="block text-sm font-medium text-[#0F172A]">
              Required Technologies <span className="text-xs font-normal text-[#475569]">(Optional)</span>
            </label>
            <input
              id="brief-required-tech"
              name="requiredTech"
              type="text"
              maxLength={400}
              value={form.requiredTech}
              onChange={(e) => updateField('requiredTech', e.target.value)}
              placeholder="e.g., Gemini API, Google Search grounding, Firestore, Cloud Run"
              className="w-full px-3.5 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="brief-prohibited-tech" className="block text-sm font-medium text-[#0F172A]">
              Prohibited Technologies <span className="text-xs font-normal text-[#475569]">(Optional)</span>
            </label>
            <input
              id="brief-prohibited-tech"
              name="prohibitedTech"
              type="text"
              maxLength={300}
              value={form.prohibitedTech}
              onChange={(e) => updateField('prohibitedTech', e.target.value)}
              placeholder="e.g., Paid closed SaaS APIs, heavy multi-VM clusters"
              className="w-full px-3.5 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="brief-deploy" className="block text-sm font-medium text-[#0F172A]">
              Deployment Constraints <span className="text-xs font-normal text-[#475569]">(Optional)</span>
            </label>
            <input
              id="brief-deploy"
              name="deploymentConstraints"
              type="text"
              maxLength={400}
              value={form.deploymentConstraints}
              onChange={(e) => updateField('deploymentConstraints', e.target.value)}
              placeholder="e.g., Single Cloud Run container, HTTPS, <10 MB repo"
              className="w-full px-3.5 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1D4ED8]"
            />
          </div>
        </div>
      </section>

      {/* Section 3: Judging Rubric */}
      <section aria-labelledby="intake-rubric-heading" className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 id="intake-rubric-heading" className="text-base font-semibold text-[#0F172A]">
              03. Judging Rubric Criteria & Provenance ({form.rubricCriteria.length})
            </h2>
            <p className="text-xs text-[#475569]">
              Pre-populated with six engineering quality targets. Paste official event criteria verbatim or edit manually — official scoring weights are never invented.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPasteModeOpen((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-md transition-colors whitespace-nowrap"
            >
              {pasteModeOpen ? 'Close Importer' : 'Paste Official Rubric'}
            </button>
            <button
              type="button"
              onClick={handleResetRubric}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] rounded-md transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Defaults
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="brief-rubric-scale" className="block text-xs font-medium text-[#475569]">
              Evaluation Scale Label (Configurable — Never Assumed)
            </label>
            <input
              id="brief-rubric-scale"
              type="text"
              maxLength={80}
              value={form.rubricScaleLabel || ''}
              onChange={(e) => updateField('rubricScaleLabel', e.target.value)}
              placeholder="e.g., Qualitative Readiness (Unweighted), 1–10 per criterion, Pass/Fail"
              className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="brief-rubric-source" className="block text-xs font-medium text-[#475569]">
              Provenance for Imported / Added Criteria
            </label>
            <select
              id="brief-rubric-source"
              value={newCriterionSource}
              onChange={(e) => setNewCriterionSource(e.target.value as RubricSourceType)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md"
            >
              {RUBRIC_SOURCE_TYPES.map((st) => (
                <option key={st} value={st}>
                  {SOURCE_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {pasteModeOpen && (
          <div className="p-4 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md space-y-3">
            <label htmlFor="paste-rubric-textarea" className="block text-xs font-medium text-[#0F172A]">
              Paste criteria (one per line, e.g. &ldquo;Security: Input validation and server-only secrets&rdquo;)
            </label>
            <textarea
              id="paste-rubric-textarea"
              rows={4}
              value={pastedRubricText}
              onChange={(e) => setPastedRubricText(e.target.value)}
              placeholder={'Impact & Problem Fit: Solves a real operational bottleneck\nTechnical Execution: Clean typed architecture and offline tests'}
              className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleImportPastedRubric}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
              >
                Replace With Pasted Criteria
              </button>
            </div>
          </div>
        )}

        <ul className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
          {form.rubricCriteria.map((criterion) => (
            <li key={criterion.id} className="py-3 flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-[#0F172A]">
                  {criterion.name}{' '}
                  <span className="text-xs font-normal text-[#475569]">
                    · {criterion.weight} · {SOURCE_LABELS[criterion.sourceType || 'team_quality_target']}
                  </span>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">{criterion.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveCriterion(criterion.id)}
                disabled={form.rubricCriteria.length <= 1}
                aria-label={`Remove ${criterion.name} criterion`}
                className="p-1.5 text-[#64748B] hover:text-[#B91C1C] disabled:opacity-40 rounded transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr_auto] gap-3 items-end">
          <div className="space-y-1">
            <label htmlFor="new-criterion-name" className="block text-xs font-medium text-[#475569]">
              Add Custom Criterion
            </label>
            <input
              id="new-criterion-name"
              type="text"
              value={newCriterionName}
              onChange={(e) => setNewCriterionName(e.target.value)}
              placeholder="Criterion name"
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="new-criterion-desc" className="block text-xs font-medium text-[#475569]">
              Evaluation Expectation
            </label>
            <input
              id="new-criterion-desc"
              type="text"
              value={newCriterionDesc}
              onChange={(e) => setNewCriterionDesc(e.target.value)}
              placeholder="What evidence or capability must be demonstrated"
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
            />
          </div>
          <button
            type="button"
            onClick={handleAddCriterion}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add
          </button>
        </div>
        {errors.rubricCriteria && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {errors.rubricCriteria}
          </p>
        )}
      </section>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#E2E8F0] rounded-md transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          {isSubmitting ? 'Starting Agent Workflow...' : 'Generate Engineering Blueprint'}
        </button>
      </div>
    </form>
  );
};

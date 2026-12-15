import React, { useState } from 'react';
import { ChevronDown, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_HACK2SKILL_RUBRIC,
  RUBRIC_SOURCE_TYPES,
  type RubricCriterionInput,
  type RubricSourceType,
} from '../../../shared/schemas';
import { parsePastedRubricText } from '../../../shared/hygieneChecker';

const SOURCE_LABELS: Record<RubricSourceType, string> = {
  official_event_doc: 'Official Event Doc',
  user_provided: 'User Provided',
  team_quality_target: 'Team Quality Target',
};

interface RubricCriteriaSectionProps {
  rubricCriteria: RubricCriterionInput[];
  rubricScaleLabel: string;
  error?: string;
  onChangeCriteria: (next: RubricCriterionInput[]) => void;
  onChangeScaleLabel: (next: string) => void;
  onChangeSourceNote: (next: string) => void;
  onError: (message: string) => void;
}

export const RubricCriteriaSection: React.FC<RubricCriteriaSectionProps> = ({
  rubricCriteria,
  rubricScaleLabel,
  error,
  onChangeCriteria,
  onChangeScaleLabel,
  onChangeSourceNote,
  onError,
}) => {
  const [expanded, setExpanded] = useState(Boolean(error));
  const [newCriterionName, setNewCriterionName] = useState('');
  const [newCriterionDesc, setNewCriterionDesc] = useState('');
  const [newCriterionSource, setNewCriterionSource] = useState<RubricSourceType>('user_provided');
  const [pasteModeOpen, setPasteModeOpen] = useState(false);
  const [pastedRubricText, setPastedRubricText] = useState('');

  const handleAddCriterion = () => {
    const name = newCriterionName.trim();
    const desc = newCriterionDesc.trim();
    if (name.length < 2 || desc.length < 5) {
      onError('Provide a criterion name (2+ chars) and description (5+ chars).');
      return;
    }
    if (rubricCriteria.length >= 12) {
      onError('Maximum of 12 judging rubric criteria reached.');
      return;
    }
    const id =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || `criterion-${rubricCriteria.length + 1}`;

    onChangeCriteria([
      ...rubricCriteria,
      {
        id,
        name,
        weight: 'Custom Criterion',
        description: desc,
        sourceType: newCriterionSource,
        helperText: '',
      },
    ]);
    setNewCriterionName('');
    setNewCriterionDesc('');
  };

  const handleImportPastedRubric = () => {
    const imported = parsePastedRubricText(pastedRubricText, newCriterionSource);
    if (imported.length === 0) {
      onError('Paste at least one line formatted as "Criterion Name: Description".');
      return;
    }
    onChangeCriteria(imported);
    onChangeSourceNote(
      `Imported ${imported.length} criteria marked as ${SOURCE_LABELS[newCriterionSource]}.`
    );
    setPastedRubricText('');
    setPasteModeOpen(false);
  };

  const handleRemoveCriterion = (id: string) => {
    if (rubricCriteria.length <= 1) return;
    onChangeCriteria(rubricCriteria.filter((c) => c.id !== id));
  };

  const handleResetRubric = () => {
    onChangeCriteria([...DEFAULT_HACK2SKILL_RUBRIC]);
    onChangeScaleLabel('Qualitative Readiness (Unweighted)');
    onChangeSourceNote(
      'Default team quality parameters — official event weights are not assumed unless entered by the user.'
    );
  };

  return (
    <section aria-labelledby="intake-rubric-heading" className="border-t border-[#E2E8F0] pt-4">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between py-1 text-left"
      >
        <span id="intake-rubric-heading" className="text-sm font-semibold text-[#0F172A]">
          Judging Rubric
          <span className="ml-2 text-xs font-normal text-[#64748B] font-mono tabular-nums">
            {rubricCriteria.length} criteria · Customize or paste
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#64748B] transition-transform ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="animate-view-enter pt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#64748B]">
              Pre-filled with default quality targets. Paste official criteria or edit below.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPasteModeOpen((v) => !v)}
                className="px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] border border-[#BFDBFE] bg-[#EFF6FF] rounded-md transition-colors whitespace-nowrap"
              >
                {pasteModeOpen ? 'Close Importer' : 'Paste Official Rubric'}
              </button>
              <button
                type="button"
                onClick={handleResetRubric}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] rounded-md transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="brief-rubric-scale" className="block text-xs font-medium text-[#475569]">
                Evaluation Scale Label
              </label>
              <input
                id="brief-rubric-scale"
                type="text"
                maxLength={80}
                value={rubricScaleLabel}
                onChange={(e) => onChangeScaleLabel(e.target.value)}
                placeholder="e.g., Qualitative Readiness (Unweighted)"
                className="w-full px-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="brief-rubric-source" className="block text-xs font-medium text-[#475569]">
                Criteria Source
              </label>
              <select
                id="brief-rubric-source"
                value={newCriterionSource}
                onChange={(e) => setNewCriterionSource(e.target.value as RubricSourceType)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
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
            <div className="p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md space-y-2.5">
              <label htmlFor="paste-rubric-textarea" className="block text-xs font-medium text-[#0F172A]">
                One criterion per line (Name: Description)
              </label>
              <textarea
                id="paste-rubric-textarea"
                rows={3}
                value={pastedRubricText}
                onChange={(e) => setPastedRubricText(e.target.value)}
                placeholder={'Impact: Solves a concrete operational bottleneck\nExecution: Clean architecture and offline tests'}
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md font-mono"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleImportPastedRubric}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
                >
                  Apply Pasted Criteria
                </button>
              </div>
            </div>
          )}

          <ul className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
            {rubricCriteria.map((criterion) => (
              <li key={criterion.id} className="py-2.5 flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[#0F172A]">
                    {criterion.name}{' '}
                    <span className="font-normal text-[#64748B]">
                      · {SOURCE_LABELS[criterion.sourceType || 'team_quality_target']}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569]">{criterion.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveCriterion(criterion.id)}
                  disabled={rubricCriteria.length <= 1}
                  aria-label={`Remove ${criterion.name} criterion`}
                  className="p-1 text-[#94A3B8] hover:text-[#B91C1C] disabled:opacity-30 rounded transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr_auto] gap-2.5 items-end">
            <div className="space-y-1">
              <label htmlFor="new-criterion-name" className="block text-xs font-medium text-[#475569]">
                Add Criterion
              </label>
              <input
                id="new-criterion-name"
                type="text"
                value={newCriterionName}
                onChange={(e) => setNewCriterionName(e.target.value)}
                placeholder="Name"
                className="w-full px-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="new-criterion-desc" className="block text-xs font-medium text-[#475569]">
                Expectation
              </label>
              <input
                id="new-criterion-desc"
                type="text"
                value={newCriterionDesc}
                onChange={(e) => setNewCriterionDesc(e.target.value)}
                placeholder="What evidence or capability must be demonstrated"
                className="w-full px-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
              />
            </div>
            <button
              type="button"
              onClick={handleAddCriterion}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="pt-2 text-xs text-[#B91C1C]">
          {error}
        </p>
      )}
    </section>
  );
};

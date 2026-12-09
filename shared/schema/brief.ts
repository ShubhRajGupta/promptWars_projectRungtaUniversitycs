import { z } from 'zod';
import {
  ALLOWED_TRACKS,
  DEFAULT_HACK2SKILL_RUBRIC,
  RUBRIC_SOURCE_TYPES,
  TRACEABILITY_STATUSES,
} from './constants.js';

export const RubricCriterionInputSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(100),
  weight: z.string().trim().max(40).default('Core Parameter'),
  description: z.string().trim().min(5).max(400),
  sourceType: z.enum(RUBRIC_SOURCE_TYPES).optional().default('team_quality_target'),
  helperText: z.string().trim().max(240).optional().default(''),
  maxScore: z.coerce.number().min(1).max(1000).optional(),
});

export type RubricCriterionInput = z.infer<typeof RubricCriterionInputSchema>;

export const HumanApprovalsSchema = z.object({
  selectedOptionId: z.string().max(64).optional(),
  approvedAdrIds: z.array(z.string().max(64)).max(20).optional().default([]),
  taskStatuses: z.record(z.string(), z.enum(TRACEABILITY_STATUSES)).optional().default({}),
  criterionStatuses: z.record(z.string(), z.enum(TRACEABILITY_STATUSES)).optional().default({}),
  reviewerNote: z.string().trim().max(1000).optional().default(''),
  updatedAt: z.string().max(64).optional(),
});

export type HumanApprovals = z.infer<typeof HumanApprovalsSchema>;

export const ProjectBriefSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Project title must be at least 3 characters.')
    .max(140, 'Project title must be 140 characters or fewer.'),
  problemStatement: z
    .string()
    .trim()
    .min(30, 'Problem statement must be at least 30 characters so the agent has actionable context.')
    .max(4000, 'Problem statement must be 4,000 characters or fewer.'),
  track: z.enum(ALLOWED_TRACKS).default('Build an AI Agent That Gets Things Done'),
  domain: z.string().trim().max(120).optional().default(''),
  targetUsers: z.string().trim().max(300).optional().default(''),
  timeBudgetHours: z.coerce.number().int().min(4).max(720).default(48),
  teamSize: z.coerce.number().int().min(1).max(12).default(3),
  teamSkills: z.string().trim().max(400).optional().default(''),
  requiredTech: z.string().trim().max(400).optional().default(''),
  prohibitedTech: z.string().trim().max(300).optional().default(''),
  deploymentConstraints: z.string().trim().max(400).optional().default(''),
  rubricScaleLabel: z
    .string()
    .trim()
    .max(80)
    .optional()
    .default('Qualitative Readiness (Unweighted)'),
  rubricSourceNote: z
    .string()
    .trim()
    .max(240)
    .optional()
    .default(
      'Default team quality parameters — official event weights are not assumed unless entered by the user.'
    ),
  rubricCriteria: z
    .array(RubricCriterionInputSchema)
    .min(1)
    .max(12)
    .default([...DEFAULT_HACK2SKILL_RUBRIC]),
  humanApprovals: HumanApprovalsSchema.optional(),
});

export type ProjectBrief = z.infer<typeof ProjectBriefSchema>;

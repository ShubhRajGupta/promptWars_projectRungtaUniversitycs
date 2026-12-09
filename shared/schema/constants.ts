/**
 * Schema version synchronized across Firestore persistence, API contracts, and exports.
 */
export const SCHEMA_VERSION = 1 as const;

export const ALLOWED_TRACKS = [
  'Build an AI Agent That Gets Things Done',
  'Multimodal Innovation',
  'Developer Productivity',
  'Open Innovation',
] as const;

export type Hack2SkillTrack = (typeof ALLOWED_TRACKS)[number];

export const WORKSPACE_STATUSES = [
  'draft',
  'running',
  'completed',
  'failed',
  'cancelled',
] as const;

export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number];

export const RUN_STATUSES = ['running', 'completed', 'failed', 'cancelled'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const SOURCE_TYPES = [
  'Official Docs',
  'Standard',
  'Research',
  'Vendor Blog',
  'Community',
] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];

export const AGENT_STAGES = [
  {
    id: 'validate_brief',
    label: 'Validate Brief',
    description: 'Normalize constraints, verify bounds, and produce a canonical project brief.',
  },
  {
    id: 'decompose_requirements',
    label: 'Decompose Requirements',
    description: 'Extract problem dimensions, user needs, hard constraints, metrics, and risks.',
  },
  {
    id: 'plan_research',
    label: 'Plan Research',
    description: 'Draft deduplicated search queries grouped across domain, stack, and compliance.',
  },
  {
    id: 'parallel_research',
    label: 'Grounded Research',
    description: 'Run bounded parallel Google Search-grounded lookups with timeouts and budgets.',
  },
  {
    id: 'normalize_evidence',
    label: 'Normalize Evidence',
    description: 'Canonicalize URLs, deduplicate sources, classify domains, and link claims.',
  },
  {
    id: 'reflect_on_evidence',
    label: 'Reflect on Evidence',
    description: 'Detect material evidence gaps, contradictions, and stale or unsupported assumptions.',
  },
  {
    id: 'route_research',
    label: 'Route Research',
    description: 'Decide whether one bounded follow-up pass is required or proceed to synthesis.',
  },
  {
    id: 'synthesize_solution',
    label: 'Synthesize Solution',
    description: 'Compose the problem brief, user journey, MVP features, boundaries, and outcomes.',
  },
  {
    id: 'design_architecture',
    label: 'Design Architecture',
    description: 'Define components, API contracts, data model, security boundaries, and Mermaid diagrams.',
  },
  {
    id: 'map_rubric',
    label: 'Map Judging Rubric',
    description: 'Trace every judging criterion to concrete features, modules, and verification evidence.',
  },
  {
    id: 'create_execution_plan',
    label: 'Create Execution Plan',
    description: 'Sequence milestones, dependencies, complexity bands, acceptance criteria, and critical path.',
  },
  {
    id: 'quality_gate',
    label: 'Deterministic Quality Gate',
    description: 'Run programmatic completeness, citation, security, accessibility, and coverage audits.',
  },
  {
    id: 'generate_artifacts',
    label: 'Generate Submission Pack',
    description: 'Compile the seven submission-ready Markdown documents and ZIP manifest.',
  },
] as const;

export type AgentStageId = (typeof AGENT_STAGES)[number]['id'];

export const RUBRIC_SOURCE_TYPES = [
  'official_event_doc',
  'user_provided',
  'team_quality_target',
] as const;

export type RubricSourceType = (typeof RUBRIC_SOURCE_TYPES)[number];

export const TRACEABILITY_STATUSES = [
  'not_started',
  'planned',
  'in_progress',
  'implemented',
  'verified',
  'evidence_attached',
] as const;

export type TraceabilityStatus = (typeof TRACEABILITY_STATUSES)[number];

export const DEFAULT_HACK2SKILL_RUBRIC = [
  {
    id: 'code-quality',
    name: 'Code Quality',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Modular structure, strict typing, clear boundaries, and readable maintainability.',
    description:
      'Modular architecture, clear naming, strict typing, separation of concerns, and maintainability.',
  },
  {
    id: 'security',
    name: 'Security',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Server-only secrets, input validation, owner-scoped auth, and safe rendering.',
    description:
      'No hardcoded credentials, .env.example, input validation, authentication/authorization, safe errors, least privilege.',
  },
  {
    id: 'efficiency',
    name: 'Efficiency',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Bounded loops, deduplicated queries, caching, and lightweight deployment.',
    description:
      'Bounded research loops, deduplicated queries, bounded concurrency, no redundant model calls, lightweight deployment.',
  },
  {
    id: 'testing',
    name: 'Testing',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Deterministic offline tests across unit, workflow, API, and frontend layers.',
    description:
      'Repeatable automated unit tests, workflow tests, API integration tests, and frontend tests without paid APIs.',
  },
  {
    id: 'accessibility',
    name: 'Accessibility',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Semantic landmarks, keyboard navigation, contrast, and reduced-motion support.',
    description:
      'Semantic HTML, keyboard operation, visible focus, accessible names, sufficient contrast, responsive layout, reduced motion.',
  },
  {
    id: 'problem-alignment',
    name: 'Problem-Statement Alignment',
    weight: 'Core Parameter',
    sourceType: 'team_quality_target' as RubricSourceType,
    helperText: 'Clear alignment between user problem, agent workflow, and verifiable evidence.',
    description:
      'Clear explanation of problem, target users, agent workflow, selected track, and criterion-by-criterion proof.',
  },
] as const;

export const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

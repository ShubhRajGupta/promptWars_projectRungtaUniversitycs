import {
  SCHEMA_VERSION,
  type BlueprintDossier,
  type ProjectBrief,
  type WorkspaceRecord,
} from './schemas.js';
import { SAMPLE_BRIEF_PRESETS, type SampleBriefPreset } from './demo/presets.js';
import { DEMO_ARTIFACTS, DEMO_STAGE_SUMMARIES } from './demo/demoArtifacts.js';
import { DEMO_SOLUTION_AND_EVIDENCE } from './demo/demoSolution.js';
import { DEMO_ENGINEERING_PLAN } from './demo/demoEngineering.js';

export { SAMPLE_BRIEF_PRESETS, DEMO_STAGE_SUMMARIES, type SampleBriefPreset };

const DEMO_BRIEF: ProjectBrief = SAMPLE_BRIEF_PRESETS[0].brief;

export const DEMO_DOSSIER: BlueprintDossier = {
  schemaVersion: SCHEMA_VERSION,
  generatedAt: '2026-12-09T08:00:00.000Z',
  modelUsed: 'fixture-demo-v1 (Demo Mode — Not a Live Gemini Run)',
  isDemoFixture: true,
  searchStats: {
    plannedQueries: 3,
    executedQueries: 3,
    deduplicatedQueries: 3,
    followUpPasses: 0,
    sourcesCollected: 5,
  },
  canonicalBrief: DEMO_BRIEF,
  ...DEMO_SOLUTION_AND_EVIDENCE,
  ...DEMO_ENGINEERING_PLAN,
  artifacts: DEMO_ARTIFACTS,
};

export const DEMO_WORKSPACE: WorkspaceRecord = {
  id: 'demo-carebridge-workspace',
  ownerId: 'demo-fixture',
  schemaVersion: SCHEMA_VERSION,
  title: DEMO_BRIEF.title,
  track: DEMO_BRIEF.track,
  status: 'completed',
  brief: DEMO_BRIEF,
  latestRunId: 'demo-run-001',
  latestSummary:
    'Fixture dossier illustrating all 8 BuildPilot outputs for a 48-hour Rural Clinic Discharge Follow-Up Agent.',
  createdAt: '2026-12-09T08:00:00.000Z',
  updatedAt: '2026-12-09T08:00:00.000Z',
  isDemo: true,
};

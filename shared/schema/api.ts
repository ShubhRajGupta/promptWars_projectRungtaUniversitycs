import { z } from 'zod';
import {
  ID_REGEX,
  type AgentStageId,
  type Hack2SkillTrack,
  type RunStatus,
  type SourceType,
  type WorkspaceStatus,
} from './constants.js';
import { ProjectBriefSchema, type ProjectBrief } from './brief.js';
import { ArtifactFileSchema, type BlueprintDossier, type StageSummary } from './dossier.js';

export interface WorkspaceRecord {
  id: string;
  ownerId: string;
  schemaVersion: number;
  title: string;
  track: Hack2SkillTrack;
  status: WorkspaceStatus;
  brief: ProjectBrief;
  latestRunId?: string;
  latestSummary?: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface RunRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  schemaVersion: number;
  status: RunStatus;
  modelUsed: string;
  searchQueriesExecuted: number;
  durationMs: number;
  stageSummaries: StageSummary[];
  dossier?: BlueprintDossier;
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
}

export type StreamEvent =
  | {
      type: 'run_started';
      runId: string;
      workspaceId: string;
      modelUsed: string;
      timestamp: string;
    }
  | {
      type: 'stage_started';
      stage: AgentStageId;
      label: string;
      description: string;
      timestamp: string;
    }
  | {
      type: 'stage_completed';
      stage: AgentStageId;
      label: string;
      durationMs: number;
      summary: string;
      timestamp: string;
    }
  | {
      type: 'evidence_found';
      count: number;
      pass: number;
      highlights: Array<{ title: string; domain: string; sourceType: SourceType }>;
      timestamp: string;
    }
  | {
      type: 'run_completed';
      runId: string;
      durationMs: number;
      stageSummaries: StageSummary[];
      dossier: BlueprintDossier;
      timestamp: string;
    }
  | {
      type: 'run_error';
      code: string;
      message: string;
      retryable: boolean;
      timestamp: string;
    };

export const CreateWorkspaceRequestSchema = z.object({
  brief: ProjectBriefSchema,
});

export const UpdateWorkspaceRequestSchema = z.object({
  brief: ProjectBriefSchema,
});

export const StartRunRequestSchema = z.object({
  workspaceId: z.string().regex(ID_REGEX, 'Invalid workspace identifier.').optional(),
  brief: ProjectBriefSchema,
});

export const ExportPackRequestSchema = z.object({
  workspaceTitle: z.string().trim().min(1).max(140),
  artifacts: z.array(ArtifactFileSchema).min(1).max(12),
});

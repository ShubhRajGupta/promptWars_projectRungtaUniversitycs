import crypto from 'node:crypto';
import {
  SCHEMA_VERSION,
  type ProjectBrief,
  type RunRecord,
  type WorkspaceRecord,
  type WorkspaceStatus,
} from '../../shared/schemas.js';

export interface WorkspaceRepository {
  listByOwner(ownerId: string): Promise<WorkspaceRecord[]>;
  getByOwner(ownerId: string, workspaceId: string): Promise<WorkspaceRecord | null>;
  create(ownerId: string, brief: ProjectBrief): Promise<WorkspaceRecord>;
  updateBrief(
    ownerId: string,
    workspaceId: string,
    brief: ProjectBrief
  ): Promise<WorkspaceRecord | null>;
  updateStatus(
    ownerId: string,
    workspaceId: string,
    patch: { status: WorkspaceStatus; latestRunId?: string; latestSummary?: string }
  ): Promise<WorkspaceRecord | null>;
  deleteByOwner(ownerId: string, workspaceId: string): Promise<boolean>;
  saveRun(ownerId: string, run: RunRecord): Promise<RunRecord>;
  getRun(ownerId: string, workspaceId: string, runId: string): Promise<RunRecord | null>;
  getLatestRun(ownerId: string, workspaceId: string): Promise<RunRecord | null>;
}

/**
 * Strictly owner-scoped repository implementation used by API endpoints and automated tests.
 * Every query keys on ownerId first so cross-user access is structurally impossible.
 */
export class InMemoryWorkspaceRepository implements WorkspaceRepository {
  private readonly workspaces = new Map<string, WorkspaceRecord>();
  private readonly runs = new Map<string, RunRecord>();

  private workspaceKey(ownerId: string, workspaceId: string): string {
    return `${ownerId}::${workspaceId}`;
  }

  private runKey(ownerId: string, workspaceId: string, runId: string): string {
    return `${ownerId}::${workspaceId}::${runId}`;
  }

  async listByOwner(ownerId: string): Promise<WorkspaceRecord[]> {
    const items: WorkspaceRecord[] = [];
    for (const ws of this.workspaces.values()) {
      if (ws.ownerId === ownerId) {
        items.push(ws);
      }
    }
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getByOwner(ownerId: string, workspaceId: string): Promise<WorkspaceRecord | null> {
    const found = this.workspaces.get(this.workspaceKey(ownerId, workspaceId));
    if (!found || found.ownerId !== ownerId) return null;
    return found;
  }

  async create(ownerId: string, brief: ProjectBrief): Promise<WorkspaceRecord> {
    const now = new Date().toISOString();
    const id = `ws-${crypto.randomUUID().slice(0, 12)}`;
    const record: WorkspaceRecord = {
      id,
      ownerId,
      schemaVersion: SCHEMA_VERSION,
      title: brief.title,
      track: brief.track,
      status: 'draft',
      brief,
      createdAt: now,
      updatedAt: now,
    };
    this.workspaces.set(this.workspaceKey(ownerId, id), record);
    return record;
  }

  async updateBrief(
    ownerId: string,
    workspaceId: string,
    brief: ProjectBrief
  ): Promise<WorkspaceRecord | null> {
    const existing = await this.getByOwner(ownerId, workspaceId);
    if (!existing) return null;
    const updated: WorkspaceRecord = {
      ...existing,
      title: brief.title,
      track: brief.track,
      brief,
      updatedAt: new Date().toISOString(),
    };
    this.workspaces.set(this.workspaceKey(ownerId, workspaceId), updated);
    return updated;
  }

  async updateStatus(
    ownerId: string,
    workspaceId: string,
    patch: { status: WorkspaceStatus; latestRunId?: string; latestSummary?: string }
  ): Promise<WorkspaceRecord | null> {
    const existing = await this.getByOwner(ownerId, workspaceId);
    if (!existing) return null;
    const updated: WorkspaceRecord = {
      ...existing,
      status: patch.status,
      latestRunId: patch.latestRunId ?? existing.latestRunId,
      latestSummary: patch.latestSummary ?? existing.latestSummary,
      updatedAt: new Date().toISOString(),
    };
    this.workspaces.set(this.workspaceKey(ownerId, workspaceId), updated);
    return updated;
  }

  async deleteByOwner(ownerId: string, workspaceId: string): Promise<boolean> {
    const key = this.workspaceKey(ownerId, workspaceId);
    if (!this.workspaces.has(key)) return false;
    this.workspaces.delete(key);
    const runPrefix = `${ownerId}::${workspaceId}::`;
    for (const rKey of Array.from(this.runs.keys())) {
      if (rKey.startsWith(runPrefix)) {
        this.runs.delete(rKey);
      }
    }
    return true;
  }

  async saveRun(ownerId: string, run: RunRecord): Promise<RunRecord> {
    const owned = await this.getByOwner(ownerId, run.workspaceId);
    if (!owned) {
      throw new Error('Workspace not found or access denied.');
    }
    const safeRun: RunRecord = { ...run, ownerId };
    this.runs.set(this.runKey(ownerId, run.workspaceId, run.id), safeRun);
    return safeRun;
  }

  async getRun(ownerId: string, workspaceId: string, runId: string): Promise<RunRecord | null> {
    const found = this.runs.get(this.runKey(ownerId, workspaceId, runId));
    if (!found || found.ownerId !== ownerId) return null;
    return found;
  }

  async getLatestRun(ownerId: string, workspaceId: string): Promise<RunRecord | null> {
    const ws = await this.getByOwner(ownerId, workspaceId);
    if (!ws || !ws.latestRunId) return null;
    return this.getRun(ownerId, workspaceId, ws.latestRunId);
  }
}

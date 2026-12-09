import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  SCHEMA_VERSION,
  type BlueprintDossier,
  type ProjectBrief,
  type RunRecord,
  type StageSummary,
  type WorkspaceRecord,
  type WorkspaceStatus,
} from '../../shared/schemas';
import { db, handleFirestoreError, OperationType } from './firebase';

function makeSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${random}`;
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function truncate(value: string, maxLen: number): string {
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

/**
 * Strips undefined values recursively before writing to Firestore.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Timestamp)) {
    const record: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        record[k] = stripUndefined(v);
      }
    }
    return record as T;
  }
  return value;
}

export async function listUserWorkspaces(uid: string): Promise<WorkspaceRecord[]> {
  if (!db || !uid) return [];
  const colPath = `users/${uid}/workspaces`;
  try {
    const q = query(
      collection(db, colPath),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || uid),
        schemaVersion: Number(data.schemaVersion || SCHEMA_VERSION),
        title: String(data.title || 'Untitled Workspace'),
        track: data.track,
        status: data.status as WorkspaceStatus,
        brief: data.brief as ProjectBrief,
        latestRunId: typeof data.latestRunId === 'string' ? data.latestRunId : undefined,
        latestSummary: typeof data.latestSummary === 'string' ? data.latestSummary : undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function createUserWorkspace(
  uid: string,
  brief: ProjectBrief
): Promise<WorkspaceRecord> {
  if (!db) {
    throw new Error('Firestore is not configured.');
  }
  const id = makeSafeId('ws');
  const docPath = `users/${uid}/workspaces/${id}`;
  const cleanBrief = stripUndefined(brief);

  try {
    await setDoc(doc(db, docPath), {
      id,
      ownerId: uid,
      schemaVersion: SCHEMA_VERSION,
      title: truncate(brief.title.trim(), 140),
      track: brief.track,
      status: 'draft',
      brief: cleanBrief,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  const now = new Date().toISOString();
  return {
    id,
    ownerId: uid,
    schemaVersion: SCHEMA_VERSION,
    title: truncate(brief.title.trim(), 140),
    track: brief.track,
    status: 'draft',
    brief: cleanBrief,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateUserWorkspaceBrief(
  uid: string,
  workspaceId: string,
  brief: ProjectBrief
): Promise<void> {
  if (!db) return;
  const docPath = `users/${uid}/workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, docPath), {
      title: truncate(brief.title.trim(), 140),
      track: brief.track,
      brief: stripUndefined(brief),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updateUserWorkspaceStatus(
  uid: string,
  workspaceId: string,
  patch: { status: WorkspaceStatus; latestRunId?: string; latestSummary?: string }
): Promise<void> {
  if (!db) return;
  const docPath = `users/${uid}/workspaces/${workspaceId}`;
  const updatePayload: Record<string, unknown> = {
    status: patch.status,
    updatedAt: serverTimestamp(),
  };
  if (patch.latestRunId) {
    updatePayload.latestRunId = truncate(patch.latestRunId, 128);
  }
  if (patch.latestSummary) {
    updatePayload.latestSummary = truncate(patch.latestSummary, 600);
  }
  try {
    await updateDoc(doc(db, docPath), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function saveCompletedUserRun(
  uid: string,
  workspaceId: string,
  params: {
    runId: string;
    durationMs: number;
    stageSummaries: StageSummary[];
    dossier: BlueprintDossier;
  }
): Promise<void> {
  if (!db) return;
  const runId = truncate(params.runId, 128);
  const runPath = `users/${uid}/workspaces/${workspaceId}/runs/${runId}`;

  try {
    await setDoc(doc(db, runPath), {
      id: runId,
      workspaceId,
      ownerId: uid,
      schemaVersion: SCHEMA_VERSION,
      status: 'completed',
      modelUsed: truncate(params.dossier.modelUsed, 100),
      searchQueriesExecuted: params.dossier.searchStats.executedQueries,
      durationMs: Math.max(0, Math.round(params.durationMs)),
      stageSummaries: stripUndefined(params.stageSummaries.slice(0, 16)),
      dossier: stripUndefined(params.dossier),
      createdAt: serverTimestamp(),
      completedAt: serverTimestamp(),
    });

    await updateUserWorkspaceStatus(uid, workspaceId, {
      status: 'completed',
      latestRunId: runId,
      latestSummary: truncate(params.dossier.problemBrief.summary, 600),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, runPath);
  }
}

export async function loadUserWorkspaceRun(
  uid: string,
  workspaceId: string,
  runId: string
): Promise<RunRecord | null> {
  if (!db) return null;
  const runPath = `users/${uid}/workspaces/${workspaceId}/runs/${runId}`;
  try {
    const snap = await getDoc(doc(db, runPath));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: String(data.id || snap.id),
      workspaceId: String(data.workspaceId || workspaceId),
      ownerId: String(data.ownerId || uid),
      schemaVersion: Number(data.schemaVersion || SCHEMA_VERSION),
      status: data.status,
      modelUsed: String(data.modelUsed || ''),
      searchQueriesExecuted: Number(data.searchQueriesExecuted || 0),
      durationMs: Number(data.durationMs || 0),
      stageSummaries: (data.stageSummaries || []) as StageSummary[],
      dossier: data.dossier as BlueprintDossier | undefined,
      errorMessage: typeof data.errorMessage === 'string' ? data.errorMessage : undefined,
      createdAt: toIsoString(data.createdAt),
      completedAt: data.completedAt ? toIsoString(data.completedAt) : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, runPath);
  }
}

export async function deleteUserWorkspace(uid: string, workspaceId: string): Promise<void> {
  if (!db) return;
  const runsPath = `users/${uid}/workspaces/${workspaceId}/runs`;
  const wsPath = `users/${uid}/workspaces/${workspaceId}`;
  try {
    const runsSnap = await getDocs(
      query(collection(db, runsPath), where('ownerId', '==', uid), limit(25))
    );
    for (const runDoc of runsSnap.docs) {
      await deleteDoc(runDoc.ref);
    }
    await deleteDoc(doc(db, wsPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, wsPath);
  }
}

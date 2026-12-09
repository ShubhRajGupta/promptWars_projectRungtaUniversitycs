import type { Express, RequestHandler } from 'express';
import {
  CreateWorkspaceRequestSchema,
  ID_REGEX,
  SCHEMA_VERSION,
  UpdateWorkspaceRequestSchema,
  type WorkspaceRecord,
} from '../../../shared/schemas.js';
import type { AppConfig } from '../../core/config.js';
import { logStructured } from '../../core/logging.js';
import { extractSafeErrorMessage } from '../../core/security.js';
import type { AgentProvider } from '../../providers/types.js';
import { runBuildPilotWorkflow } from '../../agent/orchestrator.js';
import { buildSubmissionZipBuffer } from '../../services/artifactService.js';
import type { WorkspaceRepository } from '../../repositories/workspaceRepository.js';
import { sendError, writeSseEvent, type AuthenticatedRequest } from '../middleware.js';

const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const IDEMPOTENCY_KEY_REGEX = /^[a-zA-Z0-9._:-]{1,128}$/;

interface WorkspaceRoutesOptions {
  config: AppConfig;
  provider: AgentProvider;
  repository: WorkspaceRepository;
  requireAuth: RequestHandler;
  runRateLimiter: { check: (key: string) => { allowed: boolean; retryAfterSec: number } };
  secretsToRedact: string[];
}

export function registerWorkspaceRoutes(app: Express, opts: WorkspaceRoutesOptions): void {
  const { config, provider, repository, requireAuth, runRateLimiter, secretsToRedact } = opts;
  const idempotencyCache = new Map<string, { expiresAt: number; workspace: WorkspaceRecord }>();

  app.get('/api/v1/workspaces', requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const workspaces = await repository.listByOwner(authReq.identity!.uid);
    res.status(200).json({ workspaces });
  });

  app.post('/api/v1/workspaces', requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = CreateWorkspaceRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid workspace brief payload.',
        authReq.requestId
      );
      return;
    }

    const rawIdemKey = req.headers['idempotency-key'];
    const idemKey =
      typeof rawIdemKey === 'string' && IDEMPOTENCY_KEY_REGEX.test(rawIdemKey.trim())
        ? `${authReq.identity!.uid}::${rawIdemKey.trim()}`
        : null;

    if (idemKey) {
      const cached = idempotencyCache.get(idemKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.setHeader('Idempotency-Replayed', 'true');
        res.status(200).json({ workspace: cached.workspace, replayed: true });
        return;
      }
    }

    const workspace = await repository.create(authReq.identity!.uid, parsed.data.brief);
    if (idemKey) {
      if (idempotencyCache.size > 500) {
        const now = Date.now();
        for (const [k, v] of idempotencyCache.entries()) {
          if (v.expiresAt <= now) idempotencyCache.delete(k);
        }
      }
      idempotencyCache.set(idemKey, { expiresAt: Date.now() + IDEMPOTENCY_TTL_MS, workspace });
    }
    res.status(201).json({ workspace });
  });

  app.get('/api/v1/workspaces/:workspaceId', requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const workspaceId = String(req.params.workspaceId || '');
    if (!ID_REGEX.test(workspaceId)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid workspace identifier.', authReq.requestId);
      return;
    }
    const workspace = await repository.getByOwner(authReq.identity!.uid, workspaceId);
    if (!workspace) {
      sendError(res, 404, 'NOT_FOUND', 'Workspace not found.', authReq.requestId);
      return;
    }
    const latestRun = await repository.getLatestRun(authReq.identity!.uid, workspaceId);
    res.status(200).json({ workspace, latestRun });
  });

  app.patch('/api/v1/workspaces/:workspaceId', requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const workspaceId = String(req.params.workspaceId || '');
    if (!ID_REGEX.test(workspaceId)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid workspace identifier.', authReq.requestId);
      return;
    }
    const parsed = UpdateWorkspaceRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid workspace update payload.',
        authReq.requestId
      );
      return;
    }
    const updated = await repository.updateBrief(
      authReq.identity!.uid,
      workspaceId,
      parsed.data.brief
    );
    if (!updated) {
      sendError(res, 404, 'NOT_FOUND', 'Workspace not found.', authReq.requestId);
      return;
    }
    res.status(200).json({ workspace: updated });
  });

  app.delete('/api/v1/workspaces/:workspaceId', requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const workspaceId = String(req.params.workspaceId || '');
    if (!ID_REGEX.test(workspaceId)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid workspace identifier.', authReq.requestId);
      return;
    }
    const deleted = await repository.deleteByOwner(authReq.identity!.uid, workspaceId);
    if (!deleted) {
      sendError(res, 404, 'NOT_FOUND', 'Workspace not found.', authReq.requestId);
      return;
    }
    res.status(200).json({ deleted: true, workspaceId });
  });

  app.post('/api/v1/workspaces/:workspaceId/runs', requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const workspaceId = String(req.params.workspaceId || '');
    if (!ID_REGEX.test(workspaceId)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid workspace identifier.', authReq.requestId);
      return;
    }
    const owned = await repository.getByOwner(authReq.identity!.uid, workspaceId);
    if (!owned) {
      sendError(res, 404, 'NOT_FOUND', 'Workspace not found.', authReq.requestId);
      return;
    }

    const limitCheck = runRateLimiter.check(authReq.identity!.uid);
    if (!limitCheck.allowed) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
      sendError(
        res,
        429,
        'RATE_LIMITED',
        `Rate limit exceeded. Try again in ${limitCheck.retryAfterSec}s.`,
        authReq.requestId
      );
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const controller = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) {
        controller.abort(new Error('Client closed stream.'));
      }
    });

    await repository.updateStatus(authReq.identity!.uid, workspaceId, { status: 'running' });

    try {
      const result = await runBuildPilotWorkflow({
        brief: owned.brief,
        workspaceId,
        requestId: authReq.requestId,
        config,
        provider,
        signal: controller.signal,
        onEvent: (event) => {
          if (!res.writableEnded) {
            writeSseEvent(res, event);
          }
        },
      });

      const now = new Date().toISOString();
      await repository.saveRun(authReq.identity!.uid, {
        id: result.runId,
        workspaceId,
        ownerId: authReq.identity!.uid,
        schemaVersion: SCHEMA_VERSION,
        status: 'completed',
        modelUsed: result.dossier.modelUsed,
        searchQueriesExecuted: result.dossier.searchStats.executedQueries,
        durationMs: result.durationMs,
        stageSummaries: result.stageSummaries,
        dossier: result.dossier,
        createdAt: now,
        completedAt: now,
      });

      await repository.updateStatus(authReq.identity!.uid, workspaceId, {
        status: 'completed',
        latestRunId: result.runId,
        latestSummary: result.dossier.problemBrief.summary.slice(0, 500),
      });
    } catch (error) {
      const safeMessage = extractSafeErrorMessage(error, secretsToRedact);
      const cancelled = controller.signal.aborted;
      await repository.updateStatus(authReq.identity!.uid, workspaceId, {
        status: cancelled ? 'cancelled' : 'failed',
      });
      logStructured(
        'error',
        `Workspace run failed: ${safeMessage}`,
        { requestId: authReq.requestId, workspaceId },
        secretsToRedact
      );

      if (!res.writableEnded) {
        writeSseEvent(res, {
          type: 'run_error',
          code: cancelled ? 'RUN_CANCELLED' : 'RUN_FAILED',
          message: safeMessage,
          retryable: !cancelled,
          timestamp: new Date().toISOString(),
        });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.get('/api/v1/workspaces/:workspaceId/runs/:runId', requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const workspaceId = String(req.params.workspaceId || '');
    const runId = String(req.params.runId || '');
    if (!ID_REGEX.test(workspaceId) || !ID_REGEX.test(runId)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid identifier.', authReq.requestId);
      return;
    }
    const run = await repository.getRun(authReq.identity!.uid, workspaceId, runId);
    if (!run) {
      sendError(res, 404, 'NOT_FOUND', 'Run not found.', authReq.requestId);
      return;
    }
    res.status(200).json({ run });
  });

  app.get('/api/v1/workspaces/:workspaceId/export', requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const workspaceId = String(req.params.workspaceId || '');
    if (!ID_REGEX.test(workspaceId)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid workspace identifier.', authReq.requestId);
      return;
    }
    const workspace = await repository.getByOwner(authReq.identity!.uid, workspaceId);
    if (!workspace) {
      sendError(res, 404, 'NOT_FOUND', 'Workspace not found.', authReq.requestId);
      return;
    }
    const latestRun = await repository.getLatestRun(authReq.identity!.uid, workspaceId);
    if (!latestRun?.dossier?.artifacts?.length) {
      sendError(
        res,
        409,
        'NO_ARTIFACTS',
        'Run the agent workflow before exporting the submission pack.',
        authReq.requestId
      );
      return;
    }

    try {
      const zip = await buildSubmissionZipBuffer(workspace.title, latestRun.dossier.artifacts);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${zip.filename}"`);
      res.status(200).send(zip.buffer);
    } catch (error) {
      sendError(
        res,
        400,
        'EXPORT_FAILED',
        extractSafeErrorMessage(error, secretsToRedact),
        authReq.requestId
      );
    }
  });
}

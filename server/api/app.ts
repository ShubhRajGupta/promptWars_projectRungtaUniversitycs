import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  CreateWorkspaceRequestSchema,
  ExportPackRequestSchema,
  ID_REGEX,
  SCHEMA_VERSION,
  StartRunRequestSchema,
  UpdateWorkspaceRequestSchema,
  type StreamEvent,
  type WorkspaceRecord,
} from '../../shared/schemas.js';
import { inspectSubmissionHygiene } from '../../shared/hygieneChecker.js';
import {
  DEMO_DOSSIER,
  DEMO_STAGE_SUMMARIES,
  DEMO_WORKSPACE,
} from '../../shared/demoFixture.js';
import { validateProviderReady, type AppConfig } from '../core/config.js';
import { logStructured } from '../core/logging.js';
import {
  createRateLimiter,
  extractSafeErrorMessage,
  type TokenVerifier,
  type VerifiedIdentity,
} from '../core/security.js';
import type { AgentProvider } from '../providers/types.js';
import { runBuildPilotWorkflow } from '../agent/orchestrator.js';
import { buildSubmissionZipBuffer } from '../services/artifactService.js';
import type { WorkspaceRepository } from '../repositories/workspaceRepository.js';

const HygieneCheckRequestSchema = z.object({
  readmeText: z.string().max(60_000),
  hasEnvExample: z.boolean().default(true),
  hasOfflineTests: z.boolean().default(true),
  singleBranchConfirmed: z.boolean().default(true),
  underTenMbConfirmed: z.boolean().default(true),
});

const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const IDEMPOTENCY_KEY_REGEX = /^[a-zA-Z0-9._:-]{1,128}$/;

export interface ApiAppDependencies {
  config: AppConfig;
  provider: AgentProvider;
  tokenVerifier: TokenVerifier;
  repository: WorkspaceRepository;
}

interface AuthenticatedRequest extends Request {
  requestId: string;
  identity?: VerifiedIdentity;
}

function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  requestId: string
): void {
  res.status(statusCode).json({
    error: {
      code,
      message,
      requestId,
    },
  });
}

function writeSseEvent(res: Response, event: StreamEvent): void {
  res.write(`event: ${event.type}\n`);
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

/**
 * Creates the versioned /api/v1 Express application with strict validation,
 * Firebase Bearer token verification, per-user rate limiting, SSE streaming,
 * owner-scoped workspace CRUD, and ZIP export.
 */
export function createApiApp(deps: ApiAppDependencies): express.Express {
  const { config, provider, tokenVerifier, repository } = deps;
  const app = express();
  const runRateLimiter = createRateLimiter({
    maxRequests: config.rateLimitPerMin,
    windowMs: 60_000,
  });
  const idempotencyCache = new Map<string, { expiresAt: number; workspace: WorkspaceRecord }>();

  const secretsToRedact = config.geminiApiKey ? [config.geminiApiKey] : [];

  app.disable('x-powered-by');

  // Attach request ID and security headers
  app.use((req, res, next) => {
    const authReq = req as AuthenticatedRequest;
    authReq.requestId = crypto.randomUUID().slice(0, 12);
    res.setHeader('X-Request-Id', authReq.requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    // Restricted local development CORS only (production is same-origin)
    const origin = req.headers.origin;
    if (origin && config.appEnv === 'development' && config.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Strict Content-Type enforcement for JSON body mutations
  app.use('/api/v1', (req, res, next) => {
    if (['POST', 'PATCH', 'PUT'].includes(req.method)) {
      const contentType = req.headers['content-type'] || '';
      if (!contentType.toLowerCase().includes('application/json')) {
        sendError(
          res,
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Content-Type must be application/json.',
          (req as AuthenticatedRequest).requestId
        );
        return;
      }
    }
    next();
  });

  // Bounded JSON body parser
  app.use('/api/v1', express.json({ limit: '512kb' }));

  // Auth middleware helper: strictly requires valid Bearer token
  const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as AuthenticatedRequest;
    const identity = await tokenVerifier(req.headers.authorization);
    if (!identity) {
      sendError(
        res,
        401,
        'UNAUTHORIZED',
        'Valid Firebase Bearer ID token is required.',
        authReq.requestId
      );
      return;
    }
    authReq.identity = identity;
    next();
  };

  // Optional auth helper for live stream when AUTH_REQUIRED=false (preview convenience)
  const resolveStreamIdentity = async (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as AuthenticatedRequest;
    const verified = await tokenVerifier(req.headers.authorization);
    if (verified) {
      authReq.identity = verified;
      next();
      return;
    }
    if (config.authRequired) {
      sendError(
        res,
        401,
        'UNAUTHORIZED',
        'Sign in with Google to run live Gemini generation.',
        authReq.requestId
      );
      return;
    }
    // Unauthenticated live run rate-limited by remote IP when AUTH_REQUIRED=false
    authReq.identity = {
      uid: `guest-${crypto.createHash('sha256').update(req.ip || 'local').digest('hex').slice(0, 12)}`,
      emailVerified: false,
      isGuest: true,
    };
    next();
  };

  // 1. Lightweight liveness, readiness, and capability endpoints (zero secret leakage)
  const handleHealth = (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'buildpilot',
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/healthz', handleHealth);
  app.get('/api/v1/health', handleHealth);

  app.get('/readyz', (_req, res) => {
    const providerStatus = validateProviderReady(config);
    res.status(200).json({
      status: 'ready',
      service: 'buildpilot',
      schemaVersion: SCHEMA_VERSION,
      liveProviderReady: provider.isDemoOrFake || providerStatus.ok,
      demoModeAvailable: true,
      submissionFreeze: config.submissionFreeze,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/features', (_req, res) => {
    res.status(200).json({
      submissionFreeze: config.submissionFreeze,
      features: config.features,
      schemaVersion: SCHEMA_VERSION,
    });
  });

  app.post('/api/v1/hygiene-check', (req, res) => {
    const authReq = req as AuthenticatedRequest;
    if (!config.features.enableRepoHygieneChecker) {
      sendError(
        res,
        403,
        'FEATURE_DISABLED',
        'Repository hygiene checker is disabled by runtime configuration or SUBMISSION_FREEZE.',
        authReq.requestId
      );
      return;
    }
    const parsed = HygieneCheckRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid hygiene check payload.',
        authReq.requestId
      );
      return;
    }
    const report = inspectSubmissionHygiene(parsed.data);
    res.status(200).json({ report });
  });

  // 2. Clearly-labeled fixture Demo Workspace endpoint (no credentials required)
  app.get('/api/v1/demo', (_req, res) => {
    res.status(200).json({
      isDemoFixture: true,
      notice:
        'Demo Workspace uses bundled static fixture data for judge convenience and does not execute live web search.',
      workspace: DEMO_WORKSPACE,
      dossier: DEMO_DOSSIER,
      stageSummaries: DEMO_STAGE_SUMMARIES,
    });
  });

  // 3. Owner-scoped Workspace CRUD endpoints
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

  // 4. Streaming 13-stage run endpoint (owner-scoped workspace run)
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
      logStructured('error', `Workspace run failed: ${safeMessage}`, {
        requestId: authReq.requestId,
        workspaceId,
      }, secretsToRedact);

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

  // 5. Direct SSE run stream for client-Firestore persisted workspaces
  app.post('/api/v1/runs/stream', resolveStreamIdentity, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = StartRunRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid project brief payload.',
        authReq.requestId
      );
      return;
    }

    const rateKey = authReq.identity!.uid;
    const limitCheck = runRateLimiter.check(rateKey);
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
        controller.abort(new Error('Client disconnected.'));
      }
    });

    const workspaceId = parsed.data.workspaceId || `ws-live-${crypto.randomUUID().slice(0, 8)}`;

    try {
      await runBuildPilotWorkflow({
        brief: parsed.data.brief,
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
    } catch (error) {
      const safeMessage = extractSafeErrorMessage(error, secretsToRedact);
      const cancelled = controller.signal.aborted;
      logStructured('error', `Stream run error: ${safeMessage}`, {
        requestId: authReq.requestId,
        workspaceId,
      }, secretsToRedact);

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

  // 6. ZIP Export endpoints (owner-scoped GET + validated payload POST for client-Firestore/Demo Mode)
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

  app.post('/api/v1/export', async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = ExportPackRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid export artifact payload.',
        authReq.requestId
      );
      return;
    }

    try {
      const zip = await buildSubmissionZipBuffer(
        parsed.data.workspaceTitle,
        parsed.data.artifacts
      );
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

  // Safe JSON parse / payload-too-large / unexpected error handler
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const authReq = req as AuthenticatedRequest;
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;

    if (status === 413) {
      sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds maximum allowed size.', authReq.requestId || 'unknown');
      return;
    }
    if (status === 400) {
      sendError(res, 400, 'BAD_JSON', 'Malformed JSON request body.', authReq.requestId || 'unknown');
      return;
    }

    const safeMessage = extractSafeErrorMessage(err, secretsToRedact);
    logStructured('error', `Unhandled server error: ${safeMessage}`, {
      requestId: authReq.requestId,
      statusCode: 500,
    }, secretsToRedact);
    sendError(
      res,
      500,
      'INTERNAL_ERROR',
      'An unexpected server error occurred. Please retry.',
      authReq.requestId || 'unknown'
    );
  });

  return app;
}

import crypto from 'node:crypto';
import type { Express, RequestHandler } from 'express';
import {
  ExportPackRequestSchema,
  StartRunRequestSchema,
} from '../../../shared/schemas.js';
import type { AppConfig } from '../../core/config.js';
import { logStructured } from '../../core/logging.js';
import { extractSafeErrorMessage } from '../../core/security.js';
import type { AgentProvider } from '../../providers/types.js';
import { runBuildPilotWorkflow } from '../../agent/orchestrator.js';
import { buildSubmissionZipBuffer } from '../../services/artifactService.js';
import { sendError, writeSseEvent, type AuthenticatedRequest } from '../middleware.js';

interface StreamAndExportRoutesOptions {
  config: AppConfig;
  provider: AgentProvider;
  resolveStreamIdentity: RequestHandler;
  runRateLimiter: { check: (key: string) => { allowed: boolean; retryAfterSec: number } };
  secretsToRedact: string[];
}

export function registerStreamAndExportRoutes(
  app: Express,
  opts: StreamAndExportRoutesOptions
): void {
  const { config, provider, resolveStreamIdentity, runRateLimiter, secretsToRedact } = opts;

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
    const keepaliveTimer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 8_000);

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
      logStructured(
        'error',
        `Stream run error: ${safeMessage}`,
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
      clearInterval(keepaliveTimer);
      if (!res.writableEnded) {
        res.end();
      }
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
}

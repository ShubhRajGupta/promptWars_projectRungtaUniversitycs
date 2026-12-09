import type { Express, Request, Response } from 'express';
import { z } from 'zod';
import { SCHEMA_VERSION } from '../../../shared/schemas.js';
import { inspectSubmissionHygiene } from '../../../shared/hygieneChecker.js';
import {
  DEMO_DOSSIER,
  DEMO_STAGE_SUMMARIES,
  DEMO_WORKSPACE,
} from '../../../shared/demoFixture.js';
import { validateProviderReady, type AppConfig } from '../../core/config.js';
import type { AgentProvider } from '../../providers/types.js';
import { sendError, type AuthenticatedRequest } from '../middleware.js';

const HygieneCheckRequestSchema = z.object({
  readmeText: z.string().max(60_000),
  hasEnvExample: z.boolean().default(true),
  hasOfflineTests: z.boolean().default(true),
  singleBranchConfirmed: z.boolean().default(true),
  underTenMbConfirmed: z.boolean().default(true),
});

export function registerSystemRoutes(
  app: Express,
  config: AppConfig,
  provider: AgentProvider
): void {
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
}

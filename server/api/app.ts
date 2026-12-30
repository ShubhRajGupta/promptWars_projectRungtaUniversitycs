import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createRateLimiter } from '../core/security.js';
import {
  createApiErrorHandler,
  createAuthMiddlewares,
  createSecurityAndCorsMiddleware,
  enforceJsonContentType,
  type ApiAppDependencies,
} from './middleware.js';
import { registerSystemRoutes } from './routes/systemRoutes.js';
import { registerWorkspaceRoutes } from './routes/workspaceRoutes.js';
import { registerStreamAndExportRoutes } from './routes/streamAndExportRoutes.js';

export type { ApiAppDependencies } from './middleware.js';

/**
 * Mounts compiled static assets and an Express 5-compatible SPA fallback handler
 * (avoids path-to-regexp v8 bare '*' wildcard syntax errors).
 */
export function mountProductionStaticAssets(app: express.Express, distDir: string): boolean {
  if (!fs.existsSync(distDir)) {
    return false;
  }
  const indexHtmlPath = path.join(distDir, 'index.html');
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(indexHtmlPath);
  });
  return true;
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
  const secretsToRedact = config.geminiApiKey ? [config.geminiApiKey] : [];

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(createSecurityAndCorsMiddleware(config));
  app.use('/api/v1', enforceJsonContentType);
  app.use('/api/v1', express.json({ limit: '512kb' }));

  const { requireAuth, resolveStreamIdentity } = createAuthMiddlewares(config, tokenVerifier);

  registerSystemRoutes(app, config, provider);
  registerWorkspaceRoutes(app, {
    config,
    provider,
    repository,
    requireAuth,
    runRateLimiter,
    secretsToRedact,
  });
  registerStreamAndExportRoutes(app, {
    config,
    provider,
    resolveStreamIdentity,
    runRateLimiter,
    secretsToRedact,
  });

  app.use(createApiErrorHandler(secretsToRedact));

  return app;
}

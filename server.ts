import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './server/core/config.js';
import { logStructured } from './server/core/logging.js';
import { createFirebaseTokenVerifier } from './server/core/security.js';
import { GeminiAgentProvider } from './server/providers/geminiProvider.js';
import { InMemoryWorkspaceRepository } from './server/repositories/workspaceRepository.js';
import { createApiApp, mountProductionStaticAssets } from './server/api/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer(): Promise<void> {
  const config = loadConfig(process.env);
  const provider = new GeminiAgentProvider(config);
  const tokenVerifier = createFirebaseTokenVerifier(config);
  const repository = new InMemoryWorkspaceRepository();

  const app = createApiApp({
    config,
    provider,
    tokenVerifier,
    repository,
  });

  if (config.appEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    mountProductionStaticAssets(app, path.resolve(__dirname, 'dist'));
  }

  app.listen(config.port, '0.0.0.0', () => {
    logStructured('info', `BuildPilot server listening on port ${config.port} (${config.appEnv})`, {
      statusCode: 200,
    });
  });
}

startServer().catch((error) => {
  logStructured('error', `Fatal startup error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});

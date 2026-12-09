// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { createApiApp, mountProductionStaticAssets } from '../../server/api/app.js';
import { loadConfig } from '../../server/core/config.js';
import type { TokenVerifier } from '../../server/core/security.js';
import { FakeAgentProvider } from '../../server/providers/fakeProvider.js';
import { InMemoryWorkspaceRepository } from '../../server/repositories/workspaceRepository.js';
import { SAMPLE_BRIEF_PRESETS } from '../../shared/demoFixture.js';

function createMockTokenVerifier(): TokenVerifier {
  const tokenMap: Record<string, { uid: string; email: string }> = {
    'Bearer token-user-a': { uid: 'uid-user-a', email: 'alice@example.com' },
    'Bearer token-user-b': { uid: 'uid-user-b', email: 'bob@example.com' },
  };
  return async (authHeader) => {
    if (!authHeader) return null;
    const match = tokenMap[authHeader];
    if (!match) return null;
    return {
      uid: match.uid,
      email: match.email,
      emailVerified: true,
      isGuest: false,
    };
  };
}

function buildTestApp(options?: {
  failOnStage?: string;
  rateLimitPerMin?: number;
  submissionFreeze?: boolean;
}) {
  const config = loadConfig({
    NODE_ENV: 'test',
    GEMINI_API_KEY: 'AIzaSyFakeSecretValueForRedactionTest12345',
    BUILDPILOT_RATE_LIMIT_PER_MIN: String(options?.rateLimitPerMin ?? 20),
    AUTH_REQUIRED: 'true',
    SUBMISSION_FREEZE: options?.submissionFreeze ? 'true' : 'false',
  });
  const provider = new FakeAgentProvider({ failOnStage: options?.failOnStage });
  const repository = new InMemoryWorkspaceRepository();
  const tokenVerifier = createMockTokenVerifier();

  return createApiApp({ config, provider, tokenVerifier, repository });
}

describe('BuildPilot /api/v1 integration suite', () => {
  const sampleBrief = SAMPLE_BRIEF_PRESETS[0].brief;

  it('serves GET /api/v1/health without leaking secrets or config', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(JSON.stringify(res.body)).not.toContain('AIzaSy');
    expect(res.body.geminiApiKey).toBeUndefined();
  });

  it('serves GET /api/v1/demo with explicit fixture disclosure', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/api/v1/demo');
    expect(res.status).toBe(200);
    expect(res.body.isDemoFixture).toBe(true);
    expect(res.body.dossier.artifacts).toHaveLength(7);
  });

  it('rejects unauthenticated requests to protected workspace endpoints with 401', async () => {
    const app = buildTestApp();
    const listRes = await request(app).get('/api/v1/workspaces');
    expect(listRes.status).toBe(401);
    expect(listRes.body.error.code).toBe('UNAUTHORIZED');

    const createRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Content-Type', 'application/json')
      .send({ brief: sampleBrief });
    expect(createRes.status).toBe(401);
  });

  it('enforces strict cross-user ownership: User B cannot read, update, run, export, or delete User A workspace', async () => {
    const app = buildTestApp();

    // User A creates a workspace
    const created = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'application/json')
      .send({ brief: sampleBrief });
    expect(created.status).toBe(201);
    const workspaceId: string = created.body.workspace.id;
    expect(created.body.workspace.ownerId).toBe('uid-user-a');

    // User B tries every operation on User A's workspace
    const bList = await request(app)
      .get('/api/v1/workspaces')
      .set('Authorization', 'Bearer token-user-b');
    expect(bList.status).toBe(200);
    expect(bList.body.workspaces).toHaveLength(0);

    const bGet = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', 'Bearer token-user-b');
    expect(bGet.status).toBe(404);

    const bPatch = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', 'Bearer token-user-b')
      .set('Content-Type', 'application/json')
      .send({ brief: { ...sampleBrief, title: 'Hijacked Title' } });
    expect(bPatch.status).toBe(404);

    const bRun = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/runs`)
      .set('Authorization', 'Bearer token-user-b')
      .set('Content-Type', 'application/json')
      .send({});
    expect(bRun.status).toBe(404);

    const bExport = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/export`)
      .set('Authorization', 'Bearer token-user-b');
    expect(bExport.status).toBe(404);

    const bDelete = await request(app)
      .delete(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', 'Bearer token-user-b');
    expect(bDelete.status).toBe(404);

    // Confirm User A's workspace is untouched
    const aGet = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', 'Bearer token-user-a');
    expect(aGet.status).toBe(200);
    expect(aGet.body.workspace.title).toBe(sampleBrief.title);
  });

  it('streams SSE events end-to-end and exports a valid 7-file ZIP archive', async () => {
    const app = buildTestApp();
    const created = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'application/json')
      .send({ brief: sampleBrief });
    const workspaceId: string = created.body.workspace.id;

    const runRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/runs`)
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'application/json')
      .send({});

    expect(runRes.status).toBe(200);
    expect(runRes.headers['content-type']).toContain('text/event-stream');
    expect(runRes.text).toContain('event: run_started');
    expect(runRes.text).toContain('event: evidence_found');
    expect(runRes.text).toContain('event: run_completed');

    const zipRes = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/export`)
      .set('Authorization', 'Bearer token-user-a')
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(zipRes.status).toBe(200);
    expect(zipRes.headers['content-type']).toContain('application/zip');

    const zip = await JSZip.loadAsync(zipRes.body as Buffer);
    const mdFiles = Object.keys(zip.files).filter((name) => name.endsWith('.md'));
    expect(mdFiles).toHaveLength(7);
  });

  it('handles provider failure gracefully over SSE without leaking secrets', async () => {
    const app = buildTestApp({ failOnStage: 'decompose_requirements' });
    const res = await request(app)
      .post('/api/v1/runs/stream')
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'application/json')
      .send({ brief: sampleBrief });

    expect(res.status).toBe(200);
    expect(res.text).toContain('event: run_error');
    expect(res.text).not.toContain('AIzaSy');
  });

  it('rejects unsupported content types (415) and enforces per-user rate limits (429)', async () => {
    const app = buildTestApp({ rateLimitPerMin: 1 });

    const badType = await request(app)
      .post('/api/v1/runs/stream')
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'text/plain')
      .send('not json');
    expect(badType.status).toBe(415);

    const first = await request(app)
      .post('/api/v1/runs/stream')
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'application/json')
      .send({ brief: sampleBrief });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post('/api/v1/runs/stream')
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'application/json')
      .send({ brief: sampleBrief });
    expect(second.status).toBe(429);
    expect(second.headers['retry-after']).toBeDefined();
  });

  it('serves /healthz, /readyz, /api/v1/features and enforces Idempotency-Key deduplication', async () => {
    const app = buildTestApp();

    const healthz = await request(app).get('/healthz');
    expect(healthz.status).toBe(200);
    expect(healthz.body.status).toBe('ok');

    const readyz = await request(app).get('/readyz');
    expect(readyz.status).toBe(200);
    expect(readyz.body.status).toBe('ready');
    expect(readyz.body.demoModeAvailable).toBe(true);
    expect(JSON.stringify(readyz.body)).not.toContain('AIzaSy');

    const features = await request(app).get('/api/v1/features');
    expect(features.status).toBe(200);
    expect(features.body.submissionFreeze).toBe(false);

    const firstCreate = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'application/json')
      .set('Idempotency-Key', 'idem-ws-001')
      .send({ brief: sampleBrief });
    expect(firstCreate.status).toBe(201);

    const replayCreate = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', 'Bearer token-user-a')
      .set('Content-Type', 'application/json')
      .set('Idempotency-Key', 'idem-ws-001')
      .send({ brief: sampleBrief });
    expect(replayCreate.status).toBe(200);
    expect(replayCreate.body.replayed).toBe(true);
    expect(replayCreate.body.workspace.id).toBe(firstCreate.body.workspace.id);

    const listRes = await request(app)
      .get('/api/v1/workspaces')
      .set('Authorization', 'Bearer token-user-a');
    expect(listRes.body.workspaces).toHaveLength(1);
  });

  it('enforces SUBMISSION_FREEZE by disabling experimental hygiene-check endpoint while keeping core endpoints live', async () => {
    const activeApp = buildTestApp({ submissionFreeze: false });
    const okRes = await request(activeApp)
      .post('/api/v1/hygiene-check')
      .set('Content-Type', 'application/json')
      .send({ readmeText: '# Demo\nProblem Setup Architecture Limitations' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.report.label).toContain('Not an Official Judging Score');

    const frozenApp = buildTestApp({ submissionFreeze: true });
    const frozenRes = await request(frozenApp)
      .post('/api/v1/hygiene-check')
      .set('Content-Type', 'application/json')
      .send({ readmeText: '# Demo' });
    expect(frozenRes.status).toBe(403);
    expect(frozenRes.body.error.code).toBe('FEATURE_DISABLED');

    const frozenDemo = await request(frozenApp).get('/api/v1/demo');
    expect(frozenDemo.status).toBe(200);
  });

  it('mounts production static assets and SPA fallback cleanly under Express 5 without intercepting API routes', async () => {
    const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), 'buildpilot-dist-'));
    try {
      fs.writeFileSync(path.join(tempDist, 'index.html'), '<!doctype html><html><body>BuildPilot SPA</body></html>');
      fs.writeFileSync(path.join(tempDist, 'asset.txt'), 'static-ok');

      const app = buildTestApp();
      expect(mountProductionStaticAssets(app, tempDist)).toBe(true);

      const rootRes = await request(app).get('/');
      expect(rootRes.status).toBe(200);
      expect(rootRes.text).toContain('BuildPilot SPA');

      const spaRouteRes = await request(app).get('/workspaces/demo-run');
      expect(spaRouteRes.status).toBe(200);
      expect(spaRouteRes.text).toContain('BuildPilot SPA');

      const assetRes = await request(app).get('/asset.txt');
      expect(assetRes.status).toBe(200);
      expect(assetRes.text).toBe('static-ok');

      const missingApiRes = await request(app).get('/api/v1/does-not-exist');
      expect(missingApiRes.status).toBe(404);
    } finally {
      fs.rmSync(tempDist, { recursive: true, force: true });
    }
  });
});

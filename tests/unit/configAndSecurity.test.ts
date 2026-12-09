import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GEMINI_MODEL,
  loadConfig,
  validateProviderReady,
} from '../../server/core/config.js';
import {
  createRateLimiter,
  redactSecrets,
  sanitizeUntrustedText,
} from '../../server/core/security.js';
import { ProjectBriefSchema } from '../../shared/schemas.js';

describe('Config parsing and provider readiness', () => {
  it('loads safely when GEMINI_API_KEY is missing without throwing at import/load', () => {
    const cfg = loadConfig({ NODE_ENV: 'test', GEMINI_API_KEY: '' });
    expect(cfg.geminiApiKey).toBe('');
    expect(cfg.geminiModel).toBe(DEFAULT_GEMINI_MODEL);

    const ready = validateProviderReady(cfg);
    expect(ready.ok).toBe(false);
    if (!ready.ok) {
      expect(ready.message).toMatch(/GEMINI_API_KEY/i);
    }
  });

  it('replaces retired deprecated model IDs with the current default model', () => {
    const cfg = loadConfig({ GEMINI_MODEL: 'gemini-2.0-flash', GEMINI_API_KEY: 'test-key' });
    expect(cfg.geminiModel).toBe(DEFAULT_GEMINI_MODEL);
  });

  it('enforces bounded query ceilings and port defaults', () => {
    const cfg = loadConfig({
      APP_ENV: 'production',
      BUILDPILOT_MAX_INITIAL_SEARCHES: '99',
      BUILDPILOT_MAX_RESEARCH_PASSES: '10',
    });
    expect(cfg.port).toBe(8080);
    expect(cfg.maxInitialSearches).toBeLessThanOrEqual(5);
    expect(cfg.maxResearchPasses).toBeLessThanOrEqual(2);
  });
});

describe('Brief validation and input sanitization', () => {
  it('rejects oversized problem statements and invalid track values', () => {
    const oversized = ProjectBriefSchema.safeParse({
      title: 'Valid Title',
      problemStatement: 'x'.repeat(4005),
      track: 'Build an AI Agent That Gets Things Done',
    });
    expect(oversized.success).toBe(false);

    const invalidTrack = ProjectBriefSchema.safeParse({
      title: 'Valid Title',
      problemStatement: 'A sufficiently detailed problem statement explaining user constraints.',
      track: 'Unauthorized Fake Track',
    });
    expect(invalidTrack.success).toBe(false);
  });

  it('strips control characters and enforces max lengths on untrusted text', () => {
    const cleaned = sanitizeUntrustedText('Hello\u0000\u0007World\nSafe', 10);
    expect(cleaned).not.toContain('\u0000');
    expect(cleaned.length).toBeLessThanOrEqual(10);
  });
});

describe('Secret redaction and rate limiting', () => {
  it('redacts API keys, bearer tokens, and explicit env secrets from logs/errors', () => {
    const raw =
      'Failed with key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234 and Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1aWQiOiIxMjMifQ.signature123456';
    const safe = redactSecrets(raw, ['super-secret-value-999']);
    expect(safe).not.toContain('AIzaSy');
    expect(safe).not.toContain('eyJhbGci');
    expect(safe).toContain('[REDACTED]');
  });

  it('enforces per-user sliding window limits', () => {
    const limiter = createRateLimiter({ maxRequests: 2, windowMs: 60_000 });
    expect(limiter.check('user-1', 1000).allowed).toBe(true);
    expect(limiter.check('user-1', 2000).allowed).toBe(true);
    const third = limiter.check('user-1', 3000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSec).toBeGreaterThan(0);
    // Independent user is unaffected
    expect(limiter.check('user-2', 3000).allowed).toBe(true);
  });
});

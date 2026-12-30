import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

export interface FeatureFlags {
  enableEvaluationWorkspace: boolean;
  enableRepoHygieneChecker: boolean;
  enableAdrStudio: boolean;
}

export interface AppConfig {
  appEnv: 'development' | 'production' | 'test';
  port: number;
  geminiApiKey: string;
  geminiModel: string;
  maxInitialSearches: number;
  maxFollowUpSearches: number;
  maxResearchPasses: number;
  maxConcurrency: number;
  requestTimeoutMs: number;
  rateLimitPerMin: number;
  authRequired: boolean;
  submissionFreeze: boolean;
  features: FeatureFlags;
  firebaseProjectId: string;
  allowedOrigins: string[];
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (typeof raw !== 'string' || raw.trim() === '') return fallback;
  return raw.trim().toLowerCase() === 'true';
}

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw || raw.trim() === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function readFirebaseProjectIdFromAppletConfig(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return '';
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: unknown };
    if (
      typeof parsed.projectId === 'string' &&
      parsed.projectId.trim() !== '' &&
      parsed.projectId !== 'remixed-project-id'
    ) {
      return parsed.projectId.trim();
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Loads and validates runtime configuration without crashing at module import time
 * when GEMINI_API_KEY is absent. Provider boundaries enforce key presence safely.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const rawEnv = (env.APP_ENV || env.NODE_ENV || 'development').toLowerCase();
  const appEnv: AppConfig['appEnv'] =
    rawEnv === 'production' ? 'production' : rawEnv === 'test' ? 'test' : 'development';

  const rawModel = (env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const geminiModel = DEPRECATED_MODELS.has(rawModel) ? DEFAULT_GEMINI_MODEL : rawModel;

  const defaultPort = appEnv === 'production' ? 8080 : 3000;
  const port = parseBoundedInt(env.PORT, defaultPort, 1, 65535);

  const firebaseProjectId =
    (env.FIREBASE_PROJECT_ID || env.GOOGLE_CLOUD_PROJECT || '').trim() ||
    readFirebaseProjectIdFromAppletConfig();

  const authRequired = parseBool(env.AUTH_REQUIRED, false);
  const submissionFreeze = parseBool(env.SUBMISSION_FREEZE, false);

  const features: FeatureFlags = {
    enableEvaluationWorkspace: parseBool(env.BUILDPILOT_FEATURE_EVALUATION_WORKSPACE, true),
    enableRepoHygieneChecker: submissionFreeze
      ? false
      : parseBool(env.BUILDPILOT_FEATURE_REPO_HYGIENE_CHECKER, true),
    enableAdrStudio: parseBool(env.BUILDPILOT_FEATURE_ADR_STUDIO, true),
  };

  const allowedOrigins = (env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:8080')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    appEnv,
    port,
    geminiApiKey: (env.GEMINI_API_KEY || '').trim(),
    geminiModel,
    maxInitialSearches: parseBoundedInt(env.BUILDPILOT_MAX_INITIAL_SEARCHES, 1, 1, 5),
    maxFollowUpSearches: parseBoundedInt(env.BUILDPILOT_MAX_FOLLOWUP_SEARCHES, 1, 0, 3),
    maxResearchPasses: parseBoundedInt(env.BUILDPILOT_MAX_RESEARCH_PASSES, 1, 1, 2),
    maxConcurrency: parseBoundedInt(env.BUILDPILOT_MAX_CONCURRENCY, 2, 1, 4),
    requestTimeoutMs: parseBoundedInt(env.BUILDPILOT_REQUEST_TIMEOUT_MS, 25_000, 5_000, 120_000),
    rateLimitPerMin: parseBoundedInt(env.BUILDPILOT_RATE_LIMIT_PER_MIN, 6, 1, 60),
    authRequired,
    submissionFreeze,
    features,
    firebaseProjectId,
    allowedOrigins,
  };
}

export function validateProviderReady(config: AppConfig): { ok: true } | { ok: false; message: string } {
  if (!config.geminiApiKey) {
    return {
      ok: false,
      message:
        'Server Gemini API key is not configured. Add GEMINI_API_KEY in server environment secrets or inspect the bundled Demo Workspace.',
    };
  }
  if (DEPRECATED_MODELS.has(config.geminiModel)) {
    return {
      ok: false,
      message: `Configured model "${config.geminiModel}" is deprecated. Set GEMINI_MODEL to "${DEFAULT_GEMINI_MODEL}".`,
    };
  }
  return { ok: true };
}

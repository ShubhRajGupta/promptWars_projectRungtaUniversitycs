import { getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { AppConfig } from './config.js';

export interface VerifiedIdentity {
  uid: string;
  email?: string;
  emailVerified: boolean;
  isGuest: boolean;
}

export type TokenVerifier = (authHeader: string | undefined) => Promise<VerifiedIdentity | null>;

const SECRET_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z_-]{20,}/g,
  /sk-[0-9A-Za-z_-]{16,}/g,
  /ghp_[0-9A-Za-z]{20,}/g,
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
];

/**
 * Redacts API keys, bearer tokens, JWTs, and configured secret values from logs or errors.
 */
export function redactSecrets(input: string, extraSecrets: string[] = []): string {
  let sanitized = input;
  for (const secret of extraSecrets) {
    if (secret && secret.length >= 6) {
      sanitized = sanitized.split(secret).join('[REDACTED]');
    }
  }
  for (const pattern of SECRET_PATTERNS) {
    sanitized = sanitized.replace(pattern, '[REDACTED]');
  }
  return sanitized;
}

/**
 * Strips non-printable control characters and bounds untrusted strings before prompt insertion.
 */
export function sanitizeUntrustedText(input: string, maxLength: number): string {
  const cleaned = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

/**
 * Sliding-window per-user rate limiter for expensive generation endpoints.
 */
export function createRateLimiter(options: { maxRequests: number; windowMs: number }) {
  const buckets = new Map<string, number[]>();

  return {
    check(key: string, now = Date.now()): { allowed: boolean; remaining: number; retryAfterSec: number } {
      const cutoff = now - options.windowMs;
      const existing = (buckets.get(key) || []).filter((ts) => ts > cutoff);

      if (existing.length >= options.maxRequests) {
        const oldest = existing[0] ?? now;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
        buckets.set(key, existing);
        return { allowed: false, remaining: 0, retryAfterSec };
      }

      existing.push(now);
      buckets.set(key, existing);
      return {
        allowed: true,
        remaining: Math.max(0, options.maxRequests - existing.length),
        retryAfterSec: 0,
      };
    },
    reset(): void {
      buckets.clear();
    },
  };
}

let cachedAdminApp: App | null = null;

function getFirebaseAuthAdminApp(projectId: string): App | null {
  if (!projectId || projectId === 'remixed-project-id') return null;
  if (cachedAdminApp) return cachedAdminApp;
  const existing = getApps().find((app) => app.name === 'buildpilot-token-verifier');
  if (existing) {
    cachedAdminApp = existing;
    return cachedAdminApp;
  }
  // Initializing with only projectId verifies ID tokens via Google public certs (no IAM needed).
  cachedAdminApp = initializeApp({ projectId }, 'buildpilot-token-verifier');
  return cachedAdminApp;
}

/**
 * Verifies a Firebase Bearer ID token using Firebase Admin Auth public-key verification.
 * Never trusts client-supplied user IDs in request bodies.
 */
export function createFirebaseTokenVerifier(config: AppConfig): TokenVerifier {
  return async (authHeader: string | undefined): Promise<VerifiedIdentity | null> => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token || token.length < 20) {
      return null;
    }
    const adminApp = getFirebaseAuthAdminApp(config.firebaseProjectId);
    if (!adminApp) {
      return null;
    }
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(token);
      return {
        uid: decoded.uid,
        email: decoded.email,
        emailVerified: Boolean(decoded.email_verified),
        isGuest: false,
      };
    } catch {
      return null;
    }
  };
}

export function extractSafeErrorMessage(error: unknown, secrets: string[] = []): string {
  const raw = error instanceof Error ? error.message : String(error);
  const redacted = redactSecrets(raw, secrets).trim();

  // Unwrap structured Google API error payloads (e.g. {"error":{"code":503,"message":"..."}})
  if (redacted.startsWith('{') && redacted.includes('"error"')) {
    try {
      const parsed = JSON.parse(redacted) as {
        error?: { code?: number | string; status?: string; message?: string };
      };
      const apiErr = parsed?.error;
      if (apiErr?.message) {
        const prefix = [apiErr.code, apiErr.status].filter(Boolean).join(' ');
        const cleanMsg = prefix ? `Upstream AI (${prefix}): ${apiErr.message}` : apiErr.message;
        return redactSecrets(cleanMsg, secrets).slice(0, 320);
      }
    } catch {
      // Keep raw redacted string below
    }
  }

  return redacted.slice(0, 320);
}

import crypto from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { StreamEvent } from '../../shared/schemas.js';
import type { AppConfig } from '../core/config.js';
import { logStructured } from '../core/logging.js';
import {
  extractSafeErrorMessage,
  type TokenVerifier,
  type VerifiedIdentity,
} from '../core/security.js';
import type { AgentProvider } from '../providers/types.js';
import type { WorkspaceRepository } from '../repositories/workspaceRepository.js';

export interface ApiAppDependencies {
  config: AppConfig;
  provider: AgentProvider;
  tokenVerifier: TokenVerifier;
  repository: WorkspaceRepository;
}

export interface AuthenticatedRequest extends Request {
  requestId: string;
  identity?: VerifiedIdentity;
}

export function sendError(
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

export function writeSseEvent(res: Response, event: StreamEvent): void {
  res.write(`event: ${event.type}\n`);
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

export function createSecurityAndCorsMiddleware(config: AppConfig): RequestHandler {
  return (req, res, next) => {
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
  };
}

export function enforceJsonContentType(req: Request, res: Response, next: NextFunction): void {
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
}

export function createAuthMiddlewares(config: AppConfig, tokenVerifier: TokenVerifier) {
  const requireAuth: RequestHandler = async (req, res, next) => {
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

  const resolveStreamIdentity: RequestHandler = async (req, res, next) => {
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
    authReq.identity = {
      uid: `guest-${crypto.createHash('sha256').update(req.ip || 'local').digest('hex').slice(0, 12)}`,
      emailVerified: false,
      isGuest: true,
    };
    next();
  };

  return { requireAuth, resolveStreamIdentity };
}

export function createApiErrorHandler(secretsToRedact: string[]) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    const status =
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      typeof (err as { status: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;

    if (status === 413) {
      sendError(
        res,
        413,
        'PAYLOAD_TOO_LARGE',
        'Request payload exceeds maximum allowed size.',
        authReq.requestId || 'unknown'
      );
      return;
    }
    if (status === 400) {
      sendError(res, 400, 'BAD_JSON', 'Malformed JSON request body.', authReq.requestId || 'unknown');
      return;
    }

    const safeMessage = extractSafeErrorMessage(err, secretsToRedact);
    logStructured(
      'error',
      `Unhandled server error: ${safeMessage}`,
      {
        requestId: authReq.requestId,
        statusCode: 500,
      },
      secretsToRedact
    );
    sendError(
      res,
      500,
      'INTERNAL_ERROR',
      'An unexpected server error occurred. Please retry.',
      authReq.requestId || 'unknown'
    );
  };
}

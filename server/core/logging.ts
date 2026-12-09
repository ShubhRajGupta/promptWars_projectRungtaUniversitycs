import { redactSecrets } from './security.js';

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogContext {
  requestId?: string;
  workspaceId?: string;
  runId?: string;
  stage?: string;
  durationMs?: number;
  statusCode?: number;
}

/**
 * Structured JSON logger that includes operational identifiers while redacting secrets
 * and omitting raw authorization headers or user-supplied prompt payloads.
 */
export function logStructured(
  level: LogLevel,
  message: string,
  context: LogContext = {},
  extraSecrets: string[] = []
): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: redactSecrets(message, extraSecrets),
    ...context,
  };
  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    console.error(serialized);
  } else if (level === 'warn') {
    console.warn(serialized);
  } else {
    console.info(serialized);
  }
}

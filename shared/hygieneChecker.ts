import type { RubricCriterionInput, RubricSourceType } from './schemas.js';

export interface HygieneCheckItem {
  id: string;
  label: string;
  status: 'Pass' | 'Warn' | 'Fail';
  detail: string;
}

export interface SubmissionHygieneReport {
  label: 'Internal Readiness Estimate (Not an Official Judging Score)';
  formula: string;
  completedChecks: number;
  totalChecks: number;
  readinessPercent: number;
  checks: HygieneCheckItem[];
}

const SECRET_LIKE_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'Google API key', pattern: /AIza[0-9A-Za-z_-]{20,}/ },
  { name: 'Private key PEM block', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Bearer token literal', pattern: /Bearer\s+[A-Za-z0-9._-]{24,}/i },
  { name: 'Service account private_key_id', pattern: /"private_key_id"\s*:\s*"[a-f0-9]{16,}"/i },
];

/**
 * Deterministic, offline-safe static hygiene check for pasted README or submission text.
 * Never executes untrusted input and never fabricates official hackathon scores.
 */
export function inspectSubmissionHygiene(input: {
  readmeText: string;
  hasEnvExample: boolean;
  hasOfflineTests: boolean;
  singleBranchConfirmed: boolean;
  underTenMbConfirmed: boolean;
}): SubmissionHygieneReport {
  const text = input.readmeText.slice(0, 60_000);
  const lower = text.toLowerCase();
  const checks: HygieneCheckItem[] = [];

  const matchedSecrets = SECRET_LIKE_PATTERNS.filter((entry) => entry.pattern.test(text)).map(
    (entry) => entry.name
  );
  checks.push({
    id: 'hygiene-secrets',
    label: 'Zero secret or credential patterns in pasted text',
    status: matchedSecrets.length === 0 ? 'Pass' : 'Fail',
    detail:
      matchedSecrets.length === 0
        ? 'No API key, PEM private key, or token literals detected.'
        : `Potential secret pattern detected (${matchedSecrets.join(', ')}). Remove before committing.`,
  });

  const hasProblemSection = /problem|solution|overview/i.test(lower);
  const hasSetupSection = /setup|install|quick\s*start|run locally/i.test(lower);
  const hasArchSection = /architecture|workflow|diagram|mermaid/i.test(lower);
  const hasLimitations = /limitation|known issue|out of scope|trade-?off/i.test(lower);

  checks.push({
    id: 'hygiene-readme-sections',
    label: 'README covers problem, setup, architecture, and limitations',
    status:
      hasProblemSection && hasSetupSection && hasArchSection && hasLimitations
        ? 'Pass'
        : hasProblemSection && hasSetupSection
          ? 'Warn'
          : 'Fail',
    detail:
      hasProblemSection && hasSetupSection && hasArchSection && hasLimitations
        ? 'Problem/solution, setup instructions, architecture, and limitations/scope are present.'
        : 'Add explicit sections for Problem, Local Setup, Architecture, and Known Limitations.',
  });

  checks.push({
    id: 'hygiene-env-example',
    label: '.env.example template documented without real secrets',
    status: input.hasEnvExample ? 'Pass' : 'Warn',
    detail: input.hasEnvExample
      ? 'Environment template confirmed.'
      : 'Ensure .env.example lists every required runtime variable with blank values.',
  });

  checks.push({
    id: 'hygiene-tests',
    label: 'Offline automated test suite verified',
    status: input.hasOfflineTests ? 'Pass' : 'Warn',
    detail: input.hasOfflineTests
      ? 'Offline repeatable test command confirmed.'
      : 'Confirm unit/integration tests pass without paid API credentials.',
  });

  checks.push({
    id: 'hygiene-repo-rules',
    label: 'Repository hygiene (single branch & <10 MB size)',
    status: input.singleBranchConfirmed && input.underTenMbConfirmed ? 'Pass' : 'Warn',
    detail:
      input.singleBranchConfirmed && input.underTenMbConfirmed
        ? 'Single submission branch and <10 MB tracked repository constraint confirmed.'
        : 'Confirm your public GitHub remote exposes one branch and stays below 10 MB.',
  });

  const completedChecks = checks.filter((c) => c.status === 'Pass').length;
  const totalChecks = checks.length;
  const readinessPercent = Math.round((completedChecks / totalChecks) * 100);

  return {
    label: 'Internal Readiness Estimate (Not an Official Judging Score)',
    formula: 'completedChecks / totalChecks * 100 (deterministic binary checklist ratio; no official rubric weights implied)',
    completedChecks,
    totalChecks,
    readinessPercent,
    checks,
  };
}

/**
 * Parses pasted multi-line rubric criteria while preserving exact user-supplied names and descriptions.
 * Supports lines formatted as:
 *   - "Criterion Name: Description text"
 *   - "Criterion Name | Weight | Description text"
 *   - "1. Criterion Name - Description text"
 */
export function parsePastedRubricText(
  rawText: string,
  sourceType: RubricSourceType = 'user_provided'
): RubricCriterionInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-*•\d.)]+/, '').trim())
    .filter((line) => line.length >= 4);

  const seenIds = new Set<string>();
  const parsed: RubricCriterionInput[] = [];

  for (const line of lines) {
    if (parsed.length >= 12) break;

    let name = '';
    let weight = 'User Criterion';
    let description = '';

    if (line.includes('|')) {
      const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
      name = parts[0] || '';
      if (parts.length >= 3) {
        weight = parts[1].slice(0, 40);
        description = parts.slice(2).join(' — ');
      } else {
        description = parts[1] || `Evidence demonstrating ${name}.`;
      }
    } else if (line.includes(':')) {
      const idx = line.indexOf(':');
      name = line.slice(0, idx).trim();
      description = line.slice(idx + 1).trim();
    } else if (line.includes(' - ')) {
      const idx = line.indexOf(' - ');
      name = line.slice(0, idx).trim();
      description = line.slice(idx + 3).trim();
    } else {
      name = line.slice(0, 100);
      description = `Demonstrable implementation and verification evidence for ${name}.`;
    }

    name = name.slice(0, 100).trim();
    description = (description || `Evidence demonstrating ${name}.`).slice(0, 400).trim();
    if (name.length < 2 || description.length < 5) continue;

    let id =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || `criterion-${parsed.length + 1}`;
    let suffix = 2;
    while (seenIds.has(id)) {
      id = `${id.slice(0, 35)}-${suffix}`;
      suffix += 1;
    }
    seenIds.add(id);

    parsed.push({
      id,
      name,
      weight,
      description,
      sourceType,
      helperText: '',
    });
  }

  return parsed;
}

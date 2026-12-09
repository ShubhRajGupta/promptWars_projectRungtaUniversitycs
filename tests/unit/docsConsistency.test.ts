// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_GEMINI_MODEL } from '../../server/core/config.js';
import { inspectSubmissionHygiene, parsePastedRubricText } from '../../shared/hygieneChecker.js';

const ROOT = process.cwd();

describe('Documentation, Wiki, and Environment Consistency Gate', () => {
  it('resolves every relative Markdown link in README.md to an existing repository file', () => {
    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
    const linkMatches = Array.from(readme.matchAll(/\]\((\.\/[^)#]+)\)/g));
    expect(linkMatches.length).toBeGreaterThan(5);

    for (const match of linkMatches) {
      const relPath = match[1];
      const fullPath = path.resolve(ROOT, relPath);
      expect(fs.existsSync(fullPath), `Broken README link: ${relPath}`).toBe(true);
    }
  });

  it('documents every .env.example variable in README.md and matches DEFAULT_GEMINI_MODEL', () => {
    const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

    const envVars = envExample
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => line.split('=')[0].trim());

    expect(envVars.length).toBeGreaterThan(10);
    for (const key of envVars) {
      expect(readme.includes(key), `Missing .env.example variable in README.md: ${key}`).toBe(true);
    }

    const modelLine = envExample
      .split(/\r?\n/)
      .find((line) => line.trim().startsWith('GEMINI_MODEL='));
    expect(modelLine).toBe(`GEMINI_MODEL=${DEFAULT_GEMINI_MODEL}`);
  });

  it('includes GitHub Wiki pages and repository description metadata without secret literals', () => {
    const requiredFiles = [
      'wiki/Home.md',
      'wiki/_Sidebar.md',
      'wiki/Architecture-and-Agent-Workflow.md',
      'wiki/Evaluator-Alignment-and-Rubric-Traceability.md',
      'wiki/Security-and-Privacy.md',
      'wiki/Deployment-and-Free-Hosting.md',
      'wiki/Demo-Walkthrough.md',
      'docs/GITHUB_REPO_METADATA.md',
      'docs/BASELINE_AUDIT.md',
      'docs/STATUS.md',
      'render.yaml',
      'SECURITY.md',
      'CONTRIBUTING.md',
    ];

    for (const rel of requiredFiles) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full), `Missing required submission file: ${rel}`).toBe(true);
      const content = fs.readFileSync(full, 'utf8');
      expect(content).not.toMatch(/AIza[0-9A-Za-z_-]{30,}/);
      expect(content).not.toMatch(/-----BEGIN [A-Z ]*PRIVATE KEY-----/);
    }
  });
});

describe('Rubric parser and offline Submission Hygiene Checker', () => {
  it('preserves exact user-supplied criterion wording and provenance tag', () => {
    const parsed = parsePastedRubricText(
      [
        '1. Innovation & Feasibility: Clear engineering feasibility within 48 hours',
        '2. Security & Privacy | 25% | Server-side secrets and verified ownership',
      ].join('\n'),
      'official_event_doc'
    );

    expect(parsed).toHaveLength(2);
    expect(parsed[0].name).toBe('Innovation & Feasibility');
    expect(parsed[0].sourceType).toBe('official_event_doc');
    expect(parsed[1].weight).toBe('25%');
    expect(parsed[1].description).toContain('Server-side secrets');
  });

  it('flags leaked secret patterns and clearly labels output as not an official judging score', () => {
    const leaky = inspectSubmissionHygiene({
      readmeText: '# App\nProblem & Setup\nArchitecture\nKnown Limitations\nGEMINI_API_KEY=AIzaSyFakeSecretValueForTesting123456',
      hasEnvExample: true,
      hasOfflineTests: true,
      singleBranchConfirmed: true,
      underTenMbConfirmed: true,
    });

    expect(leaky.label).toContain('Not an Official Judging Score');
    const secretCheck = leaky.checks.find((c) => c.id === 'hygiene-secrets');
    expect(secretCheck?.status).toBe('Fail');

    const clean = inspectSubmissionHygiene({
      readmeText: '# BuildPilot\n## Problem & Overview\n## Local Setup\n## System Architecture\n## Known Limitations',
      hasEnvExample: true,
      hasOfflineTests: true,
      singleBranchConfirmed: true,
      underTenMbConfirmed: true,
    });
    expect(clean.readinessPercent).toBe(100);
    expect(clean.checks.every((c) => c.status === 'Pass')).toBe(true);
  });
});

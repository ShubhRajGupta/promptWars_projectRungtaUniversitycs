import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  canonicalizeUrl,
  classifySourceType,
  deduplicateQueries,
  normalizeEvidence,
} from '../../server/agent/evidence.js';
import { runBuildPilotWorkflow } from '../../server/agent/orchestrator.js';
import { runDeterministicQualityGate } from '../../server/agent/qualityGate.js';
import { loadConfig } from '../../server/core/config.js';
import { FakeAgentProvider } from '../../server/providers/fakeProvider.js';
import { buildSubmissionZipBuffer } from '../../server/services/artifactService.js';
import { SAMPLE_BRIEF_PRESETS } from '../../shared/demoFixture.js';

describe('Evidence normalization & query deduplication', () => {
  it('deduplicates case/whitespace variants and enforces hard query ceiling', () => {
    const seen = new Set<string>();
    const { accepted, droppedCount } = deduplicateQueries(
      [
        { query: 'Cloud Run Security Docs', theme: 'Cloud', rationale: 'r1' },
        { query: '  cloud   run security docs ', theme: 'Cloud', rationale: 'dup' },
        { query: 'WCAG 2.2 AA contrast checklist', theme: 'A11y', rationale: 'r2' },
        { query: 'Extra query above cap', theme: 'Extra', rationale: 'r3' },
      ],
      seen,
      2
    );

    expect(accepted).toHaveLength(2);
    expect(droppedCount).toBe(2);
  });

  it('canonicalizes HTTPS URLs, strips tracking params, and rejects unsafe schemes', () => {
    expect(canonicalizeUrl('javascript:alert(1)')).toBeNull();
    expect(canonicalizeUrl('data:text/html,<script>x</script>')).toBeNull();
    expect(canonicalizeUrl('http://localhost:3000/secret')).toBeNull();
    expect(canonicalizeUrl('not a url')).toBeNull();

    const clean = canonicalizeUrl(
      'https://www.cloud.google.com/run/docs/securing/service-identity/?utm_source=test#anchor'
    );
    expect(clean).toEqual({
      url: 'https://www.cloud.google.com/run/docs/securing/service-identity',
      domain: 'cloud.google.com',
    });
    expect(classifySourceType('cloud.google.com')).toBe('Official Docs');
    expect(classifySourceType('w3.org')).toBe('Standard');
  });

  it('handles missing titles, malformed citations, and duplicate URLs safely', () => {
    const { merged, addedCount, droppedMalformedCount } = normalizeEvidence([
      {
        query: 'q1',
        theme: 'Security',
        summary: 's',
        keyFinding: 'Use dedicated Cloud Run service identity.',
        supportedDecision: 'Cloud Run IAM setup',
        rawCitations: [
          { uri: 'javascript:alert(1)', title: 'Bad' },
          { uri: undefined, title: 'Missing URI' },
          {
            uri: 'https://cloud.google.com/run/docs/securing/service-identity?utm_medium=cpc',
            title: '',
          },
          {
            uri: 'https://cloud.google.com/run/docs/securing/service-identity',
            title: 'Duplicate after canonicalization',
          },
        ],
      },
    ]);

    expect(addedCount).toBe(1);
    expect(droppedMalformedCount).toBe(2);
    expect(merged).toHaveLength(1);
    expect(merged[0].title.length).toBeGreaterThan(3);
    expect(merged[0].url).toBe('https://cloud.google.com/run/docs/securing/service-identity');
  });
});

describe('13-stage bounded agent orchestrator', () => {
  const brief = SAMPLE_BRIEF_PRESETS[0].brief;
  const config = loadConfig({
    NODE_ENV: 'test',
    BUILDPILOT_MAX_INITIAL_SEARCHES: '3',
    BUILDPILOT_MAX_FOLLOWUP_SEARCHES: '2',
    BUILDPILOT_MAX_RESEARCH_PASSES: '2',
  });

  it('completes all 13 stages with zero follow-ups when evidence is sufficient', async () => {
    const provider = new FakeAgentProvider({ triggerFollowUp: false });
    const events: string[] = [];

    const result = await runBuildPilotWorkflow({
      brief,
      workspaceId: 'ws-test-1',
      requestId: 'req-1',
      config,
      provider,
      onEvent: (ev) => events.push(ev.type),
    });

    expect(result.dossier.searchStats.followUpPasses).toBe(0);
    expect(result.dossier.searchStats.executedQueries).toBeLessThanOrEqual(3);
    expect(result.dossier.artifacts).toHaveLength(7);
    expect(result.dossier.qualityGate.failedCount).toBe(0);
    expect(result.dossier.qualityGate.label).toContain('Not Official Judging Score');
    expect(events[0]).toBe('run_started');
    expect(events[events.length - 1]).toBe('run_completed');
  });

  it('enforces hard maximum of 1 follow-up pass even when reflection keeps requesting loops', async () => {
    const provider = new FakeAgentProvider({
      alwaysRequestFollowUp: true,
      returnDuplicateQueries: true,
    });

    const result = await runBuildPilotWorkflow({
      brief,
      workspaceId: 'ws-test-loop',
      requestId: 'req-loop',
      config,
      provider,
    });

    // Pass 1 + at most 1 follow-up pass = max 2 reflect calls, never an infinite loop
    expect(provider.reflectCallCount).toBe(2);
    expect(result.dossier.searchStats.followUpPasses).toBe(1);
    expect(result.dossier.searchStats.executedQueries).toBeLessThanOrEqual(5);
  });

  it('flags dangling citations and missing rubric entries deterministically in quality_gate', async () => {
    const provider = new FakeAgentProvider();
    const result = await runBuildPilotWorkflow({
      brief,
      workspaceId: 'ws-qg',
      requestId: 'req-qg',
      config,
      provider,
    });

    const mutated = {
      ...result.dossier,
      solutionSpec: {
        ...result.dossier.solutionSpec,
        coreFeatures: [
          {
            name: 'Unverified Feature',
            description: 'Points to nonexistent evidence.',
            evidenceIds: ['ev-does-not-exist'],
          },
        ],
      },
      rubricMatrix: result.dossier.rubricMatrix.slice(0, 2), // drop 4 required criteria
    };

    const gate = runDeterministicQualityGate(mutated);
    expect(gate.failedCount).toBeGreaterThanOrEqual(2);
    expect(gate.unresolvedIssues.some((msg) => msg.includes('dangling'))).toBe(true);
    expect(gate.unresolvedIssues.some((msg) => msg.includes('rubric'))).toBe(true);
  });
});

describe('Submission pack ZIP export', () => {
  it('packages all 7 required Markdown artifacts and rejects oversized/disallowed files', async () => {
    const provider = new FakeAgentProvider();
    const config = loadConfig({ NODE_ENV: 'test' });
    const result = await runBuildPilotWorkflow({
      brief: SAMPLE_BRIEF_PRESETS[0].brief,
      workspaceId: 'ws-zip',
      requestId: 'req-zip',
      config,
      provider,
    });

    const zipOut = await buildSubmissionZipBuffer(
      result.dossier.canonicalBrief.title,
      result.dossier.artifacts
    );
    expect(zipOut.fileCount).toBe(7);

    const parsedZip = await JSZip.loadAsync(zipOut.buffer);
    const filenames = Object.keys(parsedZip.files).filter((f) => f.endsWith('.md'));
    expect(filenames).toHaveLength(7);
    expect(filenames.some((f) => f.endsWith('/README.md'))).toBe(true);
    expect(filenames.some((f) => f.endsWith('/DEMO_SCRIPT.md'))).toBe(true);

    // Reject path traversal / disallowed filenames
    await expect(
      buildSubmissionZipBuffer('Test', [
        {
          filename: '../evil.sh' as never,
          title: 'Bad',
          summary: 'Bad',
          content: 'rm -rf /',
          byteLength: 8,
        },
      ])
    ).rejects.toThrow(/Disallowed artifact filename/i);
  });
});

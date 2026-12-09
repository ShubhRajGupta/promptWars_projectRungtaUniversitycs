import type { z } from 'zod';
import type {
  BlueprintDossier,
  QualityGateCheckSchema,
  QualityGateReportSchema,
} from '../../shared/schemas.js';
import { canonicalizeUrl } from './evidence.js';

type QualityGateCheck = z.infer<typeof QualityGateCheckSchema>;
type QualityGateReport = z.infer<typeof QualityGateReportSchema>;

export type DossierBeforeGate = Omit<BlueprintDossier, 'qualityGate' | 'artifacts'>;

/**
 * Runs deterministic programmatic verification over the generated dossier.
 * Never invents official judging scores and explicitly reports every unresolved gap.
 */
export function runDeterministicQualityGate(dossier: DossierBeforeGate): QualityGateReport {
  const checks: QualityGateCheck[] = [];
  const unresolvedIssues: string[] = [];

  // 1. Schema & section completeness
  const hasCoreSections =
    Boolean(dossier.problemBrief.summary.trim()) &&
    Boolean(dossier.solutionSpec.productConcept.trim()) &&
    dossier.solutionSpec.coreFeatures.length > 0 &&
    dossier.architecture.components.length > 0 &&
    dossier.executionPlan.tasks.length > 0;

  checks.push({
    id: 'qg-schema',
    category: 'Schema',
    label: 'Core dossier section completeness',
    status: hasCoreSections ? 'Pass' : 'Fail',
    detail: hasCoreSections
      ? `All core sections populated (${dossier.solutionSpec.coreFeatures.length} features, ${dossier.architecture.components.length} components, ${dossier.executionPlan.tasks.length} tasks).`
      : 'One or more required dossier sections are incomplete.',
  });
  if (!hasCoreSections) {
    unresolvedIssues.push('One or more core dossier sections are missing required content.');
  }

  // 2. Requirement & risk coverage
  const hasReqCoverage =
    dossier.decomposition.dimensions.length >= 2 &&
    dossier.decomposition.hardConstraints.length >= 1 &&
    dossier.decomposition.risks.length >= 1;

  checks.push({
    id: 'qg-requirements',
    category: 'Requirements',
    label: 'Requirement decomposition & risk register',
    status: hasReqCoverage ? 'Pass' : 'Warn',
    detail: `${dossier.decomposition.dimensions.length} dimensions, ${dossier.decomposition.hardConstraints.length} constraints, and ${dossier.decomposition.risks.length} risks documented.`,
  });
  if (!hasReqCoverage) {
    unresolvedIssues.push('Requirement decomposition has fewer than 2 dimensions or no explicit delivery risks.');
  }

  // 3. Canonical HTTPS source verification
  const validUrls = dossier.evidenceLedger.filter((item) => canonicalizeUrl(item.url) !== null);
  const invalidUrlCount = dossier.evidenceLedger.length - validUrls.length;
  const evidenceStatus: QualityGateCheck['status'] =
    invalidUrlCount > 0 ? 'Fail' : dossier.evidenceLedger.length >= 2 ? 'Pass' : 'Warn';

  checks.push({
    id: 'qg-evidence',
    category: 'Evidence',
    label: 'Canonical HTTPS source ledger',
    status: evidenceStatus,
    detail:
      invalidUrlCount > 0
        ? `${invalidUrlCount} invalid or non-HTTP(S) URLs detected in evidence ledger.`
        : dossier.evidenceLedger.length >= 2
          ? `${dossier.evidenceLedger.length} unique canonical sources verified across grounded research.`
          : `Only ${dossier.evidenceLedger.length} grounded source(s) captured; verify architecture assumptions manually.`,
  });
  if (evidenceStatus !== 'Pass') {
    unresolvedIssues.push(
      invalidUrlCount > 0
        ? `Remove or fix ${invalidUrlCount} invalid source URLs before submission.`
        : 'Fewer than 2 verified web sources were retrieved; review architectural assumptions.'
    );
  }

  // 4. Feature-to-citation integrity
  const validEvidenceIds = new Set(dossier.evidenceLedger.map((item) => item.id));
  const danglingRefs: string[] = [];
  let uncitedFeatures = 0;

  for (const feature of dossier.solutionSpec.coreFeatures) {
    if (feature.evidenceIds.length === 0) {
      uncitedFeatures += 1;
    }
    for (const evId of feature.evidenceIds) {
      if (!validEvidenceIds.has(evId)) {
        danglingRefs.push(`${feature.name} -> ${evId}`);
      }
    }
  }

  const citationStatus: QualityGateCheck['status'] =
    danglingRefs.length > 0 ? 'Fail' : uncitedFeatures === 0 ? 'Pass' : 'Warn';

  checks.push({
    id: 'qg-citations',
    category: 'Citations',
    label: 'Feature-to-citation integrity',
    status: citationStatus,
    detail:
      danglingRefs.length > 0
        ? `Dangling evidence references found: ${danglingRefs.slice(0, 3).join(', ')}.`
        : uncitedFeatures === 0
          ? 'Every core feature references valid evidence IDs present in the Evidence Ledger.'
          : `${uncitedFeatures} core feature(s) lack direct evidence links and should be treated as engineering assumptions.`,
  });
  if (citationStatus !== 'Pass') {
    unresolvedIssues.push(
      danglingRefs.length > 0
        ? `Resolve dangling evidence links: ${danglingRefs.join(', ')}.`
        : `${uncitedFeatures} feature(s) are not linked to an explicit evidence ledger entry.`
    );
  }

  // 5. Rubric traceability completeness
  const mappedIds = new Set(
    dossier.rubricMatrix.map((row) => row.criterionId.toLowerCase().trim())
  );
  const mappedNames = new Set(
    dossier.rubricMatrix.map((row) => row.criterionName.toLowerCase().trim())
  );
  const missingCriteria = dossier.canonicalBrief.rubricCriteria.filter(
    (c) =>
      !mappedIds.has(c.id.toLowerCase().trim()) && !mappedNames.has(c.name.toLowerCase().trim())
  );
  const rubricStatus: QualityGateCheck['status'] = missingCriteria.length === 0 ? 'Pass' : 'Fail';

  checks.push({
    id: 'qg-rubric',
    category: 'Requirements',
    label: 'Judging-rubric traceability completeness',
    status: rubricStatus,
    detail:
      missingCriteria.length === 0
        ? `All ${dossier.canonicalBrief.rubricCriteria.length} supplied rubric criteria are mapped to modules and tests.`
        : `Missing rubric coverage for: ${missingCriteria.map((c) => c.name).join(', ')}.`,
  });
  if (missingCriteria.length > 0) {
    unresolvedIssues.push(
      `Add rubric traceability entries for: ${missingCriteria.map((c) => c.name).join(', ')}.`
    );
  }

  // 6. Execution plan dependency & acceptance criteria coherence
  const taskIds = new Set(dossier.executionPlan.tasks.map((t) => t.id));
  const brokenDeps = dossier.executionPlan.tasks.flatMap((t) =>
    t.dependencies.filter((dep) => !taskIds.has(dep)).map((dep) => `${t.id}->${dep}`)
  );
  const missingAcceptance = dossier.executionPlan.tasks.filter(
    (t) => t.acceptanceCriteria.trim().length < 10
  ).length;
  const execStatus: QualityGateCheck['status'] =
    brokenDeps.length > 0 || dossier.executionPlan.criticalPath.length === 0
      ? 'Fail'
      : missingAcceptance > 0
        ? 'Warn'
        : 'Pass';

  checks.push({
    id: 'qg-execution',
    category: 'Execution',
    label: 'Execution plan dependencies & critical path',
    status: execStatus,
    detail:
      brokenDeps.length > 0
        ? `Broken task dependencies detected: ${brokenDeps.join(', ')}.`
        : `${dossier.executionPlan.tasks.length} tasks across ${dossier.executionPlan.milestones.length} milestones with ${dossier.executionPlan.criticalPath.length} critical-path steps.`,
  });
  if (execStatus !== 'Pass') {
    unresolvedIssues.push(
      brokenDeps.length > 0
        ? `Fix unknown task dependency IDs: ${brokenDeps.join(', ')}.`
        : 'Review task acceptance criteria for clarity.'
    );
  }

  // 7. Security boundaries & controls
  const hasSecurity =
    dossier.architecture.securityBoundaries.length >= 2 &&
    dossier.qualityPlan.securityControls.length >= 2;

  checks.push({
    id: 'qg-security',
    category: 'Security',
    label: 'Security boundaries & verifiable controls',
    status: hasSecurity ? 'Pass' : 'Warn',
    detail: `${dossier.architecture.securityBoundaries.length} security boundaries and ${dossier.qualityPlan.securityControls.length} explicit security controls documented.`,
  });
  if (!hasSecurity) {
    unresolvedIssues.push('Expand security boundaries and controls to cover authentication, secrets, and untrusted input.');
  }

  // 8. Accessibility & offline test plan
  const hasQualityAndA11y =
    dossier.qualityPlan.accessibilityCriteria.length >= 2 &&
    dossier.qualityPlan.unitAndIntegrationTests.length >= 2;

  checks.push({
    id: 'qg-accessibility-testing',
    category: 'Accessibility',
    label: 'WCAG AA criteria & offline test coverage',
    status: hasQualityAndA11y ? 'Pass' : 'Warn',
    detail: `${dossier.qualityPlan.accessibilityCriteria.length} accessibility acceptance criteria and ${dossier.qualityPlan.unitAndIntegrationTests.length} automated test suites defined.`,
  });
  if (!hasQualityAndA11y) {
    unresolvedIssues.push('Add explicit WCAG AA acceptance criteria and offline automated test suites.');
  }

  const passedCount = checks.filter((c) => c.status === 'Pass').length;
  const warningCount = checks.filter((c) => c.status === 'Warn').length;
  const failedCount = checks.filter((c) => c.status === 'Fail').length;

  return {
    label: 'BuildPilot Readiness Check (Not Official Judging Score)',
    passedCount,
    warningCount,
    failedCount,
    unresolvedIssues,
    checks,
  };
}

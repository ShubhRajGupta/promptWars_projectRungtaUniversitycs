import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntakeForm } from '../../src/components/IntakeForm';
import { LiveRunTimeline } from '../../src/components/LiveRunTimeline';
import { DossierView } from '../../src/components/DossierView';
import { DEMO_DOSSIER, DEMO_STAGE_SUMMARIES } from '../../shared/demoFixture';

describe('BuildPilot frontend accessibility and interaction tests', () => {
  it('validates required intake fields inline without forcing optional fields', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<IntakeForm isSubmitting={false} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /Generate Engineering Blueprint/i }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(await screen.findByText(/Project title must be at least 3 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Problem statement must be at least 30 characters/i)).toBeInTheDocument();

    // Fill ONLY required fields (leaving optional fields blank)
    await user.type(screen.getByLabelText(/Project Title/i), 'WaterGrid Alert Planner');
    await user.type(
      screen.getByLabelText(/Problem Statement/i),
      'Municipal water operators need an evidence-backed triage plan when sensor pressure drops unexpectedly.'
    );
    await user.click(screen.getByRole('button', { name: /Generate Engineering Blueprint/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].title).toBe('WaterGrid Alert Planner');
  });

  it('renders live progress, cancel control, and retry recovery on error', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onRetry = vi.fn();

    const { rerender } = render(
      <LiveRunTimeline
        workspaceTitle="Test Blueprint"
        modelUsed="gemini-4-hydrogen"
        isRunning={true}
        activeStageId="parallel_research"
        stageMap={{
          validate_brief: {
            stage: 'validate_brief',
            label: 'Validate Brief',
            status: 'completed',
            durationMs: 32,
            summary: 'Validated brief.',
          },
        }}
        evidenceHighlights={[
          { title: 'Cloud Run Docs', domain: 'cloud.google.com', sourceType: 'Official Docs' },
        ]}
        errorMessage={null}
        wasCancelled={false}
        onCancelRun={onCancel}
        onRetryRun={onRetry}
        onOpenDemo={vi.fn()}
      />
    );

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Cancel Run/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(
      <LiveRunTimeline
        workspaceTitle="Test Blueprint"
        modelUsed="gemini-4-hydrogen"
        isRunning={false}
        activeStageId={null}
        stageMap={{}}
        evidenceHighlights={[]}
        errorMessage="Provider timeout reached."
        wasCancelled={false}
        onCancelRun={onCancel}
        onRetryRun={onRetry}
        onOpenDemo={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Provider timeout reached/i);
    await user.click(screen.getByRole('button', { name: /Retry Run/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('clearly labels Demo Mode, supports keyboard tabbing, and renders safe external evidence links', async () => {
    const user = userEvent.setup();

    render(
      <DossierView
        dossier={DEMO_DOSSIER}
        stageSummaries={DEMO_STAGE_SUMMARIES}
        onStartOwnWorkspace={vi.fn()}
      />
    );

    // Explicit Demo Mode disclosure
    expect(screen.getByText(/Demo Workspace Fixture/i)).toBeInTheDocument();
    expect(screen.getByText(/does not impersonate a live Gemini search run/i)).toBeInTheDocument();

    // Keyboard tab switch: Overview -> Solution -> Evidence Ledger
    const overviewTab = screen.getByRole('tab', { name: /Overview & Brief/i });
    overviewTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /Solution Spec/i })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('tab', { name: /Evidence Ledger/i }));
    const externalLinks = screen.getAllByRole('link', { name: /Open Source/i });
    expect(externalLinks.length).toBeGreaterThan(0);
    for (const link of externalLinks) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link.getAttribute('href')).toMatch(/^https:\/\//);
    }

    // Quality gate explicitly states it is NOT an official judging score
    await user.click(screen.getByRole('tab', { name: /Quality Gate & Rubric/i }));
    expect(
      screen.getByText(/BuildPilot Readiness Check \(Not Official Judging Score\)/i)
    ).toBeInTheDocument();
  });

  it('supports human approval of solution alternatives, ADRs, and offline hygiene inspection', async () => {
    const user = userEvent.setup();
    const onUpdateApprovals = vi.fn();

    render(
      <DossierView
        dossier={DEMO_DOSSIER}
        stageSummaries={DEMO_STAGE_SUMMARIES}
        onUpdateApprovals={onUpdateApprovals}
      />
    );

    // Approve a solution alternative
    await user.click(screen.getByRole('tab', { name: /Solution Spec/i }));
    const approveOptionBtns = screen.getAllByRole('button', { name: /Approve Approach/i });
    expect(approveOptionBtns.length).toBeGreaterThan(0);
    await user.click(approveOptionBtns[0]);
    expect(onUpdateApprovals).toHaveBeenCalled();

    // Approve an ADR
    await user.click(screen.getByRole('tab', { name: /Architecture/i }));
    const approveAdrBtns = screen.getAllByRole('button', { name: /Approve ADR/i });
    expect(approveAdrBtns.length).toBeGreaterThan(0);
    await user.click(approveAdrBtns[0]);
    expect(onUpdateApprovals).toHaveBeenCalledTimes(2);

    // Run offline Submission Hygiene Check
    await user.click(screen.getByRole('tab', { name: /Quality Gate & Rubric/i }));
    await user.click(screen.getByRole('button', { name: /Run Hygiene Check/i }));
    expect(
      screen.getByText(/Internal Readiness Estimate \(Not an Official Judging Score\)/i)
    ).toBeInTheDocument();
  });
});

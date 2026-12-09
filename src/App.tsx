import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowRight,
  Compass,
  FilePlus2,
  FolderKanban,
  LogIn,
  LogOut,
  Menu,
  Trash2,
  X,
} from 'lucide-react';
import {
  type BlueprintDossier,
  type HumanApprovals,
  type ProjectBrief,
  type StageSummary,
  type WorkspaceRecord,
} from '../shared/schemas';
import {
  DEMO_DOSSIER,
  DEMO_STAGE_SUMMARIES,
  DEMO_WORKSPACE,
  SAMPLE_BRIEF_PRESETS,
} from '../shared/demoFixture';
import {
  auth,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  createUserWorkspace,
  deleteUserWorkspace,
  listUserWorkspaces,
  loadUserWorkspaceRun,
  saveCompletedUserRun,
  updateUserWorkspaceBrief,
  updateUserWorkspaceStatus,
} from './lib/workspaceStore';
import { fetchDemoWorkspace, streamBlueprintRun } from './lib/apiClient';
import { IntakeForm } from './components/IntakeForm';
import {
  LiveRunTimeline,
  type LiveEvidenceHighlight,
} from './components/LiveRunTimeline';
import { DossierView } from './components/DossierView';

type AppView = 'home' | 'intake' | 'running' | 'dossier';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Saved user workspaces from Firestore
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(false);

  // Active workspace / draft / dossier state
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceRecord | null>(null);
  const [intakeInitialBrief, setIntakeInitialBrief] = useState<ProjectBrief | undefined>(undefined);
  const [editingWorkspaceId, setEditingWorkspaceId] = useState<string | null>(null);
  const [activeDossier, setActiveDossier] = useState<BlueprintDossier | null>(null);
  const [activeStages, setActiveStages] = useState<StageSummary[]>([]);

  // Live SSE streaming state
  const [isRunning, setIsRunning] = useState(false);
  const [activeStageId, setActiveStageId] = useState<string | null>(null);
  const [liveStageMap, setLiveStageMap] = useState<Record<string, StageSummary>>({});
  const [liveModelUsed, setLiveModelUsed] = useState<string>('gemini-4-hydrogen');
  const [liveEvidence, setLiveEvidence] = useState<LiveEvidenceHighlight[]>([]);
  const [runError, setRunError] = useState<string | null>(null);
  const [wasCancelled, setWasCancelled] = useState(false);
  const [lastSubmittedBrief, setLastSubmittedBrief] = useState<ProjectBrief | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const refreshWorkspaces = useCallback(async (uid: string) => {
    setLoadingWorkspaces(true);
    try {
      const items = await listUserWorkspaces(uid);
      setWorkspaces(items);
    } catch {
      setAuthError('Unable to load saved workspaces from Firestore.');
    } finally {
      setLoadingWorkspaces(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (user?.uid) {
      void refreshWorkspaces(user.uid);
    } else {
      setWorkspaces([]);
    }
  }, [authReady, user?.uid, refreshWorkspaces]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Google Sign-In was cancelled or failed.'
      );
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOutUser();
    setWorkspaces([]);
    if (activeWorkspace && !activeWorkspace.isDemo) {
      setActiveWorkspace(null);
      setActiveDossier(null);
      setView('home');
    }
  };

  const handleOpenDemo = async () => {
    setMobileMenuOpen(false);
    try {
      const demo = await fetchDemoWorkspace();
      setActiveWorkspace(demo.workspace);
      setActiveDossier(demo.dossier);
      setActiveStages(demo.stageSummaries);
      setView('dossier');
    } catch {
      // Fallback to bundled client fixture if offline
      setActiveWorkspace(DEMO_WORKSPACE);
      setActiveDossier(DEMO_DOSSIER);
      setActiveStages(DEMO_STAGE_SUMMARIES);
      setView('dossier');
    }
  };

  const handleStartNewIntake = (presetBrief?: ProjectBrief) => {
    setMobileMenuOpen(false);
    setEditingWorkspaceId(null);
    setIntakeInitialBrief(presetBrief);
    setView('intake');
  };

  const handleEditCurrentBrief = () => {
    if (!activeWorkspace || activeWorkspace.isDemo) return;
    setEditingWorkspaceId(activeWorkspace.id);
    setIntakeInitialBrief(activeWorkspace.brief);
    setView('intake');
  };

  const executeAgentRun = async (workspace: WorkspaceRecord, brief: ProjectBrief) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLastSubmittedBrief(brief);
    setActiveWorkspace(workspace);
    setIsRunning(true);
    setRunError(null);
    setWasCancelled(false);
    setActiveStageId('validate_brief');
    setLiveStageMap({});
    setLiveEvidence([]);
    setView('running');

    let idToken: string | null = null;
    if (user) {
      try {
        idToken = await user.getIdToken();
      } catch {
        idToken = null;
      }
      if (!workspace.isDemo) {
        try {
          await updateUserWorkspaceStatus(user.uid, workspace.id, { status: 'running' });
        } catch {
          // non-blocking status update
        }
      }
    }

    let completedDossier: BlueprintDossier | null = null;
    let completedStages: StageSummary[] = [];
    let completedRunId = '';
    let completedDuration = 0;

    try {
      await streamBlueprintRun({
        workspaceId: workspace.id,
        brief,
        idToken,
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === 'run_started') {
            setLiveModelUsed(event.modelUsed);
          } else if (event.type === 'stage_started') {
            setActiveStageId(event.stage);
            setLiveStageMap((prev) => ({
              ...prev,
              [event.stage]: {
                stage: event.stage,
                label: event.label,
                status: 'running',
                durationMs: 0,
                summary: event.description,
              },
            }));
          } else if (event.type === 'stage_completed') {
            setLiveStageMap((prev) => ({
              ...prev,
              [event.stage]: {
                stage: event.stage,
                label: event.label,
                status: 'completed',
                durationMs: event.durationMs,
                summary: event.summary,
              },
            }));
          } else if (event.type === 'evidence_found') {
            setLiveEvidence((prev) => [...prev, ...event.highlights]);
          } else if (event.type === 'run_completed') {
            completedDossier = event.dossier;
            completedStages = event.stageSummaries;
            completedRunId = event.runId;
            completedDuration = event.durationMs;
          } else if (event.type === 'run_error') {
            setRunError(event.message);
          }
        },
      });

      if (completedDossier) {
        const finalDossier: BlueprintDossier = completedDossier;
        setActiveDossier(finalDossier);
        setActiveStages(completedStages);
        const updatedWs: WorkspaceRecord = {
          ...workspace,
          status: 'completed',
          latestRunId: completedRunId,
          latestSummary: finalDossier.problemBrief.summary.slice(0, 500),
          updatedAt: new Date().toISOString(),
        };
        setActiveWorkspace(updatedWs);

        if (user && !workspace.isDemo) {
          await saveCompletedUserRun(user.uid, workspace.id, {
            runId: completedRunId,
            durationMs: completedDuration,
            stageSummaries: completedStages,
            dossier: finalDossier,
          });
          await refreshWorkspaces(user.uid);
        }
        setView('dossier');
      }
    } catch (error) {
      if (controller.signal.aborted) {
        setWasCancelled(true);
        if (user && !workspace.isDemo) {
          void updateUserWorkspaceStatus(user.uid, workspace.id, { status: 'cancelled' });
        }
      } else {
        setRunError(error instanceof Error ? error.message : 'Agent workflow failed.');
        if (user && !workspace.isDemo) {
          void updateUserWorkspaceStatus(user.uid, workspace.id, { status: 'failed' });
        }
      }
    } finally {
      setIsRunning(false);
      setActiveStageId(null);
    }
  };

  const handleSubmitIntake = async (brief: ProjectBrief) => {
    let targetWorkspace: WorkspaceRecord;

    if (user) {
      if (editingWorkspaceId && activeWorkspace && activeWorkspace.id === editingWorkspaceId) {
        await updateUserWorkspaceBrief(user.uid, editingWorkspaceId, brief);
        targetWorkspace = {
          ...activeWorkspace,
          title: brief.title,
          track: brief.track,
          brief,
          updatedAt: new Date().toISOString(),
        };
      } else {
        targetWorkspace = await createUserWorkspace(user.uid, brief);
      }
      await refreshWorkspaces(user.uid);
    } else {
      const now = new Date().toISOString();
      targetWorkspace = {
        id: `ws-session-${Date.now().toString(36)}`,
        ownerId: 'guest-session',
        schemaVersion: 1,
        title: brief.title,
        track: brief.track,
        status: 'draft',
        brief,
        createdAt: now,
        updatedAt: now,
      };
    }

    setEditingWorkspaceId(null);
    await executeAgentRun(targetWorkspace, brief);
  };

  const handleOpenSavedWorkspace = async (workspace: WorkspaceRecord) => {
    setMobileMenuOpen(false);
    setActiveWorkspace(workspace);

    if (user && workspace.latestRunId) {
      const run = await loadUserWorkspaceRun(user.uid, workspace.id, workspace.latestRunId);
      if (run?.dossier) {
        setActiveDossier(run.dossier);
        setActiveStages(run.stageSummaries);
        setView('dossier');
        return;
      }
    }

    setEditingWorkspaceId(workspace.id);
    setIntakeInitialBrief(workspace.brief);
    setView('intake');
  };

  const handleDeleteWorkspace = async (workspace: WorkspaceRecord, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!user) return;
    await deleteUserWorkspace(user.uid, workspace.id);
    if (activeWorkspace?.id === workspace.id) {
      setActiveWorkspace(null);
      setActiveDossier(null);
      setView('home');
    }
    await refreshWorkspaces(user.uid);
  };

  const handleCancelRun = () => {
    abortRef.current?.abort();
  };

  const handleRetryRun = () => {
    if (activeWorkspace && lastSubmittedBrief) {
      void executeAgentRun(activeWorkspace, lastSubmittedBrief);
    }
  };

  const breadcrumbLabel =
    view === 'home'
      ? 'Workspace Home'
      : view === 'intake'
        ? 'Project Intake'
        : view === 'running'
          ? 'Live Agent Run'
          : activeWorkspace?.title || 'Engineering Dossier';

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Persistent Desktop Sidebar + Mobile Drawer */}
      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-30 w-[264px] bg-[#F1F5F9] border-r border-[#E2E8F0] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 flex items-center justify-between border-b border-[#E2E8F0] bg-white">
          <button
            type="button"
            onClick={() => {
              setView('home');
              setMobileMenuOpen(false);
            }}
            className="text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap"
          >
            BuildPilot
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1 text-[#475569] hover:text-[#0F172A]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <nav className="p-3 space-y-1 border-b border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => {
              setView('home');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              view === 'home'
                ? 'bg-white text-[#1D4ED8] shadow-2xs'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
            Workspace Home
          </button>
          <button
            type="button"
            onClick={() => handleStartNewIntake()}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              view === 'intake'
                ? 'bg-white text-[#1D4ED8] shadow-2xs'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            New Blueprint
          </button>
          <button
            type="button"
            onClick={() => void handleOpenDemo()}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              view === 'dossier' && activeWorkspace?.isDemo
                ? 'bg-white text-[#1D4ED8] shadow-2xs'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
            Demo Workspace
          </button>
        </nav>

        {/* Saved Workspaces History */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          <div className="px-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#475569]">Saved Workspaces</h2>
            {user && (
              <span className="text-xs font-mono tabular-nums text-[#64748B]">
                {workspaces.length}
              </span>
            )}
          </div>

          {!authReady ? (
            <p className="px-2 text-xs text-[#64748B]">Checking session...</p>
          ) : !user ? (
            <div className="px-2 py-2 space-y-2">
              <p className="text-xs text-[#475569] leading-relaxed">
                Sign in with Google to save private workspaces and run history in Cloud Firestore.
              </p>
              {isFirebaseConfigured && (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign in with Google
                </button>
              )}
            </div>
          ) : loadingWorkspaces ? (
            <p className="px-2 text-xs text-[#64748B]">Loading saved workspaces...</p>
          ) : workspaces.length === 0 ? (
            <p className="px-2 text-xs text-[#64748B] leading-relaxed">
              No saved workspaces yet. Create your first project blueprint to persist results.
            </p>
          ) : (
            <ul className="space-y-1">
              {workspaces.map((ws) => {
                const selected = activeWorkspace?.id === ws.id && view === 'dossier';
                return (
                  <li key={ws.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => void handleOpenSavedWorkspace(ws)}
                      className={`w-full text-left px-3 py-2 pr-8 rounded-md transition-colors space-y-0.5 ${
                        selected
                          ? 'bg-white text-[#1D4ED8] shadow-2xs'
                          : 'text-[#0F172A] hover:bg-white/70'
                      }`}
                    >
                      <div className="text-xs font-medium truncate">{ws.title}</div>
                      <div className="text-[11px] text-[#64748B] truncate">
                        {ws.status} · {ws.updatedAt.slice(0, 10)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => void handleDeleteWorkspace(ws, e)}
                      aria-label={`Delete workspace ${ws.title}`}
                      className="absolute right-2 top-2.5 p-1 text-[#64748B] hover:text-[#B91C1C] opacity-70 hover:opacity-100 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {authError && (
            <p role="alert" className="px-2 text-xs text-[#B91C1C]">
              {authError}
            </p>
          )}
        </div>

        {/* Account Footer */}
        <div className="p-3 border-t border-[#E2E8F0] bg-white">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#0F172A] truncate">
                  {user.displayName || 'Authenticated User'}
                </p>
                <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                className="p-1.5 text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] rounded-md shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-[#64748B]">
              Hack2Skill · Build an AI Agent That Gets Things Done
            </p>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="h-14 px-6 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-8 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open workspace navigation"
              className="lg:hidden p-1.5 -ml-1.5 text-[#475569] hover:text-[#0F172A]"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="text-sm font-medium text-[#475569] truncate">
              BuildPilot <span aria-hidden="true">/</span>{' '}
              <span className="text-[#0F172A] font-semibold">{breadcrumbLabel}</span>
            </span>
          </div>

          <nav aria-label="Primary sections" className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]">
            <button
              type="button"
              onClick={() => setView('home')}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => handleStartNewIntake()}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Intake
            </button>
            <button
              type="button"
              onClick={() => void handleOpenDemo()}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Demo Dossier
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleStartNewIntake()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Create Project Blueprint
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-8 lg:p-10">
          {view === 'home' && (
            <div className="max-w-5xl mx-auto space-y-12">
              {/* Hero */}
              <section className="space-y-5 pt-2">
                <p className="text-xs font-medium text-[#1D4ED8]">
                  BuildPilot · Build an AI Agent That Gets Things Done
                </p>
                <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#0F172A] max-w-3xl leading-tight">
                  From hackathon problem statement to evidence-backed engineering execution plan.
                </h1>
                <p className="text-base text-[#475569] max-w-2xl leading-relaxed">
                  Give BuildPilot your problem statement, judging rubric, time limit, and team
                  constraints. Its bounded 13-stage agent researches authoritative documentation via
                  Google Search grounding and delivers a verified architecture, execution backlog,
                  deterministic readiness gate, and downloadable 7-file submission pack.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleStartNewIntake()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
                  >
                    Create Project Blueprint
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOpenDemo()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                  >
                    Open Demo Workspace
                  </button>
                </div>
              </section>

              {/* 8 Structured Outputs Summary Grid */}
              <section aria-labelledby="outputs-heading" className="space-y-4">
                <h2 id="outputs-heading" className="text-lg font-semibold text-[#0F172A]">
                  Eight Verified Deliverables Produced Every Run
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#E2E8F0] bg-white rounded-lg overflow-hidden">
                  {[
                    ['01. Problem Brief', 'Target users, constraints, explicit assumptions, and measurable outcomes.'],
                    ['02. Solution Spec', 'Product concept, user journey, MVP features, and realistic out-of-scope limits.'],
                    ['03. Evidence Ledger', 'Canonical HTTPS URLs, domain classification, findings, and supported decisions.'],
                    ['04. System Architecture', 'Mermaid topology & workflow diagrams, API contracts, and security boundaries.'],
                    ['05. Execution Plan', 'Milestones, dependency-ordered tasks, complexity bands, and critical path.'],
                    ['06. Quality Plan', 'Offline test suites, security controls, WCAG AA criteria, and failure recovery.'],
                    ['07. Rubric Matrix', 'Every supplied judging criterion mapped to modules, tests, and evidence.'],
                    ['08. Submission Pack', 'Downloadable ZIP of README, SOLUTION, ARCHITECTURE, EXECUTION, TEST, SECURITY, and DEMO.'],
                  ].map(([title, desc]) => (
                    <div key={title} className="p-5 border-r border-b border-[#E2E8F0] space-y-1.5">
                      <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
                      <p className="text-xs text-[#475569] leading-relaxed">{desc}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Quick-Start Sample Briefs */}
              <section aria-labelledby="examples-heading" className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="examples-heading" className="text-lg font-semibold text-[#0F172A]">
                    Start From a Sample Hackathon Brief
                  </h2>
                  <span className="text-xs text-[#475569]">
                    Pre-fills structured intake with all 6 Hack2Skill judging criteria
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {SAMPLE_BRIEF_PRESETS.map((preset) => (
                    <article
                      key={preset.id}
                      className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <p className="text-xs text-[#475569]">
                          {preset.category} · {preset.brief.timeBudgetHours}h · {preset.brief.teamSize} engineers
                        </p>
                        <h3 className="text-sm font-semibold text-[#0F172A] leading-snug">
                          {preset.brief.title}
                        </h3>
                        <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                          {preset.brief.problemStatement}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStartNewIntake(preset.brief)}
                        className="self-start text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-4 whitespace-nowrap"
                      >
                        Use This Brief
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          )}

          {view === 'intake' && (
            <IntakeForm
              initialBrief={intakeInitialBrief}
              editingWorkspaceTitle={editingWorkspaceId ? activeWorkspace?.title : undefined}
              isSubmitting={isRunning}
              onSubmit={(brief) => void handleSubmitIntake(brief)}
              onCancel={() => setView(activeDossier ? 'dossier' : 'home')}
            />
          )}

          {view === 'running' && (
            <LiveRunTimeline
              workspaceTitle={activeWorkspace?.title || 'Generating Engineering Blueprint'}
              modelUsed={liveModelUsed}
              isRunning={isRunning}
              activeStageId={activeStageId}
              stageMap={liveStageMap}
              evidenceHighlights={liveEvidence}
              errorMessage={runError}
              wasCancelled={wasCancelled}
              onCancelRun={handleCancelRun}
              onRetryRun={handleRetryRun}
              onOpenDemo={() => void handleOpenDemo()}
            />
          )}

          {view === 'dossier' && activeDossier && (
            <DossierView
              dossier={activeDossier}
              stageSummaries={activeStages}
              humanApprovals={activeWorkspace?.brief.humanApprovals}
              onUpdateApprovals={(nextApprovals: HumanApprovals) => {
                if (!activeWorkspace) return;
                const updatedBrief: ProjectBrief = {
                  ...activeWorkspace.brief,
                  humanApprovals: nextApprovals,
                };
                const updatedWorkspace: WorkspaceRecord = {
                  ...activeWorkspace,
                  brief: updatedBrief,
                  updatedAt: new Date().toISOString(),
                };
                setActiveWorkspace(updatedWorkspace);
                if (user && !activeWorkspace.isDemo) {
                  void updateUserWorkspaceBrief(user.uid, activeWorkspace.id, updatedBrief);
                }
              }}
              onEditBrief={handleEditCurrentBrief}
              onRerun={() => {
                if (activeWorkspace && !activeWorkspace.isDemo) {
                  void executeAgentRun(activeWorkspace, activeWorkspace.brief);
                }
              }}
              onStartOwnWorkspace={() => handleStartNewIntake()}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;

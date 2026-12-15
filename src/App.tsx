import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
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
import { HomeView } from './components/HomeView';
import { TopHeader } from './components/layout/TopHeader';
import { WorkspaceSidebar, type AppView } from './components/layout/WorkspaceSidebar';
import { BackgroundCanvas } from './components/layout/BackgroundCanvas';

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

  const handleUpdateApprovals = (nextApprovals: HumanApprovals) => {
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
  };

  const handleGoHome = () => {
    setView('home');
    setMobileMenuOpen(false);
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
    <div className="min-h-screen flex bg-white text-[#0F172A]">
      <WorkspaceSidebar
        view={view}
        mobileMenuOpen={mobileMenuOpen}
        user={user}
        authReady={authReady}
        authError={authError}
        isFirebaseConfigured={isFirebaseConfigured}
        workspaces={workspaces}
        loadingWorkspaces={loadingWorkspaces}
        activeWorkspace={activeWorkspace}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
        onGoHome={handleGoHome}
        onStartNewIntake={() => handleStartNewIntake()}
        onOpenDemo={() => void handleOpenDemo()}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onOpenSavedWorkspace={(ws) => void handleOpenSavedWorkspace(ws)}
        onDeleteWorkspace={(ws, e) => void handleDeleteWorkspace(ws, e)}
      />

      <div className="relative flex-1 flex flex-col min-w-0 bg-[#FAFBFD]">
        <BackgroundCanvas />
        <TopHeader
          breadcrumbLabel={breadcrumbLabel}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onGoHome={() => setView('home')}
          onStartNewIntake={() => handleStartNewIntake()}
        />

        <main className="relative z-10 flex-1 px-6 py-6 md:px-10 md:py-8">
          <div key={`${view}-${activeWorkspace?.id ?? 'root'}`} className="animate-view-enter">
            {view === 'home' && (
              <HomeView
                onStartNewIntake={handleStartNewIntake}
                onOpenDemo={() => void handleOpenDemo()}
              />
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
                onCancelRun={() => abortRef.current?.abort()}
                onRetryRun={() => {
                  if (activeWorkspace && lastSubmittedBrief) {
                    void executeAgentRun(activeWorkspace, lastSubmittedBrief);
                  }
                }}
                onOpenDemo={() => void handleOpenDemo()}
              />
            )}

            {view === 'dossier' && activeDossier && (
              <DossierView
                dossier={activeDossier}
                stageSummaries={activeStages}
                humanApprovals={activeWorkspace?.brief.humanApprovals}
                onUpdateApprovals={handleUpdateApprovals}
                onEditBrief={handleEditCurrentBrief}
                onRerun={() => {
                  if (activeWorkspace && !activeWorkspace.isDemo) {
                    void executeAgentRun(activeWorkspace, activeWorkspace.brief);
                  }
                }}
                onStartOwnWorkspace={() => handleStartNewIntake()}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;

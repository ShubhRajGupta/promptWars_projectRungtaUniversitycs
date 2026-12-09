import React from 'react';
import type { User } from 'firebase/auth';
import {
  Compass,
  FilePlus2,
  FolderKanban,
  LogIn,
  LogOut,
  Trash2,
  X,
} from 'lucide-react';
import type { WorkspaceRecord } from '../../../shared/schemas';

export type AppView = 'home' | 'intake' | 'running' | 'dossier';

interface WorkspaceSidebarProps {
  view: AppView;
  mobileMenuOpen: boolean;
  user: User | null;
  authReady: boolean;
  authError: string | null;
  isFirebaseConfigured: boolean;
  workspaces: WorkspaceRecord[];
  loadingWorkspaces: boolean;
  activeWorkspace: WorkspaceRecord | null;
  onCloseMobileMenu: () => void;
  onGoHome: () => void;
  onStartNewIntake: () => void;
  onOpenDemo: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSavedWorkspace: (workspace: WorkspaceRecord) => void;
  onDeleteWorkspace: (workspace: WorkspaceRecord, event: React.MouseEvent) => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  view,
  mobileMenuOpen,
  user,
  authReady,
  authError,
  isFirebaseConfigured,
  workspaces,
  loadingWorkspaces,
  activeWorkspace,
  onCloseMobileMenu,
  onGoHome,
  onStartNewIntake,
  onOpenDemo,
  onSignIn,
  onSignOut,
  onOpenSavedWorkspace,
  onDeleteWorkspace,
}) => {
  return (
    <aside
      aria-label="Workspace navigation"
      className={`fixed inset-y-0 left-0 z-30 w-[264px] bg-[#F1F5F9] border-r border-[#E2E8F0] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="h-14 px-5 flex items-center justify-between border-b border-[#E2E8F0] bg-white">
        <button
          type="button"
          onClick={onGoHome}
          className="text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap"
        >
          BuildPilot
        </button>
        <button
          type="button"
          onClick={onCloseMobileMenu}
          aria-label="Close navigation menu"
          className="lg:hidden p-1 text-[#475569] hover:text-[#0F172A]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <nav className="p-3 space-y-1 border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={onGoHome}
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
          onClick={onStartNewIntake}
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
          onClick={onOpenDemo}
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
                onClick={onSignIn}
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
                    onClick={() => onOpenSavedWorkspace(ws)}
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
                    onClick={(e) => onDeleteWorkspace(ws, e)}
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
              onClick={onSignOut}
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
  );
};

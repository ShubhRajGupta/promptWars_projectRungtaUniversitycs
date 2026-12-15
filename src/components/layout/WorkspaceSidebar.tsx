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
      className={`fixed inset-y-0 left-0 z-30 w-[240px] bg-[#F8FAFC] border-r border-[#E2E8F0] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="h-13 px-4 flex items-center justify-between border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={onGoHome}
          className="text-sm font-bold tracking-tight text-[#0F172A] whitespace-nowrap"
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

      <nav className="p-2.5 space-y-0.5">
        <button
          type="button"
          onClick={onGoHome}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            view === 'home'
              ? 'bg-white text-[#1D4ED8] border border-[#E2E8F0]'
              : 'text-[#475569] hover:text-[#0F172A] hover:bg-white/60 border border-transparent'
          }`}
        >
          <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
          Home
        </button>
        <button
          type="button"
          onClick={onStartNewIntake}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            view === 'intake'
              ? 'bg-white text-[#1D4ED8] border border-[#E2E8F0]'
              : 'text-[#475569] hover:text-[#0F172A] hover:bg-white/60 border border-transparent'
          }`}
        >
          <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          New Blueprint
        </button>
        <button
          type="button"
          onClick={onOpenDemo}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            view === 'dossier' && activeWorkspace?.isDemo
              ? 'bg-white text-[#1D4ED8] border border-[#E2E8F0]'
              : 'text-[#475569] hover:text-[#0F172A] hover:bg-white/60 border border-transparent'
          }`}
        >
          <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
          Demo Dossier
        </button>
      </nav>

      {/* Saved Workspaces */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 border-t border-[#E2E8F0] space-y-2">
        <div className="px-2 flex items-center justify-between">
          <h2 className="text-xs font-medium text-[#64748B]">Workspaces</h2>
          {user && (
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {workspaces.length}
            </span>
          )}
        </div>

        {!authReady ? (
          <p className="px-2 text-xs text-[#64748B]">Checking session...</p>
        ) : !user ? (
          <div className="px-2 space-y-2.5">
            <p className="text-xs text-[#64748B] leading-relaxed">
              Sign in to save workspaces and history.
            </p>
            {isFirebaseConfigured && (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                Sign in with Google
              </button>
            )}
          </div>
        ) : loadingWorkspaces ? (
          <p className="px-2 text-xs text-[#64748B]">Loading...</p>
        ) : workspaces.length === 0 ? (
          <p className="px-2 text-xs text-[#64748B]">No saved workspaces yet.</p>
        ) : (
          <ul className="space-y-0.5">
            {workspaces.map((ws) => {
              const selected = activeWorkspace?.id === ws.id && view === 'dossier';
              return (
                <li key={ws.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => onOpenSavedWorkspace(ws)}
                    className={`w-full text-left px-2.5 py-2 pr-8 rounded-md transition-colors ${
                      selected
                        ? 'bg-white text-[#1D4ED8] border border-[#E2E8F0]'
                        : 'text-[#0F172A] hover:bg-white/60 border border-transparent'
                    }`}
                  >
                    <div className="text-xs font-medium truncate">{ws.title}</div>
                    <div className="text-[11px] text-[#64748B] truncate font-mono tabular-nums">
                      {ws.status} · {ws.updatedAt.slice(0, 10)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onDeleteWorkspace(ws, e)}
                    aria-label={`Delete workspace ${ws.title}`}
                    className="absolute right-1.5 top-2 p-1 text-[#94A3B8] hover:text-[#B91C1C] opacity-0 group-hover:opacity-100 focus:opacity-100 rounded transition-opacity"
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

      {/* Account Footer (only rendered when signed in) */}
      {user && (
        <div className="p-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#0F172A] truncate">
              {user.displayName || 'Account'}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            className="p-1.5 text-[#475569] hover:text-[#0F172A] rounded-md shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </aside>
  );
};

import React from 'react';
import { Menu } from 'lucide-react';

interface TopHeaderProps {
  breadcrumbLabel: string;
  onOpenMobileMenu: () => void;
  onGoHome: () => void;
  onStartNewIntake: () => void;
  onOpenDemo: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  breadcrumbLabel,
  onOpenMobileMenu,
  onGoHome,
  onStartNewIntake,
  onOpenDemo,
}) => {
  return (
    <header className="h-14 px-6 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-8 sticky top-0 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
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

      <nav
        aria-label="Primary sections"
        className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]"
      >
        <button
          type="button"
          onClick={onGoHome}
          className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
        >
          Overview
        </button>
        <button
          type="button"
          onClick={onStartNewIntake}
          className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
        >
          Intake
        </button>
        <button
          type="button"
          onClick={onOpenDemo}
          className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
        >
          Demo Dossier
        </button>
      </nav>

      <div className="shrink-0">
        <button
          type="button"
          onClick={onStartNewIntake}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          Create Project Blueprint
        </button>
      </div>
    </header>
  );
};

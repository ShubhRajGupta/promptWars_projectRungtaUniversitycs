import React, { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';

interface TopHeaderProps {
  breadcrumbLabel: string;
  onOpenMobileMenu: () => void;
  onGoHome: () => void;
  onStartNewIntake: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  breadcrumbLabel,
  onOpenMobileMenu,
  onGoHome,
  onStartNewIntake,
}) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`h-13 px-6 bg-white/85 backdrop-blur-md border-b flex items-center justify-between gap-6 sticky top-0 z-20 transition-[border-color,box-shadow] duration-200 ${
        scrolled
          ? 'border-[#CBD5E1] shadow-[0_4px_16px_-12px_rgba(15,23,42,0.18)]'
          : 'border-[#E2E8F0]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open workspace navigation"
          className="lg:hidden p-1.5 -ml-1.5 text-[#475569] hover:text-[#0F172A] transition-colors"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="text-[#64748B] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 bp-underline-slide"
          >
            BuildPilot
          </button>
          <span className="text-[#CBD5E1]" aria-hidden="true">/</span>
          <span className="font-medium text-[#0F172A] truncate">{breadcrumbLabel}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onStartNewIntake}
        className="bp-btn-sheen px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap shrink-0"
      >
        New Blueprint
      </button>
    </header>
  );
};

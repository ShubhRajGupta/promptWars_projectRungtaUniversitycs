import React, { useEffect, useRef } from 'react';

/**
 * Ambient architectural background for the BuildPilot workspace:
 * - Soft drifting cobalt/slate aurora mesh orbs (GPU transform only)
 * - Masked precision engineering grid with cursor-illuminated highlight
 * - Subtle drafting arcs & animated trace beam SVG
 * - Matte micro-grain texture overlay
 */
export const BackgroundCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handlePointerMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--bg-mx', `${event.clientX - rect.left}px`);
      el.style.setProperty('--bg-my', `${event.clientY - rect.top}px`);
      el.style.setProperty('--bg-m-opacity', '1');
    };

    const handlePointerLeave = () => {
      el.style.setProperty('--bg-m-opacity', '0');
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 lg:left-[240px] z-0 overflow-hidden select-none"
    >
      {/* 1. Ambient Drifting Aurora Mesh Orbs */}
      <div className="bp-bg-orb-a absolute -top-36 -right-24 w-[520px] h-[520px] rounded-full" />
      <div className="bp-bg-orb-b absolute top-[42%] -left-32 w-[460px] h-[460px] rounded-full" />
      <div className="bp-bg-orb-c absolute -bottom-40 right-[18%] w-[420px] h-[420px] rounded-full" />

      {/* 2. Precision Architectural Grid with Edge Mask */}
      <div className="bp-canvas-grid absolute inset-0" />

      {/* 3. Cursor-Illuminated Blueprint Grid Highlight */}
      <div className="bp-canvas-cursor-grid absolute inset-0" />

      {/* 4. Subtle Architectural Drafting Arcs & Animated Trace Beam */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="bp-beam-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0" />
            <stop offset="50%" stopColor="#1D4ED8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Precision compass arcs */}
        <circle
          cx="1040"
          cy="140"
          r="260"
          stroke="#1D4ED8"
          strokeOpacity="0.065"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <circle
          cx="1040"
          cy="140"
          r="390"
          stroke="#0F172A"
          strokeOpacity="0.04"
          strokeWidth="1"
        />
        <circle
          cx="120"
          cy="680"
          r="240"
          stroke="#1D4ED8"
          strokeOpacity="0.055"
          strokeWidth="1"
        />

        {/* Subtle vector routing curve + animated data pulse */}
        <path
          d="M -40 520 C 260 440, 440 220, 760 210 S 1060 110, 1260 60"
          stroke="#1D4ED8"
          strokeOpacity="0.07"
          strokeWidth="1"
        />
        <path
          d="M -40 520 C 260 440, 440 220, 760 210 S 1060 110, 1260 60"
          stroke="url(#bp-beam-grad)"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="bp-trace-beam"
        />

        {/* Drafting coordinate crosshairs */}
        <g stroke="#1D4ED8" strokeOpacity="0.16" strokeWidth="1">
          <path d="M 754 210 H 766 M 760 204 V 216" />
          <path d="M 1034 140 H 1046 M 1040 134 V 146" />
          <path d="M 274 446 H 286 M 280 440 V 452" />
        </g>
      </svg>

      {/* 5. Ultra-Subtle Tactile Matte Grain */}
      <div className="bp-canvas-grain absolute inset-0" />
    </div>
  );
};

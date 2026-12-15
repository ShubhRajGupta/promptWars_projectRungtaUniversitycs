import React, { useEffect, useRef, useState } from 'react';

interface SpotlightSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Cursor-tracking radial spotlight surface (0 React re-renders per mousemove;
 * updates CSS custom properties directly on the DOM node).
 */
export const SpotlightSurface: React.FC<SpotlightSurfaceProps> = ({
  children,
  className = '',
  onMouseMove,
  onMouseLeave,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
      el.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
      el.style.setProperty('--spot-opacity', '1');
    }
    onMouseMove?.(event);
  };

  const handleMouseLeave = (event: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el) {
      el.style.setProperty('--spot-opacity', '0');
    }
    onMouseLeave?.(event);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`bp-spotlight ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
}

/**
 * Subtle magnetic button that leans a few pixels toward the pointer on hover
 * and springs back cleanly on mouse leave.
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  strength = 4,
  className = '',
  onMouseMove,
  onMouseLeave,
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);

  const handleMouseMove = (event: React.MouseEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const relX = (event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
      const relY = (event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
      el.style.transform = `translate3d(${(relX * strength).toFixed(2)}px, ${(relY * strength).toFixed(2)}px, 0)`;
    }
    onMouseMove?.(event);
  };

  const handleMouseLeave = (event: React.MouseEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (el) {
      el.style.transform = '';
    }
    onMouseLeave?.(event);
  };

  return (
    <button
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={className}
      {...rest}
    >
      {children}
    </button>
  );
};

interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  className?: string;
}

/**
 * Smoothly counts tabular figures up to the target value on mount/change.
 * Falls back immediately in reduced-motion or non-visual test environments.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 420,
  className = '',
}) => {
  const prefersReduced =
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [display, setDisplay] = useState<number>(value);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      prevValueRef.current = value;
      return;
    }

    const startVal = prevValueRef.current === value ? 0 : prevValueRef.current;
    const delta = value - startVal;
    if (delta === 0) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + delta * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevValueRef.current = value;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, prefersReduced]);

  return <span className={`font-mono tabular-nums ${className}`}>{display}</span>;
};

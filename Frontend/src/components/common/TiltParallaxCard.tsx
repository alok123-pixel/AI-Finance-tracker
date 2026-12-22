import { type CSSProperties, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

interface TiltParallaxCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}

const DEFAULT_STYLE = {
  '--tilt-rx': '0deg',
  '--tilt-ry': '0deg',
  '--px': '0',
  '--py': '0',
  '--glow-x': '50%',
  '--glow-y': '50%',
  '--glow-opacity': '0',
} as CSSProperties;

/**
 * Interactive 3D tilt and multi-layer parallax card driven by CSS custom properties
 * so pointer movement stays smooth at 60fps without React re-renders.
 */
export function TiltParallaxCard({
  children,
  className = '',
  maxTilt = 9,
}: TiltParallaxCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const updateVars = useCallback(
    (rx: number, ry: number, px: number, py: number, glowX: number, glowY: number, glowOpacity: number) => {
      const el = cardRef.current;
      if (!el) return;
      el.style.setProperty('--tilt-rx', `${rx.toFixed(2)}deg`);
      el.style.setProperty('--tilt-ry', `${ry.toFixed(2)}deg`);
      el.style.setProperty('--px', px.toFixed(4));
      el.style.setProperty('--py', py.toFixed(4));
      el.style.setProperty('--glow-x', `${glowX.toFixed(1)}%`);
      el.style.setProperty('--glow-y', `${glowY.toFixed(1)}%`);
      el.style.setProperty('--glow-opacity', String(glowOpacity));
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const el = cardRef.current;
      if (!el) return;

      const clientX = e.clientX;
      const clientY = e.clientY;

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }

      rafRef.current = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const normX = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
        const normY = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));

        const rx = -normY * 2 * maxTilt;
        const ry = normX * 2 * maxTilt;
        const glowX = (normX + 0.5) * 100;
        const glowY = (normY + 0.5) * 100;

        updateVars(rx, ry, normX * 2, normY * 2, glowX, glowY, 1);
      });
    },
    [maxTilt, updateVars]
  );

  const handlePointerEnter = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setIsHovered(true);
  }, []);

  const handlePointerLeave = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsHovered(false);
    updateVars(0, 0, 0, 0, 50, 50, 0);
  }, [updateVars]);

  return (
    <div
      ref={cardRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        ...DEFAULT_STYLE,
        transform:
          'perspective(950px) rotateX(var(--tilt-rx)) rotateY(var(--tilt-ry)) translateZ(0)',
        transformStyle: 'preserve-3d',
        transition: isHovered
          ? 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease, border-color 260ms ease'
          : 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 360ms ease, border-color 360ms ease',
      }}
      className={`fintara-tilt-card fintara-card group relative will-change-transform ${
        isHovered
          ? 'shadow-[0_22px_45px_-18px_rgba(2,44,34,0.18),0_4px_14px_-4px_rgba(16,185,129,0.12)]'
          : ''
      } ${className}`}
    >
      {/* Clipped spotlight & top edge highlight so outer card keeps preserve-3d intact */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: 'var(--glow-opacity)',
            background:
              'radial-gradient(340px circle at var(--glow-x) var(--glow-y), rgba(16, 185, 129, 0.12), rgba(210, 242, 226, 0.2) 32%, transparent 70%)',
          }}
        />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>

      <div
        className="relative"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {children}
      </div>
    </div>
  );
}

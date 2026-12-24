import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

export interface PillTabItem {
  label: string;
  to: string;
}

const DOCK_RADIUS = 135; // px influence radius for continuous macOS dock falloff
const MAX_LIFT_PX = 3.5;
const MAX_SCALE_BOOST = 0.14;
const SETTLE_TIMING = 'cubic-bezier(0.22, 1, 0.36, 1)';

export function TopPillNav({ items }: { items: PillTabItem[] }) {
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const rafRef = useRef<number | null>(null);

  const [pointerX, setPointerX] = useState<number | null>(null);

  const activeIndex = items.findIndex(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`)
  );

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const clientX = e.clientX;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    rafRef.current = requestAnimationFrame(() => {
      const nav = navRef.current;
      if (!nav) return;
      const rect = nav.getBoundingClientRect();
      setPointerX(clientX - rect.left);
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setPointerX(null);
  }, []);

  const getDockTransform = (index: number) => {
    const el = itemRefs.current[index];
    if (pointerX === null || !el) {
      return {
        transform: 'translate3d(0, 0px, 0) scale(1)',
        transition: `transform 360ms ${SETTLE_TIMING}, color 220ms ease`,
      };
    }

    const center = el.offsetLeft + el.offsetWidth / 2;
    const distance = Math.abs(pointerX - center);

    if (distance >= DOCK_RADIUS) {
      return {
        transform: 'translate3d(0, 0px, 0) scale(1)',
        transition: `transform 160ms ${SETTLE_TIMING}, color 220ms ease`,
      };
    }

    // Smooth cosine curve matching macOS Dock wave falloff
    const strength = (Math.cos((distance / DOCK_RADIUS) * Math.PI) + 1) / 2;
    const scale = 1 + strength * MAX_SCALE_BOOST;
    const lift = -(strength * MAX_LIFT_PX);

    return {
      transform: `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
      transition: `transform 110ms linear, color 220ms ease`,
    };
  };

  return (
    <nav
      ref={navRef}
      aria-label="Primary quick navigation"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative hidden items-center gap-1 rounded-full border border-zinc-200/80 bg-zinc-50/90 px-2 py-1 shadow-xs md:flex"
    >
      {items.map((tab, index) => {
        const isActive = index === activeIndex;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            style={getDockTransform(index)}
            className={`relative inline-flex origin-bottom items-center justify-center px-3.5 py-1.5 text-xs font-semibold will-change-transform ${
              isActive
                ? 'text-forest'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            {tab.label}
            {/* Subtle macOS-style active dot below label (no layout shift, no green pill box) */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-forest transition-all duration-300 ${
                isActive ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
              }`}
            />
          </NavLink>
        );
      })}
    </nav>
  );
}

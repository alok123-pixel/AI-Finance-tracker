import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

export interface PillTabItem {
  label: string;
  to: string;
}

const SPRING_TIMING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DOCK_TIMING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export function TopPillNav({ items }: { items: PillTabItem[] }) {
  const { pathname } = useLocation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });

  const activeIndex = items.findIndex(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`)
  );

  const measureIndicator = useCallback(() => {
    if (activeIndex < 0) {
      setIndicator((prev) => ({ ...prev, visible: false }));
      return;
    }

    const activeEl = itemRefs.current[activeIndex];
    if (!activeEl) return;

    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      visible: true,
    });
  }, [activeIndex]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measureIndicator());
    observer.observe(container);
    return () => observer.disconnect();
  }, [measureIndicator]);

  const getDockStyle = (index: number) => {
    if (hoveredIndex === null) {
      return {
        transform: 'translateY(0px) scale(1)',
        transitionTimingFunction: DOCK_TIMING,
      };
    }

    const distance = Math.abs(hoveredIndex - index);
    if (distance === 0) {
      return {
        transform: 'translateY(-3px) scale(1.13)',
        transitionTimingFunction: DOCK_TIMING,
      };
    }
    if (distance === 1) {
      return {
        transform: 'translateY(-1.5px) scale(1.055)',
        transitionTimingFunction: DOCK_TIMING,
      };
    }
    return {
      transform: 'translateY(0px) scale(1)',
      transitionTimingFunction: DOCK_TIMING,
    };
  };

  return (
    <nav
      ref={containerRef}
      aria-label="Primary quick navigation"
      onMouseLeave={() => setHoveredIndex(null)}
      className="relative hidden items-center gap-1 rounded-full border border-zinc-200/80 bg-zinc-50/90 p-1 shadow-xs md:flex"
    >
      {/* Smooth sliding emerald pill */}
      <span
        aria-hidden="true"
        style={{
          width: `${indicator.width}px`,
          transform: `translateX(${indicator.left}px)`,
          opacity: indicator.visible ? 1 : 0,
          transitionProperty: 'transform, width, opacity',
          transitionDuration: '320ms',
          transitionTimingFunction: SPRING_TIMING,
        }}
        className="pointer-events-none absolute left-0 top-1 bottom-1 rounded-full bg-emerald-500 shadow-sm shadow-emerald-600/25"
      />

      {items.map((tab, index) => {
        const isActive = index === activeIndex;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            onMouseEnter={() => setHoveredIndex(index)}
            style={getDockStyle(index)}
            className={`relative z-10 inline-flex origin-bottom items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[transform,color] duration-200 ${
              isActive
                ? 'text-white'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full bg-white transition-all duration-300 ${
                isActive ? 'scale-100 opacity-100' : 'w-0 scale-0 opacity-0'
              }`}
            />
            {tab.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

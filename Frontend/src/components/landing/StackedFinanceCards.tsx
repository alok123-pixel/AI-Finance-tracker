import {
  ArrowUpRight,
  BellRing,
  Cpu,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

interface StackCardData {
  id: string;
  theme: 'forest' | 'silver' | 'mint';
}

const DECK_CARDS: StackCardData[] = [
  { id: 'platinum-ledger', theme: 'forest' },
  { id: 'budget-shield', theme: 'silver' },
  { id: 'ai-pulse', theme: 'mint' },
];

const DEFAULT_PARALLAX = {
  '--deck-rx': '0deg',
  '--deck-ry': '0deg',
} as CSSProperties;

/**
 * Three standalone 3D stacked cards with continuous deck cycling,
 * hover fan-out separation, and cursor-tracked 3D tilt.
 */
export function StackedFinanceCards() {
  const [frontIndex, setFrontIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Gentle auto-cycle through the 3 stacked cards when not hovered
  useEffect(() => {
    if (isHovered) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const id = window.setInterval(() => {
      setFrontIndex((prev) => (prev + 1) % DECK_CARDS.length);
    }, 3400);

    return () => window.clearInterval(id);
  }, [isHovered]);

  const setTiltVars = useCallback((rx: number, ry: number) => {
    const el = wrapperRef.current;
    if (!el) return;
    el.style.setProperty('--deck-rx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--deck-ry', `${ry.toFixed(2)}deg`);
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const el = wrapperRef.current;
      if (!el) return;
      const clientX = e.clientX;
      const clientY = e.clientY;

      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width - 0.5) * 2));
        const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height - 0.5) * 2));
        setTiltVars(-ny * 8, nx * 10);
      });
    },
    [setTiltVars]
  );

  const handlePointerEnter = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setIsHovered(true);
  }, []);

  const handlePointerLeave = useCallback(() => {
    setIsHovered(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setTiltVars(0, 0);
  }, [setTiltVars]);

  // Compute 3D transform for each stack slot (0 = front, 1 = middle, 2 = back)
  const getSlotStyle = (slot: number): CSSProperties => {
    if (slot === 0) {
      return {
        zIndex: 30,
        opacity: 1,
        transform: isHovered
          ? 'translate3d(0px, -10px, 60px) rotateX(var(--deck-rx)) rotateY(var(--deck-ry)) rotateZ(0deg) scale(1.02)'
          : 'translate3d(0px, 0px, 40px) rotateX(var(--deck-rx)) rotateY(var(--deck-ry)) rotateZ(0deg) scale(1)',
      };
    }

    if (slot === 1) {
      return {
        zIndex: 20,
        opacity: isHovered ? 0.96 : 0.9,
        transform: isHovered
          ? 'translate3d(-74px, -22px, -20px) rotateX(var(--deck-rx)) rotateY(var(--deck-ry)) rotateZ(-7deg) scale(0.95)'
          : 'translate3d(-22px, -18px, -30px) rotateX(var(--deck-rx)) rotateY(var(--deck-ry)) rotateZ(-4deg) scale(0.94)',
      };
    }

    return {
      zIndex: 10,
      opacity: isHovered ? 0.92 : 0.78,
      transform: isHovered
        ? 'translate3d(74px, -26px, -60px) rotateX(var(--deck-rx)) rotateY(var(--deck-ry)) rotateZ(7deg) scale(0.91)'
        : 'translate3d(24px, -32px, -85px) rotateX(var(--deck-rx)) rotateY(var(--deck-ry)) rotateZ(4.5deg) scale(0.88)',
    };
  };

  return (
    <div className="flex flex-col items-center">
      {/* Containerless floating 3D stacked deck stage */}
      <div
        ref={wrapperRef}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          ...DEFAULT_PARALLAX,
          perspective: '1300px',
        }}
        className="relative flex h-[270px] w-full max-w-[460px] select-none items-center justify-center sm:h-[290px]"
      >
        {/* Subtle ambient emerald shadow glow floating under cards */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 h-16 w-72 rounded-full bg-emerald-950/15 blur-2xl transition-all duration-500"
          style={{
            transform: isHovered ? 'scale(1.12)' : 'scale(0.96)',
          }}
        />

        <div
          className="fintara-float-gentle relative h-[200px] w-[320px] sm:h-[214px] sm:w-[348px]"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {DECK_CARDS.map((card, index) => {
            const slot = (index - frontIndex + DECK_CARDS.length) % DECK_CARDS.length;
            const slotStyle = getSlotStyle(slot);

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setFrontIndex(index)}
                aria-label={`Focus card ${index + 1}`}
                style={{
                  ...slotStyle,
                  transition: isHovered
                    ? 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms ease, box-shadow 350ms ease'
                    : 'transform 820ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease, box-shadow 500ms ease',
                }}
                className={`absolute inset-0 cursor-pointer overflow-hidden rounded-[22px] p-5 text-left will-change-transform ${
                  card.theme === 'forest'
                    ? 'border border-emerald-700/40 bg-gradient-to-br from-[#033d2f] via-[#022c22] to-[#011c15] text-white shadow-[0_24px_48px_-16px_rgba(2,44,34,0.48)]'
                    : card.theme === 'silver'
                      ? 'fintara-silver-card border border-zinc-300/90 text-zinc-900 shadow-[0_22px_44px_-16px_rgba(2,44,34,0.22)]'
                      : 'border border-emerald-200/90 bg-gradient-to-br from-white via-[#f2fbf6] to-[#ddf3e7] text-zinc-900 shadow-[0_22px_44px_-16px_rgba(2,44,34,0.2)]'
                }`}
              >
                {/* Animated diagonal sheen across the front card */}
                {slot === 0 && (
                  <div
                    aria-hidden="true"
                    className="fintara-card-sheen pointer-events-none absolute inset-0"
                  />
                )}

                {card.theme === 'forest' && (
                  <div className="relative flex h-full flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-emerald-200/90">
                        FINTRACK PLATINUM
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                        <Sparkles className="h-3 w-3 text-emerald-300" />
                        AI Ledger
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="relative h-7 w-10 overflow-hidden rounded-md border border-amber-300/50 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-200 shadow-inner">
                        <div className="absolute inset-x-0 top-1/2 h-px bg-amber-900/35" />
                        <div className="absolute inset-y-0 left-1/3 w-px bg-amber-900/35" />
                        <div className="absolute inset-y-0 right-1/3 w-px bg-amber-900/35" />
                      </div>
                      <Cpu className="h-4 w-4 text-emerald-200/70" />
                      <span className="ml-auto text-lg font-bold tracking-tight text-white tabular-nums">
                        +$3,820.00
                      </span>
                    </div>

                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-[9px] font-medium uppercase tracking-widest text-emerald-200/70">
                          MONTHLY NET CASHFLOW
                        </p>
                        <p className="mt-0.5 font-mono text-xs tracking-[0.14em] text-emerald-50">
                          59.2% SAVED &bull; ON TRACK
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold italic text-emerald-300">
                        <ShieldCheck className="h-4 w-4" />
                        FINTARA
                      </span>
                    </div>
                  </div>
                )}

                {card.theme === 'silver' && (
                  <div className="relative flex h-full flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-600">
                        BUDGET GUARDRAIL
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-900">
                        <BellRing className="h-3 w-3 text-emerald-700" />
                        80% Alert Ready
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm font-semibold text-zinc-800">
                          Dining &amp; Lifestyle
                        </span>
                        <span className="text-sm font-bold text-forest tabular-nums">
                          $445 / $600
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200/80">
                        <div className="h-full w-[74%] rounded-full bg-gradient-to-r from-forest to-emerald-500" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-zinc-600">
                      <span className="font-medium">74.2% utilized this month</span>
                      <span className="font-bold text-emerald-800">$155 left</span>
                    </div>
                  </div>
                )}

                {card.theme === 'mint' && (
                  <div className="relative flex h-full flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-900/75">
                        AI SPENDING PULSE
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-forest px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        <ArrowUpRight className="h-3 w-3 text-emerald-300" />
                        +14% MoM
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-zinc-500">
                          Anomalies Flagged
                        </p>
                        <p className="mt-0.5 text-lg font-bold text-forest">
                          Zero Risk Spikes
                        </p>
                      </div>
                      <div className="flex items-end gap-1.5 pb-1">
                        {[34, 52, 44, 68, 48, 82].map((h, i) => (
                          <span
                            key={i}
                            style={{ height: `${Math.round(h * 0.45)}px` }}
                            className={`w-2.5 rounded-full ${
                              i === 5 ? 'bg-forest' : 'bg-emerald-400/70'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-zinc-600">
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                        <TrendingUp className="h-3.5 w-3.5" />
                        3-Month Baseline Verified
                      </span>
                      <span className="font-semibold text-zinc-700">Live Sync</span>
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtle dot switcher */}
      <div className="mt-3 flex items-center gap-2">
        {DECK_CARDS.map((c, idx) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFrontIndex(idx)}
            aria-label={`Show card ${idx + 1}`}
            className={`h-2 rounded-full transition-all duration-300 ${
              frontIndex === idx
                ? 'w-7 bg-forest'
                : 'w-2 bg-emerald-900/20 hover:bg-emerald-900/40'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

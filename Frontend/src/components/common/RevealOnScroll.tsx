import { type ReactNode, useEffect, useRef, useState } from 'react';

type RevealDirection = 'up' | 'left' | 'right' | 'scale';

interface RevealOnScrollProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  direction?: RevealDirection;
}

const HIDDEN_TRANSFORM: Record<RevealDirection, string> = {
  up: 'translate3d(0, 26px, 0) scale(0.985)',
  left: 'translate3d(-24px, 0, 0)',
  right: 'translate3d(24px, 0, 0)',
  scale: 'translate3d(0, 14px, 0) scale(0.95)',
};

/**
 * Reveals content once when scrolled into the viewport with GPU-friendly
 * opacity + transform transitions, respecting prefers-reduced-motion.
 */
export function RevealOnScroll({
  children,
  className = '',
  delayMs = 0,
  direction = 'up',
}: RevealOnScrollProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    ) {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -40px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible
          ? 'translate3d(0, 0, 0) scale(1)'
          : HIDDEN_TRANSFORM[direction],
        transition: `opacity 720ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms, transform 780ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`,
      }}
      className={`will-change-[opacity,transform] ${className}`}
    >
      {children}
    </div>
  );
}

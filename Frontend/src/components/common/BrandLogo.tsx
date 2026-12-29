import { useId } from 'react';
import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  showWordmark?: boolean;
}

export function BrandLogo({ to = '/', showWordmark = true }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `ft-bg-${uid}`;
  const accentGradId = `ft-acc-${uid}`;

  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-2.5 select-none focus:outline-none"
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm shadow-emerald-950/15 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 group-hover:shadow-md group-hover:shadow-emerald-950/25">
        <svg
          width="36"
          height="36"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="h-9 w-9"
        >
          <defs>
            <linearGradient
              id={bgGradId}
              x1="8"
              y1="4"
              x2="56"
              y2="60"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#065f46" />
              <stop offset="52%" stopColor="#022c22" />
              <stop offset="100%" stopColor="#011e17" />
            </linearGradient>
            <linearGradient
              id={accentGradId}
              x1="18"
              y1="16"
              x2="48"
              y2="44"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>

          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgGradId})`} />
          <rect
            x="2.75"
            y="2.75"
            width="58.5"
            height="58.5"
            rx="15.25"
            stroke="#ffffff"
            strokeOpacity="0.16"
            strokeWidth="1.5"
          />

          {/* Crisp Geometric "F" Monogram */}
          <path
            d="M19 46V21.5C19 18.4624 21.4624 16 24.5 16H42.5C44.433 16 46 17.567 46 19.5C46 21.433 44.433 23 42.5 23H26.5V30.5H37.5C39.433 30.5 41 32.067 41 34C41 35.933 39.433 37.5 37.5 37.5H26.5V46C26.5 48.0711 24.8211 49.75 22.75 49.75C20.6789 49.75 19 48.0711 19 46Z"
            fill="#ffffff"
            fillOpacity="0.96"
          />

          {/* Ascending Growth Pulse */}
          <path
            d="M32 45L39 38L43.5 41.5L50 33"
            stroke={`url(#${accentGradId})`}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* AI Spark Node */}
          <circle cx="50" cy="20" r="4" fill={`url(#${accentGradId})`} />
        </svg>
      </span>

      {showWordmark && (
        <span className="flex items-baseline gap-1 text-lg font-bold tracking-tight text-zinc-900">
          <span>FinTrack</span>
          <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text font-extrabold text-transparent">
            AI
          </span>
        </span>
      )}
    </Link>
  );
}

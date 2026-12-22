import { Link } from 'react-router-dom';

export function BrandLogo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest text-white shadow-sm transition-transform group-hover:scale-105">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 4h8a4 4 0 0 1 0 8H5V4Zm0 8h9a4 4 0 0 1 0 8H5v-8Z"
            fill="currentColor"
            fillOpacity="0.92"
          />
          <circle cx="17" cy="7" r="2.2" fill="#10b981" />
        </svg>
      </span>
      <span className="text-lg font-bold tracking-tight text-zinc-900">
        FinTrack <span className="text-emerald-600">AI</span>
      </span>
    </Link>
  );
}

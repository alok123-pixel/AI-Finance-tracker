import type { ReactNode } from 'react';
import { BrandLogo } from '../common/BrandLogo';

export function AuthLayout({
  eyebrow,
  title,
  accentWord,
  subtitle,
  children,
  footer,
}: {
  eyebrow?: string;
  title: string;
  accentWord?: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col justify-between fintara-hero-bg px-4 py-8">
      <div className="mx-auto flex w-full max-w-md flex-col items-center">
        <div className="mb-6">
          <BrandLogo />
        </div>

        <div className="fintara-card w-full p-7 sm:p-8">
          {eyebrow && (
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              {eyebrow}
            </span>
          )}

          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-[28px]">
            {title}{' '}
            {accentWord && (
              <span className="font-serif-italic text-emerald-900">
                {accentWord}
              </span>
            )}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500">{subtitle}</p>

          <div className="mt-6">{children}</div>
        </div>

        {footer && (
          <div className="mt-5 text-center text-sm text-zinc-600">{footer}</div>
        )}
      </div>

      <p className="mt-8 text-center text-xs text-zinc-400">
        FinTrack AI &bull; Private, backend-verified personal finance
      </p>
    </div>
  );
}

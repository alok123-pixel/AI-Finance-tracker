import {
  ArrowRight,
  BellRing,
  Bot,
  CalendarClock,
  PieChart,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { TiltParallaxCard } from '../components/common/TiltParallaxCard';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Wallet,
    title: 'Expense & Income Tracking',
    description:
      'Log daily cashflow with custom categories, search filters, CSV import, and instant CSV/PDF statement exports.',
  },
  {
    icon: PieChart,
    title: 'Smart Monthly Budgets',
    description:
      'Set category limits with configurable 80% and 100% alert thresholds backed by authoritative server math.',
  },
  {
    icon: CalendarClock,
    title: 'Automated Recurring Rules',
    description:
      'Schedule salaries, rent, and subscriptions once—idempotent jobs ensure entries never duplicate on retries.',
  },
  {
    icon: BellRing,
    title: 'Real-Time Socket Alerts',
    description:
      'Receive instant in-app threshold notifications and live dashboard refreshes the moment transactions change.',
  },
  {
    icon: Bot,
    title: 'AI Finance Assistant',
    description:
      'Get smart category suggestions, monthly narratives, budget tips, anomaly detection, and streaming Q&A.',
  },
  {
    icon: ShieldCheck,
    title: 'Private & Isolated by Design',
    description:
      'Strict per-user data isolation, JWT refresh token rotation, email verification, and audit-logged security.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Connect & Log',
    description:
      'Add transactions manually, import bank CSVs, or configure recurring bills in seconds.',
  },
  {
    step: '02',
    title: 'Understand Patterns',
    description:
      'Visualize monthly trends, category distributions, and AI-explained spending anomalies.',
  },
  {
    step: '03',
    title: 'Act With Confidence',
    description:
      'Stay ahead of budget thresholds with real-time alerts and tailored monthly summaries.',
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Hero + Floating Pill Navbar */}
      <div className="fintara-hero-bg pb-20 pt-5">
        <header className="sticky top-4 z-30 mx-auto max-w-4xl px-4">
          <nav className="fintara-pill-nav flex items-center justify-between rounded-full px-5 py-2.5">
            <BrandLogo />
            <div className="hidden items-center gap-7 text-sm font-medium text-zinc-600 md:flex">
              <a href="#overview" className="transition hover:text-zinc-900">
                Overview
              </a>
              <a href="#features" className="transition hover:text-zinc-900">
                Features
              </a>
              <a href="#how-it-works" className="transition hover:text-zinc-900">
                How It Works
              </a>
            </div>
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white transition hover:bg-forest-hover"
            >
              {isAuthenticated ? 'Dashboard' : 'Start for free'}
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-forest">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </nav>
        </header>

        <section className="mx-auto max-w-5xl px-6 pt-16 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/90 bg-white/90 px-3.5 py-1 text-xs font-semibold text-emerald-900 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            AI-Powered Personal Finance Manager
          </div>

          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
            Build a Smarter{' '}
            <span className="font-serif-italic text-emerald-950">
              Financial Future
            </span>{' '}
            With Clarity
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base text-zinc-600">
            Manage income, expenses, budgets, and recurring bills—understand your
            spending through analytics and an AI assistant you actually control.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-hover"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Start for free'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-6 py-3 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50"
            >
              Sign in to account
            </Link>
          </div>

          {/* Fintara-Inspired Embedded Dashboard Preview */}
          <div
            id="overview"
            className="mx-auto mt-14 max-w-4xl overflow-hidden rounded-2xl border border-zinc-200/90 bg-white text-left shadow-xl shadow-emerald-950/5"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70 px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <span className="rounded-full border border-zinc-200 bg-white px-4 py-0.5 text-[11px] font-medium text-zinc-500">
                fintrack.app/dashboard
              </span>
              <span className="text-[11px] font-semibold text-emerald-700">
                Live Sync
              </span>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-4">
              <div className="rounded-xl border border-zinc-100 bg-mint-surface/60 p-4">
                <span className="text-xs font-medium text-zinc-500">
                  Monthly Income
                </span>
                <p className="mt-1.5 text-xl font-bold text-zinc-900 tabular-nums">
                  $6,450.00
                </p>
                <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  +8.4% MoM
                </span>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-white p-4">
                <span className="text-xs font-medium text-zinc-500">
                  Monthly Expense
                </span>
                <p className="mt-1.5 text-xl font-bold text-zinc-900 tabular-nums">
                  $2,630.00
                </p>
                <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Within Budget
                </span>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-white p-4">
                <span className="text-xs font-medium text-zinc-500">
                  Net Cashflow
                </span>
                <p className="mt-1.5 text-xl font-bold text-zinc-900 tabular-nums">
                  +$3,820.00
                </p>
                <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  59.2% Saved
                </span>
              </div>
              <div className="rounded-xl bg-forest p-4 text-white">
                <span className="text-xs font-medium text-emerald-200">
                  AI Insight
                </span>
                <p className="mt-1.5 text-sm font-semibold leading-snug">
                  Dining spend is 14% lower than last month
                </p>
                <span className="mt-2 inline-block rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium text-emerald-100">
                  Informational
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Features Grid */}
      <section id="features" className="mx-auto max-w-5xl px-6 py-24">
        <div className="text-center">
          <span className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
            Features
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
            Everything Your Money Needs,{' '}
            <span className="font-serif-italic text-emerald-950">
              All in One Place.
            </span>
          </h2>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <TiltParallaxCard key={item.title} className="p-6">
                <span className="fintara-tilt-icon flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 group-hover:bg-forest group-hover:text-white group-hover:ring-emerald-900/20 group-hover:shadow-md group-hover:shadow-emerald-950/15">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="fintara-tilt-body">
                  <h3 className="mt-4 text-base font-semibold text-zinc-900 transition-colors duration-200 group-hover:text-forest">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-500">
                    {item.description}
                  </p>
                </div>
              </TiltParallaxCard>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-zinc-100 bg-mint-surface/60 py-20"
      >
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <span className="inline-flex rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              How It Works
            </span>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              Clearer Money Decisions in{' '}
              <span className="font-serif-italic text-emerald-950">
                Three Steps.
              </span>
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.step} className="fintara-card p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                  {s.step}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-zinc-900">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm text-zinc-500">{s.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-4xl px-6 py-20">
        <div className="rounded-2xl border border-dashed border-emerald-300 bg-mint-surface p-10 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Take complete control of your{' '}
            <span className="font-serif-italic text-emerald-950">
              financial future
            </span>
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-zinc-600">
            Create your private account in seconds, verify your email, and start
            tracking budgets with real-time alerts.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white transition hover:bg-forest-hover"
            >
              Get started for free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-100 bg-zinc-50/50 py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-6 text-xs text-zinc-500 sm:flex-row">
          <BrandLogo />
          <p>AI-Powered Personal Finance Manager &bull; Backend-Verified Analytics</p>
        </div>
      </footer>
    </div>
  );
}

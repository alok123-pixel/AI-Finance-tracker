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
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { RevealOnScroll } from '../components/common/RevealOnScroll';
import { TiltParallaxCard } from '../components/common/TiltParallaxCard';
import { StackedFinanceCards } from '../components/landing/StackedFinanceCards';
import { TestimonialsSection } from '../components/landing/TestimonialsSection';
import { FaqSection } from '../components/landing/FaqSection';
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
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 18);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Persistent Floating Pill Navbar */}
      <header className="pointer-events-none fixed inset-x-0 top-4 z-40 px-4">
        <nav
          className={`fintara-pill-nav pointer-events-auto mx-auto flex max-w-4xl items-center justify-between rounded-full px-5 py-2.5 transition-all duration-300 ${
            isScrolled
              ? 'border-emerald-200/80 bg-white/95 shadow-[0_14px_34px_-12px_rgba(2,44,34,0.16)]'
              : ''
          }`}
        >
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
            <a href="#testimonials" className="transition hover:text-zinc-900">
              Testimonials
            </a>
          </div>
          <Link
            to={isAuthenticated ? '/dashboard' : '/register'}
            className="fintara-cta-btn group inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-hover"
          >
            <span>{isAuthenticated ? 'Dashboard' : 'Start for free'}</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-forest transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:scale-105">
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5" />
            </span>
          </Link>
        </nav>
      </header>

      {/* Hero Section */}
      <div className="fintara-hero-bg pb-20 pt-28 sm:pt-32">
        <section className="mx-auto max-w-5xl px-6 text-center">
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
            {isAuthenticated ? (
              <>
                <Link
                  to="/transactions"
                  className="fintara-cta-btn group inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-forest-hover"
                >
                  <span>Manage Transactions</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/ai"
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-6 py-3 text-sm font-semibold text-zinc-800 transition-all duration-250 ease-out hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-mint-surface hover:shadow-sm active:translate-y-0 active:scale-[0.98]"
                >
                  Ask AI Assistant
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/register"
                  className="fintara-cta-btn group inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-forest-hover"
                >
                  <span>Start for free</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-6 py-3 text-sm font-semibold text-zinc-800 transition-all duration-250 ease-out hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-mint-surface hover:shadow-sm active:translate-y-0 active:scale-[0.98]"
                >
                  Sign in to account
                </Link>
              </>
            )}
          </div>

          {/* Fintara-Inspired Embedded Dashboard Preview */}
          <RevealOnScroll delayMs={120} direction="scale">
            <div
              id="overview"
              className="mx-auto mt-14 max-w-4xl scroll-mt-24 overflow-hidden rounded-2xl border border-zinc-200/90 bg-white text-left shadow-xl shadow-emerald-950/5"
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
          </RevealOnScroll>
        </section>
      </div>

      {/* Features Grid */}
      <section id="features" className="mx-auto max-w-5xl scroll-mt-24 px-6 py-24">
        <RevealOnScroll className="text-center">
          <span className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
            Features
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
            Everything Your Money Needs,{' '}
            <span className="font-serif-italic text-emerald-950">
              All in One Place.
            </span>
          </h2>
        </RevealOnScroll>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <RevealOnScroll key={item.title} delayMs={idx * 70}>
                <TiltParallaxCard className="h-full p-6">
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
              </RevealOnScroll>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="scroll-mt-24 border-y border-zinc-100 bg-mint-surface/60 py-20"
      >
        <div className="mx-auto max-w-6xl px-6">
          <RevealOnScroll className="text-center">
            <span className="inline-flex rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              How It Works
            </span>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              Clearer Money Decisions in{' '}
              <span className="font-serif-italic text-emerald-950">
                Three Steps.
              </span>
            </h2>
          </RevealOnScroll>

          <div className="mt-12 grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="space-y-4 lg:col-span-5">
              {STEPS.map((s, idx) => (
                <RevealOnScroll key={s.step} delayMs={idx * 90} direction="left">
                  <div className="fintara-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-950/5">
                    <div className="flex items-start gap-3.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                        {s.step}
                      </span>
                      <div>
                        <h3 className="text-base font-semibold text-zinc-900">
                          {s.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-zinc-500">
                          {s.description}
                        </p>
                      </div>
                    </div>
                  </div>
                </RevealOnScroll>
              ))}
            </div>

            <RevealOnScroll delayMs={160} direction="scale" className="lg:col-span-7">
              <StackedFinanceCards />
            </RevealOnScroll>
          </div>
        </div>
      </section>

      {/* Testimonials Vertical Marquee */}
      <TestimonialsSection />

      {/* Frequently Asked Questions */}
      <FaqSection />

      {/* Bottom CTA */}
      <section className="mx-auto max-w-4xl px-6 py-20">
        <RevealOnScroll direction="scale">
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
                to={isAuthenticated ? '/analytics' : '/register'}
                className="fintara-cta-btn group inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-forest-hover"
              >
                <span>
                  {isAuthenticated ? 'Explore Analytics' : 'Get started for free'}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      <footer className="w-full border-t border-zinc-100 bg-slate-50/50 pb-6 pt-14">
        <div className="mx-auto max-w-6xl px-6">
          <RevealOnScroll>
            <div className="flex flex-col justify-between gap-12 lg:flex-row">
              {/* Brand & Tagline */}
              <div className="max-w-sm">
                <BrandLogo />
                <p className="mt-4 text-sm leading-relaxed text-zinc-500">
                  A modern AI personal finance manager that brings expense
                  tracking, monthly budgets, recurring rules, and intelligent
                  insights together in one clear experience.
                </p>
              </div>

              {/* 3-Column Navigation Grid */}
              <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3 lg:gap-16">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-800">
                    Product
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-zinc-500">
                    <li>
                      <a href="#overview" className="transition hover:text-zinc-800">
                        Financial Overview
                      </a>
                    </li>
                    <li>
                      <a href="#features" className="transition hover:text-zinc-800">
                        Smart Features
                      </a>
                    </li>
                    <li>
                      <a
                        href="#how-it-works"
                        className="transition hover:text-zinc-800"
                      >
                        How It Works
                      </a>
                    </li>
                    <li>
                      <a
                        href="#testimonials"
                        className="transition hover:text-zinc-800"
                      >
                        Testimonials
                      </a>
                    </li>
                    <li>
                      <a href="#faqs" className="transition hover:text-zinc-800">
                        FAQs
                      </a>
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-800">
                    Workspace
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-zinc-500">
                    <li>
                      <Link
                        to="/dashboard"
                        className="transition hover:text-zinc-800"
                      >
                        Dashboard
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/transactions"
                        className="transition hover:text-zinc-800"
                      >
                        Transactions &amp; CSV
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/budgets"
                        className="transition hover:text-zinc-800"
                      >
                        Monthly Budgets
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/analytics"
                        className="transition hover:text-zinc-800"
                      >
                        Analytics &amp; Trends
                      </Link>
                    </li>
                    <li>
                      <Link to="/ai" className="transition hover:text-zinc-800">
                        AI Assistant
                      </Link>
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-800">
                    Account
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-zinc-500">
                    <li>
                      <Link
                        to="/register"
                        className="transition hover:text-zinc-800"
                      >
                        Get Started Free
                      </Link>
                    </li>
                    <li>
                      <Link to="/login" className="transition hover:text-zinc-800">
                        Sign In
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/recurring"
                        className="transition hover:text-zinc-800"
                      >
                        Recurring Rules
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/categories"
                        className="transition hover:text-zinc-800"
                      >
                        Categories
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Bottom Copyright Bar */}
            <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-zinc-200/70 pt-6 text-xs text-zinc-400 sm:flex-row">
              <p>&copy; 2026 FinTrack AI. All rights reserved.</p>
              <div className="flex flex-wrap items-center gap-6">
                <a href="#features" className="transition hover:text-zinc-800">
                  Data Isolation
                </a>
                <a
                  href="#how-it-works"
                  className="transition hover:text-zinc-800"
                >
                  Security
                </a>
                <Link to="/ai" className="transition hover:text-zinc-800">
                  AI Disclosure
                </Link>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </footer>
    </div>
  );
}

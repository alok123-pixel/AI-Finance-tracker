import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { BrandLogo } from '../common/BrandLogo';
import { RevealOnScroll } from '../common/RevealOnScroll';

export function FooterSection() {
  const { isAdminAuthenticated } = useAdminAuth();
  const adminHref = isAdminAuthenticated ? '/admin' : '/admin/login';

  return (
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
                  <li>
                    <Link
                      to={adminHref}
                      className="inline-flex items-center gap-1.5 font-medium text-emerald-800 transition hover:text-forest"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Admin Portal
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
              <a href="#how-it-works" className="transition hover:text-zinc-800">
                Security
              </a>
              <Link to="/ai" className="transition hover:text-zinc-800">
                AI Disclosure
              </Link>
              <Link to={adminHref} className="transition hover:text-zinc-800">
                Admin Portal
              </Link>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </footer>
  );
}

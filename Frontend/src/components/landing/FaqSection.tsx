import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { RevealOnScroll } from '../common/RevealOnScroll';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'How do I bring my existing transactions into FinTrack AI?',
    answer:
      'You can add income or expenses manually, set up recurring bills, or upload a bank CSV file using the bulk importer. Every row is validated before saving, and you can export clean CSV or PDF reports anytime.',
  },
  {
    question: 'Is my financial data kept private and isolated?',
    answer:
      'Yes. Every transaction, budget, category, and AI conversation is strictly scoped to your authenticated account with JWT refresh-token rotation, email verification, and audit-logged security controls.',
  },
  {
    question: 'How do monthly budget threshold alerts work?',
    answer:
      'Create an overall monthly spending cap or per-category budget with custom percentage thresholds (such as 80% and 100%). Whenever your spending crosses a threshold, FinTrack AI records a deduplicated alert and notifies you in real time.',
  },
  {
    question: 'Can the AI Assistant modify or overwrite my ledger on its own?',
    answer:
      'Never. AI category suggestions and budget recommendations always require your explicit confirmation or adjustment before anything is saved, and all dashboard totals are calculated deterministically by the backend.',
  },
  {
    question: 'How does FinTrack AI prevent duplicate recurring entries?',
    answer:
      'Recurring rules for salaries, rent, and subscriptions advance via idempotent scheduling guards, ensuring each billing cycle posts cleanly once even if a job or manual trigger retries.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faqs"
      className="mx-auto max-w-4xl scroll-mt-24 px-6 pb-8 pt-20"
    >
      <RevealOnScroll className="text-center">
        <span className="inline-flex rounded-full border border-emerald-100 bg-white px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-700">
          FAQs
        </span>
        <h2 className="mt-4 text-3xl font-medium tracking-tight text-zinc-800 sm:text-4xl lg:text-5xl">
          Frequently Asked{' '}
          <span className="font-serif-italic font-normal text-zinc-900">
            Questions
          </span>
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-zinc-500">
          Everything you need to know about FinTrack AI&apos;s security, budgets,
          CSV workflows, and intelligent insights.
        </p>
      </RevealOnScroll>

      <div className="mx-auto mt-12 flex w-full max-w-2xl flex-col gap-3.5 text-left">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <RevealOnScroll key={item.question} delayMs={idx * 55}>
              <div className="flex w-full flex-col items-start">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg border p-4 text-left transition-colors duration-200 ${
                    isOpen
                      ? 'border-emerald-200/90 bg-mint-surface/50'
                      : 'border-zinc-100 bg-white hover:border-zinc-200'
                  }`}
                >
                  <h3 className="pr-4 text-sm font-medium text-zinc-700">
                    {item.question}
                  </h3>
                  <ChevronDown
                    className={`h-[18px] w-[18px] shrink-0 text-zinc-600 transition-transform duration-300 ease-in-out ${
                      isOpen ? 'rotate-180 text-forest' : ''
                    }`}
                  />
                </button>

                <div
                  className={`w-full overflow-hidden transition-all duration-300 ease-in-out ${
                    isOpen
                      ? 'max-h-60 translate-y-0 pt-3 opacity-100'
                      : 'pointer-events-none max-h-0 -translate-y-2 opacity-0'
                  }`}
                >
                  <p className="px-4 text-sm leading-relaxed text-zinc-500">
                    {item.answer}
                  </p>
                </div>
              </div>
            </RevealOnScroll>
          );
        })}
      </div>
    </section>
  );
}

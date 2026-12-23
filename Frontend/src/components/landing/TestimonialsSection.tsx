import { RevealOnScroll } from '../common/RevealOnScroll';

interface TestimonialItem {
  quote: string;
  name: string;
  org: string;
  initials: string;
  avatarTone: string;
}

const COLUMN_1: TestimonialItem[] = [
  {
    quote:
      'FinTrack AI gives me a crystal-clear view of my monthly cash flow and makes tracking expenses across categories feel effortless.',
    name: 'Aarav Mehta',
    org: 'Northstar Studio',
    initials: 'AM',
    avatarTone: 'from-zinc-700 to-zinc-900 text-white',
  },
  {
    quote:
      'Setting up monthly category budgets took less than two minutes. Getting alerted right at 80% stops overspending before it happens.',
    name: 'Riya Sharma',
    org: 'Brightline Labs',
    initials: 'RS',
    avatarTone: 'from-emerald-700 to-forest text-white',
  },
  {
    quote:
      'Importing my bank CSVs used to take an entire weekend. Now row validation catches every issue and updates my charts instantly.',
    name: 'Jason Kim',
    org: 'Northpeak Digital',
    initials: 'JK',
    avatarTone: 'from-slate-600 to-slate-800 text-white',
  },
];

const COLUMN_2: TestimonialItem[] = [
  {
    quote:
      'The AI category suggestions and monthly narrative make it so much easier to understand where my money actually goes each month.',
    name: 'Sofia Martinez',
    org: 'Lumen Creative',
    initials: 'SM',
    avatarTone: 'from-emerald-600 to-emerald-900 text-white',
  },
  {
    quote:
      'Everything lives in one calm interface—recurring rent, daily UPI expenses, and live analytics without spreadsheet clutter.',
    name: 'Alex Johnson',
    org: 'Vertex Ventures',
    initials: 'AJ',
    avatarTone: 'from-zinc-600 to-zinc-800 text-white',
  },
  {
    quote:
      'The statistical anomaly detector flagged an unexpected duplicate subscription charge that I would have completely missed.',
    name: 'Priya Nair',
    org: 'Oakwell Consulting',
    initials: 'PN',
    avatarTone: 'from-teal-700 to-forest text-white',
  },
];

const COLUMN_3: TestimonialItem[] = [
  {
    quote:
      'I love that AI suggestions never overwrite my ledger without confirmation. I stay in complete control while saving hours.',
    name: 'Daniel Brooks',
    org: 'Avenue Systems',
    initials: 'DB',
    avatarTone: 'from-zinc-800 to-zinc-950 text-white',
  },
  {
    quote:
      'Seeing my net savings rate alongside category budgets has completely changed how I plan ahead for each quarter.',
    name: 'Sarah Jenkins',
    org: 'Monarch Design',
    initials: 'SJ',
    avatarTone: 'from-emerald-800 to-forest text-white',
  },
  {
    quote:
      'Automated recurring rules run reliably without duplicates, and exporting clean PDF summaries for tax season takes one click.',
    name: 'David Chen',
    org: 'Everlane Tech',
    initials: 'DC',
    avatarTone: 'from-slate-700 to-zinc-900 text-white',
  },
];

function EmeraldQuoteIcon() {
  return (
    <svg
      width="21"
      height="15"
      viewBox="0 0 21 15"
      fill="none"
      aria-hidden="true"
      className="mb-4"
    >
      <path
        d="M8.5 1.5H3.5C2.39543 1.5 1.5 2.39543 1.5 3.5V7.5C1.5 8.60457 2.39543 9.5 3.5 9.5H6.5V11C6.5 12.3807 5.38071 13.5 4 13.5H3M19.5 1.5H14.5C13.3954 1.5 12.5 2.39543 12.5 3.5V7.5C12.5 8.60457 13.3954 9.5 14.5 9.5H17.5V11C17.5 12.3807 16.3807 13.5 15 13.5H14"
        stroke="#10b981"
        strokeOpacity="0.8"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TestimonialCard({ item }: { item: TestimonialItem }) {
  return (
    <article className="rounded-2xl border border-zinc-100 bg-white p-6 transition-shadow duration-200 hover:shadow-xs">
      <EmeraldQuoteIcon />
      <p className="mb-5 text-sm leading-relaxed text-zinc-500">{item.quote}</p>
      <div className="flex items-center gap-2.5">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-100 bg-gradient-to-br text-xs font-bold ${item.avatarTone}`}
        >
          {item.initials}
        </span>
        <div>
          <p className="text-sm font-medium text-zinc-800">{item.name}</p>
          <p className="text-xs text-zinc-400">{item.org}</p>
        </div>
      </div>
    </article>
  );
}

function MarqueeColumn({
  items,
  direction,
  duration,
  visibilityClass = 'flex',
}: {
  items: TestimonialItem[];
  direction: 'up' | 'down';
  duration: string;
  visibilityClass?: string;
}) {
  return (
    <div className={`${visibilityClass} h-full overflow-hidden`}>
      <div
        style={{ animationDuration: duration }}
        className={`flex w-full flex-col will-change-transform ${
          direction === 'up' ? 'fintara-marquee-up' : 'fintara-marquee-down'
        } hover:[animation-play-state:paused]`}
      >
        {[0, 1].map((dupIdx) => (
          <div key={dupIdx} className="flex flex-col gap-6 pb-6">
            {items.map((item, idx) => (
              <TestimonialCard key={`${item.name}-${dupIdx}-${idx}`} item={item} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function TestimonialsSection() {
  return (
    <section
      id="testimonials"
      className="mx-auto max-w-6xl scroll-mt-24 px-6 py-24"
    >
      <RevealOnScroll className="text-center">
        <span className="inline-flex rounded-full border border-emerald-100 bg-white px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-700">
          Testimonials
        </span>
        <h2 className="mt-4 text-3xl font-medium tracking-tight text-zinc-800 sm:text-4xl lg:text-5xl">
          People love{' '}
          <span className="font-serif-italic font-normal text-zinc-900">
            FinTrack AI
          </span>
        </h2>
        <p className="mx-auto mt-3 max-w-sm text-sm text-zinc-500">
          Real experiences from people using FinTrack AI to simplify their
          finances and make smarter decisions.
        </p>
      </RevealOnScroll>

      <RevealOnScroll delayMs={120}>
        <div className="relative mt-14 h-[540px] overflow-hidden">
          {/* Top & bottom smooth white gradient fade masks */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-white via-white/80 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-white via-white/80 to-transparent"
          />

          <div className="grid h-full grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
            <MarqueeColumn items={COLUMN_1} direction="up" duration="28s" />
            <MarqueeColumn
              items={COLUMN_2}
              direction="down"
              duration="32s"
              visibilityClass="hidden md:flex"
            />
            <MarqueeColumn
              items={COLUMN_3}
              direction="up"
              duration="30s"
              visibilityClass="hidden lg:flex"
            />
          </div>
        </div>
      </RevealOnScroll>
    </section>
  );
}

import { ArrowRight, CheckCircle2, Search, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

const HERO_IMG = '/src/assets/images/feedbackiq_hero_editorial_1797666088103.jpg';
const PIPELINE_IMG = '/src/assets/images/feedbackiq_pipeline_abstract_1797666088223.jpg';

const WORKFLOW_STEPS = [
  {
    number: '01.',
    title: 'Capture structured customer reports',
    description:
      'Customers submit feedback without creating an account. Every entry receives a validated record, an idempotency safeguard against double clicks, and a unique tracking reference ID.',
  },
  {
    number: '02.',
    title: 'Classify meaning, urgency, and tone',
    description:
      'Our backend analysis engine evaluates the description itself—separating critical payment failures and safety risks from routine suggestions—into standardized categories, priorities, and sentiment.',
  },
  {
    number: '03.',
    title: 'Resolve with full operational visibility',
    description:
      'Administrators triage urgent queues first, track status histories with internal notes, retry failed classifications safely, and export formula-safe CSV reports from live MongoDB aggregations.',
  },
];

export function LandingPage() {
  const [heroError, setHeroError] = useState(false);
  const [pipelineError, setPipelineError] = useState(false);

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <h1 className="text-balance text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-slate-900 dark:text-white">
              Turn raw customer feedback into prioritized action.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              FeedbackIQ collects customer reports, automatically classifies category, severity, and
              sentiment on the server, gives customers private reference-ID tracking, and equips your
              team with real-time resolution analytics.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/submit"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                Submit Feedback
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/track"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Search className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                Track Feedback Status
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span>No account required to submit</span>
              <span aria-hidden="true">·</span>
              <span>Private reference-ID tracking</span>
              <span aria-hidden="true">·</span>
              <span>Server-side AI triage</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
              {!heroError ? (
                <img
                  src={HERO_IMG}
                  alt="Structured translucent cards arranged on a cool slate desk representing organized customer feedback intelligence"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[280px] items-center justify-center bg-gradient-to-br from-slate-100 via-indigo-50 to-slate-200 p-8 dark:from-slate-900 dark:via-indigo-950/40 dark:to-slate-900">
                  <div className="text-center">
                    <ShieldCheck className="mx-auto h-10 w-10 text-indigo-700 dark:text-indigo-400" />
                    <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Structured Feedback Triage
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Classification Overview Strip */}
      <section className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <p className="font-mono text-sm font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
              4 Categories
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Product Issue, Service Issue, Payment Issue, and General Feedback.
            </p>
          </div>
          <div>
            <p className="font-mono text-sm font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
              3 Priority Levels
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              High, Medium, and Low assigned by operational severity, not stars alone.
            </p>
          </div>
          <div>
            <p className="font-mono text-sm font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
              5 Status Stages
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Controlled transitions from Pending Analysis through Resolution with full history.
            </p>
          </div>
          <div>
            <p className="font-mono text-sm font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
              Fail-Safe Storage
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Valid submissions are always saved in MongoDB even if an AI call fails.
            </p>
          </div>
        </div>
      </section>

      {/* How AI Feedback Processing Works */}
      <section
        id="how-it-works"
        className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
                {!pipelineError ? (
                  <img
                    src={PIPELINE_IMG}
                    alt="Minimal geometric glass prism sorting silver pebbles into three structured trays representing automated triage"
                    referrerPolicy="no-referrer"
                    onError={() => setPipelineError(true)}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 dark:bg-slate-900">
                    <CheckCircle2 className="h-10 w-10 text-indigo-700 dark:text-indigo-400" />
                  </div>
                )}
              </div>
            </div>
            <div className="lg:col-span-7">
              <h2 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                How FeedbackIQ processes every report
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Every customer submission passes through strict validation, idempotency protection,
                and structured server-side classification before appearing in the operations queue.
              </p>

              <div className="mt-8 divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {WORKFLOW_STEPS.map((step) => (
                  <div key={step.number} className="py-5">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      <span className="mr-2 font-mono text-sm text-indigo-700 dark:text-indigo-400">
                        {step.number}
                      </span>
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {step.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section id="features" className="bg-slate-50 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Built for accountable customer operations
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Separates public submission simplicity from strict administrative access control,
              audit trails, and aggregation-driven reporting.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Dual-mode classification with resilient retry recovery
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Run live Google Gemini structured JSON classification from the server or switch to
                the dynamic keyword-and-severity engine with no external API key. Transient provider
                failures retry automatically with exponential backoff, while permanent errors park
                feedback safely in Pending Analysis for manual retry.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Privacy-first status tracking
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Customers check progress using both their reference ID and email address. Internal
                admin notes and analysis diagnostics remain strictly private.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Duplicate submission guards
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Idempotency keys paired with request hashing and unique MongoDB partial indexes
                prevent accidental double entries while permitting distinct new reports.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Live aggregation analytics and formula-safe exports
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Every dashboard metric and chart queries real MongoDB aggregation pipelines across
                custom date ranges. Filtered exports neutralize spreadsheet formula injection before
                generating UTF-8 CSV files.
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-8 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Have product feedback, a billing issue, or a service report?
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Submit directly in under a minute and receive an instant reference ID for tracking.
              </p>
            </div>
            <Link
              to="/submit"
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              Submit Feedback
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

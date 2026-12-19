import { CheckCircle2, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import { StarRatingDisplay } from '../components/common/StarRating.jsx';
import { CategoryText, PriorityText, StatusText } from '../components/common/StatusIndicators.jsx';
import { api, extractApiError } from '../services/api.js';
import { formatDateTime } from '../utils/format.js';

export function TrackFeedbackPage() {
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [lookupError, setLookupError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      reference_id: searchParams.get('ref') || '',
      email: searchParams.get('email') || '',
    },
  });

  useEffect(() => {
    const refParam = searchParams.get('ref');
    const emailParam = searchParams.get('email');
    if (refParam) setValue('reference_id', refParam);
    if (emailParam) setValue('email', emailParam);
  }, [searchParams, setValue]);

  const onSubmit = async (values) => {
    setLoading(true);
    setLookupError('');
    setResult(null);
    try {
      const response = await api.post('/feedback/track', {
        reference_id: values.reference_id.trim().toUpperCase(),
        email: values.email.trim().toLowerCase(),
      });
      setResult(response.data?.data || null);
    } catch (err) {
      const msg = extractApiError(err, 'No matching feedback record was found.');
      setLookupError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div>
        <h1 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Track your feedback
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Enter both your reference ID and the email address used during submission. Only public
          status information is returned.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reference_id"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Reference ID <span className="text-red-600">*</span>
            </label>
            <input
              id="reference_id"
              type="text"
              placeholder="FIQ-2612-A1B2C3"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              {...register('reference_id', {
                required: 'Reference ID is required.',
                minLength: { value: 6, message: 'Enter a valid reference ID.' },
              })}
            />
            {errors.reference_id && (
              <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {errors.reference_id.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="track_email"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="track_email"
              type="email"
              placeholder="you@company.com"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              {...register('email', {
                required: 'Email address is required.',
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
                  message: 'Please enter a valid email address.',
                },
              })}
            />
            {errors.email && (
              <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {errors.email.message}
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 disabled:opacity-60 sm:w-auto dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          {loading ? 'Looking up...' : 'Check Status'}
        </button>

        {lookupError && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {lookupError}
          </div>
        )}
      </form>

      {result && (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div>
              <p className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
                {result.reference_id}
              </p>
              <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
                {result.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <StarRatingDisplay rating={result.rating} showValue />
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <CategoryText category={result.category} />
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <PriorityText priority={result.priority} />
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">Current status</p>
              <div className="mt-1">
                <StatusText status={result.status} />
              </div>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Submitted</dt>
              <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatDateTime(result.created_at)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Last Updated</dt>
              <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatDateTime(result.updated_at)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Status Timeline
            </h3>
            <ol className="mt-4 space-y-3">
              {(result.status_history || []).map((step, idx) => (
                <li
                  key={`${step.new_status}-${idx}`}
                  className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800/70"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {step.new_status}
                    </span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {formatDateTime(step.updated_at)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}

import { CheckCircle2, Copy, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { StarRatingInput } from '../components/common/StarRating.jsx';
import { StatusText } from '../components/common/StatusIndicators.jsx';
import { api, extractApiError, extractFieldErrors } from '../services/api.js';
import { formatDateTime, generateIdempotencyKey } from '../utils/format.js';

const MAX_DESCRIPTION_LENGTH = 3000;
const MAX_TITLE_LENGTH = 160;

export function SubmitFeedbackPage() {
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const idempotencyKeyRef = useRef(generateIdempotencyKey());
  const inFlightRef = useRef(false);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      customer_name: '',
      email: '',
      title: '',
      description: '',
      rating: 0,
    },
  });

  const descriptionValue = watch('description') || '';
  const ratingValue = watch('rating') || 0;

  const onSubmit = async (values) => {
    if (inFlightRef.current) return;
    if (!Number.isInteger(Number(values.rating)) || Number(values.rating) < 1 || Number(values.rating) > 5) {
      setError('rating', { type: 'manual', message: 'Please select a star rating between 1 and 5.' });
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);

    try {
      const response = await api.post(
        '/feedback',
        {
          customer_name: values.customer_name.trim(),
          email: values.email.trim(),
          title: values.title.trim(),
          description: values.description.trim(),
          rating: Number(values.rating),
        },
        {
          headers: {
            'Idempotency-Key': idempotencyKeyRef.current,
          },
        }
      );

      const record = response.data?.data;
      setSubmittedEmail(values.email.trim().toLowerCase());
      setConfirmation(record);
      toast.success(response.data?.message || 'Feedback submitted successfully.');
      reset({ customer_name: '', email: '', title: '', description: '', rating: 0 });
      // Rotate idempotency key only AFTER a confirmed successful submission
      idempotencyKeyRef.current = generateIdempotencyKey();
    } catch (err) {
      const fieldErrors = extractFieldErrors(err);
      for (const [field, msg] of Object.entries(fieldErrors)) {
        setError(field, { type: 'server', message: msg });
      }
      toast.error(extractApiError(err, 'Could not submit your feedback. Please review and try again.'));
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCopyRef = async () => {
    if (!confirmation?.reference_id) return;
    try {
      await navigator.clipboard.writeText(confirmation.reference_id);
      toast.success('Reference ID copied to clipboard.');
    } catch {
      toast.error('Could not copy automatically. Please highlight and copy the ID.');
    }
  };

  if (confirmation) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Feedback received
            </h1>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Thank you for sharing your report. Keep your reference ID below to check status updates
            at any time with your email address.
          </p>

          <dl className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Feedback Reference ID
              </dt>
              <dd className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                  {confirmation.reference_id}
                </span>
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  aria-label="Copy reference ID"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Submission Date
              </dt>
              <dd className="font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
                {formatDateTime(confirmation.created_at)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Current Status
              </dt>
              <dd>
                <StatusText status={confirmation.status} />
              </dd>
            </div>
            {confirmation.category && (
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Initial Classification
                </dt>
                <dd className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {confirmation.category}
                  {confirmation.priority ? ` · ${confirmation.priority} priority` : ''}
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={`/track?ref=${encodeURIComponent(confirmation.reference_id)}&email=${encodeURIComponent(submittedEmail)}`}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Track Feedback
            </Link>
            <button
              type="button"
              onClick={() => setConfirmation(null)}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Submit Another Feedback
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div>
        <h1 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Submit customer feedback
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Report a product defect, billing problem, service delay, or suggestion. No account is
          required, and you will receive a tracking reference ID immediately after submission.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="customer_name"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Customer Name <span className="text-red-600">*</span>
            </label>
            <input
              id="customer_name"
              type="text"
              autoComplete="name"
              maxLength={100}
              placeholder="Aarav Patel"
              aria-invalid={Boolean(errors.customer_name)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              {...register('customer_name', {
                required: 'Customer name is required.',
                minLength: { value: 2, message: 'Enter at least 2 characters.' },
                maxLength: { value: 100, message: 'Maximum 100 characters.' },
              })}
            />
            {errors.customer_name && (
              <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {errors.customer_name.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              maxLength={180}
              placeholder="you@company.com"
              aria-invalid={Boolean(errors.email)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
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

        <div>
          <label
            htmlFor="title"
            className="block text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            Feedback Title <span className="text-red-600">*</span>
          </label>
          <input
            id="title"
            type="text"
            maxLength={MAX_TITLE_LENGTH}
            placeholder="Brief summary of the issue or suggestion"
            aria-invalid={Boolean(errors.title)}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            {...register('title', {
              required: 'Feedback title is required.',
              minLength: { value: 4, message: 'Title must be at least 4 characters.' },
              maxLength: { value: MAX_TITLE_LENGTH, message: `Maximum ${MAX_TITLE_LENGTH} characters.` },
            })}
          />
          {errors.title && (
            <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {errors.title.message}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="description"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Feedback Description <span className="text-red-600">*</span>
            </label>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {descriptionValue.length}/{MAX_DESCRIPTION_LENGTH}
            </span>
          </div>
          <textarea
            id="description"
            rows={5}
            maxLength={MAX_DESCRIPTION_LENGTH}
            placeholder="Describe what happened, any relevant order or billing context, and how it affected your experience..."
            aria-invalid={Boolean(errors.description)}
            className="mt-1.5 block w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            {...register('description', {
              required: 'Feedback description is required.',
              minLength: { value: 12, message: 'Please provide at least 12 characters of detail.' },
              maxLength: {
                value: MAX_DESCRIPTION_LENGTH,
                message: `Maximum ${MAX_DESCRIPTION_LENGTH} characters.`,
              },
            })}
          />
          {errors.description && (
            <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {errors.description.message}
            </p>
          )}
        </div>

        <div>
          <span className="mb-2 block text-sm font-medium text-slate-800 dark:text-slate-200">
            Overall Rating <span className="text-red-600">*</span>
          </span>
          <input
            type="hidden"
            {...register('rating', {
              validate: (val) =>
                (Number.isInteger(Number(val)) && Number(val) >= 1 && Number(val) <= 5) ||
                'Please choose a rating between 1 and 5 stars.',
            })}
          />
          <StarRatingInput
            value={Number(ratingValue)}
            onChange={(star) => setValue('rating', star, { shouldValidate: true })}
            error={errors.rating?.message}
          />
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Your email is used only for private status tracking and never shown publicly.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-indigo-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            {submitting ? 'Submitting feedback...' : 'Submit Feedback'}
          </button>
        </div>
      </form>
    </div>
  );
}

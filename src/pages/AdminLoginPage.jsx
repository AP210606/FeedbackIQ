import { Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { extractApiError } from '../services/api.js';

export function AdminLoginPage() {
  const { isAuthenticated, loading, setupStatus, login, setupFirstAdmin } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/admin';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      setup_token: '',
    },
  });

  if (!loading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const isSetupMode = Boolean(setupStatus?.setupRequired);
  const tokenRequired = Boolean(setupStatus?.tokenRequired);
  const disabledInProduction = Boolean(setupStatus?.disabledInProduction);

  const onSubmit = async (values) => {
    setSubmitting(true);
    setAuthError('');
    try {
      if (isSetupMode) {
        await setupFirstAdmin({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          ...(tokenRequired ? { setup_token: values.setup_token.trim() } : {}),
        });
        toast.success('Administrator account initialized.');
      } else {
        await login({
          email: values.email.trim(),
          password: values.password,
        });
        toast.success('Welcome back to FeedbackIQ.');
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Authentication failed.');
      setAuthError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link
            to="/"
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            FeedbackIQ
          </Link>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {isSetupMode
              ? 'One-time initial administrator setup'
              : 'Administrator console sign in'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-indigo-700 dark:bg-slate-800 dark:text-indigo-400">
              {isSetupMode ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900 dark:text-white">
                {isSetupMode ? 'Claim Administrator Account' : 'Sign In'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isSetupMode
                  ? 'No admin account exists yet. This locks permanently once claimed.'
                  : 'Authorized personnel only. No public registration.'}
              </p>
            </div>
          </div>

          {disabledInProduction && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              First-run browser setup is disabled in production. Configure{' '}
              <span className="font-mono">ADMIN_EMAIL</span> and{' '}
              <span className="font-mono">ADMIN_PASSWORD</span> (or a one-time{' '}
              <span className="font-mono">SETUP_TOKEN</span>) in your server environment.
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {isSetupMode && tokenRequired && (
              <div>
                <label
                  htmlFor="setup_token"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  One-Time Setup Token
                </label>
                <input
                  id="setup_token"
                  type="password"
                  placeholder="Enter server SETUP_TOKEN"
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  {...register('setup_token', {
                    required: 'Setup token is required.',
                  })}
                />
                {errors.setup_token && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                    {errors.setup_token.message}
                  </p>
                )}
              </div>
            )}
            {isSetupMode && (
              <div>
                <label
                  htmlFor="admin_name"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Full Name
                </label>
                <input
                  id="admin_name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Morgan"
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  {...register('name', {
                    required: 'Full name is required.',
                    minLength: { value: 2, message: 'Enter at least 2 characters.' },
                  })}
                />
                {errors.name && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                    {errors.name.message}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="admin_email"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Email Address
              </label>
              <input
                id="admin_email"
                type="email"
                autoComplete="email"
                placeholder="admin@company.com"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                {...register('email', {
                  required: 'Email address is required.',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
                    message: 'Enter a valid email address.',
                  },
                })}
              />
              {errors.email && (
                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin_password"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Password
              </label>
              <input
                id="admin_password"
                type="password"
                autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                placeholder={isSetupMode ? 'Minimum 8 characters' : 'Enter your password'}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                {...register('password', {
                  required: 'Password is required.',
                  minLength: isSetupMode
                    ? { value: 8, message: 'Password must be at least 8 characters.' }
                    : undefined,
                })}
              />
              {errors.password && (
                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {errors.password.message}
                </p>
              )}
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              {submitting
                ? isSetupMode
                  ? 'Creating admin account...'
                  : 'Signing in...'
                : isSetupMode
                  ? 'Create Administrator & Continue'
                  : 'Sign In to Dashboard'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              to="/"
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Return to public site
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

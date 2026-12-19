import { ExternalLink, Shield } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ProviderText } from '../../components/common/StatusIndicators.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { api, extractApiError } from '../../services/api.js';
import { formatDateTime } from '../../utils/format.js';

export function SettingsPage() {
  const { user, aiInfo } = useAuth();
  const { theme, setTheme } = useTheme();
  const [saving, setSaving] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api
      .get('/health')
      .then((res) => setHealth(res.data))
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      current_password: '',
      new_password: '',
    },
  });

  const onChangePassword = async (values) => {
    setSaving(true);
    try {
      const res = await api.patch('/auth/password', {
        current_password: values.current_password,
        new_password: values.new_password,
      });
      toast.success(res.data?.message || 'Password updated.');
      reset();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Account &amp; Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Review your administrator account details, appearance preference, and active server
          configuration.
        </p>
      </div>

      {/* Account Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Administrator Profile
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Name</dt>
            <dd className="mt-1 font-medium text-slate-900 dark:text-white">{user?.name}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Email Address</dt>
            <dd className="mt-1 text-slate-800 dark:text-slate-200">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Role</dt>
            <dd className="mt-1 capitalize text-slate-800 dark:text-slate-200">{user?.role}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Last Sign-In</dt>
            <dd className="mt-1 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
              {formatDateTime(user?.last_login_at)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Read-only Classification Engine & Storage Mode */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Active Engine &amp; Database Mode
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Provider credentials, model identifiers, and database connection strings are managed
              strictly via server environment variables.
            </p>
          </div>
          <Shield className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3 dark:border-slate-800">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Classification Engine</dt>
            <dd className="mt-1">
              <ProviderText provider={aiInfo.provider} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Configured Model</dt>
            <dd className="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200">
              {aiInfo.model || 'mock-keyword-engine'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Database Storage</dt>
            <dd className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200">
              {health
                ? health.persistent
                  ? 'External MongoDB (Persistent)'
                  : 'Embedded In-Memory (Dev/Demo)'
                : 'Checking...'}
            </dd>
          </div>
        </dl>
        {health?.databaseWarning && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            {health.databaseWarning}
          </p>
        )}
        <div className="mt-4">
          <a
            href="/api/docs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
          >
            Open Swagger API Documentation
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Appearance</h2>
        <div className="mt-4 inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
              theme === 'light'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            Light Mode
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
              theme === 'dark'
                ? 'bg-slate-950 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            Dark Mode
          </button>
        </div>
      </section>

      {/* Password Change */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Change Password</h2>
        <form onSubmit={handleSubmit(onChangePassword)} className="mt-4 max-w-md space-y-4">
          <div>
            <label
              htmlFor="current_password"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Current Password
            </label>
            <input
              id="current_password"
              type="password"
              autoComplete="current-password"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              {...register('current_password', { required: 'Current password is required.' })}
            />
            {errors.current_password && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.current_password.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="new_password"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              New Password
            </label>
            <input
              id="new_password"
              type="password"
              autoComplete="new-password"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              {...register('new_password', {
                required: 'New password is required.',
                minLength: { value: 8, message: 'Minimum 8 characters.' },
              })}
            />
            {errors.new_password && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.new_password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </section>
    </div>
  );
}

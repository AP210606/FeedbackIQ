import { AlertOctagon, Clock, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { StarRatingDisplay } from '../../components/common/StarRating.jsx';
import { CategoryText, StatusText } from '../../components/common/StatusIndicators.jsx';
import { api, extractApiError } from '../../services/api.js';
import { formatDateTime, formatElapsed, getAllowedNextStatuses } from '../../utils/format.js';

export function HighPriorityPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ totalHighPriority: 0, unresolvedHighPriority: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [includeResolved, setIncludeResolved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (includeResolved) params.includeResolved = 'true';
      const res = await api.get('/feedback/high-priority', { params });
      setItems(res.data?.data || []);
      setMeta(res.data?.meta || { totalHighPriority: 0, unresolvedHighPriority: 0 });
    } catch (err) {
      setError(extractApiError(err, 'Failed to load high-priority queue.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, includeResolved]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleStatusChange = async (id, nextStatus) => {
    setUpdatingId(id);
    try {
      await api.patch(`/feedback/${id}/status`, {
        status: nextStatus,
        note: `Updated from High Priority queue to ${nextStatus}.`,
      });
      toast.success(`Updated status to ${nextStatus}.`);
      loadQueue();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update status.'));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            High Priority Queue
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Unresolved urgent complaints sorted oldest first so critical incidents never linger.
          </p>
        </div>
        <button
          type="button"
          onClick={loadQueue}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-5 dark:border-red-900/60 dark:bg-red-950/30">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-red-700 dark:text-red-300">
              Unresolved High Priority
            </p>
            <AlertOctagon className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-800 dark:text-red-200">
            {meta.unresolvedHighPriority}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total High Priority Recorded
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {meta.totalHighPriority}
          </p>
        </div>

        <div className="flex flex-col justify-center gap-2 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter high priority by status"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">All Unresolved Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Pending Analysis">Pending Analysis</option>
            <option value="Resolved">Resolved</option>
            <option value="Rejected">Rejected</option>
          </select>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
              className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
            />
            Include resolved &amp; rejected
          </label>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            All clear — no high-priority feedback in this view
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Toggle &ldquo;Include resolved &amp; rejected&rdquo; to review closed urgent issues.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const unresolved = ['Pending Analysis', 'Pending', 'In Progress'].includes(item.status);
            return (
              <article
                key={item._id}
                className={`rounded-xl border bg-white p-6 dark:bg-slate-900 ${
                  unresolved
                    ? 'border-red-200 dark:border-red-900/60'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {item.reference_id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <CategoryText category={item.category} />
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-red-700 dark:text-red-400">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatElapsed(item.created_at)}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
                      <Link
                        to={`/admin/feedback/${item._id}`}
                        className="hover:text-indigo-700 hover:underline dark:hover:text-indigo-400"
                      >
                        {item.title}
                      </Link>
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {item.customer_name} · {item.email} ·{' '}
                      <span className="inline-flex align-middle">
                        <StarRatingDisplay rating={item.rating} showValue />
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <StatusText status={item.status} />
                    <select
                      value={item.status}
                      disabled={updatingId === item._id}
                      onChange={(e) => handleStatusChange(item._id, e.target.value)}
                      aria-label={`Quick status update for ${item.reference_id}`}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      <option value={item.status}>{item.status}</option>
                      {getAllowedNextStatuses(item.status).map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-2 dark:border-slate-800">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      AI Issue Summary
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {item.ai_summary || item.description}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Suggested Administrator Action
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {item.ai_suggested_action || 'Open record to review and assign an owner.'}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-mono tabular-nums text-slate-400">
                    Submitted {formatDateTime(item.created_at)}
                  </span>
                  <Link
                    to={`/admin/feedback/${item._id}`}
                    className="font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
                  >
                    View complete feedback →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

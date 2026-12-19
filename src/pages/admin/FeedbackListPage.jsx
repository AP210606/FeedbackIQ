import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';
import { TableSkeleton } from '../../components/common/Skeletons.jsx';
import { StarRatingDisplay } from '../../components/common/StarRating.jsx';
import {
  CategoryText,
  PriorityText,
  SentimentText,
  StatusText,
} from '../../components/common/StatusIndicators.jsx';
import { api, extractApiError } from '../../services/api.js';
import { formatDate, getAllowedNextStatuses, triggerBlobDownload } from '../../utils/format.js';

const CATEGORIES = ['Product Issue', 'Service Issue', 'Payment Issue', 'General Feedback'];
const PRIORITIES = ['High', 'Medium', 'Low'];
const SENTIMENTS = ['Positive', 'Negative', 'Neutral'];
const STATUSES = ['Pending Analysis', 'Pending', 'In Progress', 'Resolved', 'Rejected'];

export function FeedbackListPage({ forcedStatus = '' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [retryingId, setRetryingId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [exporting, setExporting] = useState(false);

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');

  const page = Number(searchParams.get('page') || 1);
  const limit = Number(searchParams.get('limit') || 10);
  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const priority = searchParams.get('priority') || '';
  const sentiment = searchParams.get('sentiment') || '';
  const status = forcedStatus || searchParams.get('status') || '';
  const rating = searchParams.get('rating') || '';
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';
  const sortBy = searchParams.get('sortBy') || 'created_at';
  const sortOrder = searchParams.get('sortOrder') || 'desc';

  const updateParams = useCallback(
    (patch, resetPage = true) => {
      const next = new URLSearchParams(searchParams);
      for (const [k, v] of Object.entries(patch)) {
        if (v === '' || v === null || v === undefined) {
          next.delete(k);
        } else {
          next.set(k, String(v));
        }
      }
      if (resetPage) next.set('page', '1');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== search) {
        updateParams({ search: searchInput.trim() });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, search, updateParams]);

  const fetchFeedback = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit,
        sortBy,
        sortOrder,
      };
      if (search) params.search = search;
      if (category) params.category = category;
      if (priority) params.priority = priority;
      if (sentiment) params.sentiment = sentiment;
      if (status) params.status = status;
      if (rating) params.rating = rating;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await api.get('/feedback', { params });
      setItems(res.data?.data || []);
      setPagination(res.data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 0 });
    } catch (err) {
      setError(extractApiError(err, 'Failed to fetch feedback records.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, category, priority, sentiment, status, rating, startDate, endDate, sortBy, sortOrder]);

  useEffect(() => {
    fetchFeedback();
  }, [fetchFeedback]);

  const handleSort = (field) => {
    if (sortBy === field) {
      updateParams({ sortOrder: sortOrder === 'asc' ? 'desc' : 'asc' }, false);
    } else {
      updateParams({ sortBy: field, sortOrder: 'desc' }, false);
    }
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams({ page: '1', limit: String(limit) }), { replace: true });
  };

  const handleQuickStatusChange = async (record, nextStatus) => {
    if (nextStatus === record.status) return;
    setUpdatingStatusId(record._id);
    try {
      await api.patch(`/feedback/${record._id}/status`, { status: nextStatus });
      toast.success(`Status updated to ${nextStatus}.`);
      fetchFeedback();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to update status.'));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleRetryAnalysis = async (id) => {
    setRetryingId(id);
    try {
      const res = await api.post(`/feedback/${id}/retry-analysis`);
      toast.success(res.data?.message || 'AI analysis completed.');
      fetchFeedback();
    } catch (err) {
      toast.error(extractApiError(err, 'AI analysis retry failed.'));
      fetchFeedback();
    } finally {
      setRetryingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/feedback/${deleteTarget._id}`);
      toast.success(`Deleted ${deleteTarget.reference_id}.`);
      setDeleteTarget(null);
      fetchFeedback();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete feedback record.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = { sortBy, sortOrder };
      if (search) params.search = search;
      if (category) params.category = category;
      if (priority) params.priority = priority;
      if (sentiment) params.sentiment = sentiment;
      if (status) params.status = status;
      if (rating) params.rating = rating;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await api.get('/feedback/export', { params, responseType: 'blob' });
      const dateStamp = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(res.data, `feedbackiq-export-${dateStamp}.csv`);
      toast.success('CSV export downloaded.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to export CSV.'));
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = Boolean(
    search || category || priority || sentiment || (!forcedStatus && status) || rating || startDate || endDate
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {forcedStatus === 'Pending Analysis' ? 'Pending AI Analysis' : 'Feedback Management'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {forcedStatus === 'Pending Analysis'
              ? 'Records awaiting classification or requiring manual retry after an AI error.'
              : 'Search, filter, sort, update statuses, retry classification, or export filtered records.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
          <button
            type="button"
            onClick={fetchFeedback}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, customer, or ID..."
              aria-label="Search feedback"
              className="block w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <select
            value={category}
            onChange={(e) => updateParams({ category: e.target.value })}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => updateParams({ priority: e.target.value })}
            aria-label="Filter by priority"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={sentiment}
            onChange={(e) => updateParams({ sentiment: e.target.value })}
            aria-label="Filter by sentiment"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">All Sentiments</option>
            {SENTIMENTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          {!forcedStatus ? (
            <select
              value={status}
              onChange={(e) => updateParams({ status: e.target.value })}
              aria-label="Filter by status"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          ) : (
            <select
              value={rating}
              onChange={(e) => updateParams({ rating: e.target.value })}
              aria-label="Filter by rating"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="">All Ratings</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>{r} Stars</option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            {!forcedStatus && (
              <select
                value={rating}
                onChange={(e) => updateParams({ rating: e.target.value })}
                aria-label="Filter by star rating"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="">Any Rating</option>
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>{r} Stars</option>
                ))}
              </select>
            )}
            <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              From
              <input
                type="date"
                value={startDate}
                onChange={(e) => updateParams({ startDate: e.target.value })}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              To
              <input
                type="date"
                value={endDate}
                onChange={(e) => updateParams({ endDate: e.target.value })}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
            </label>
          </div>

          <div className="flex items-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
              >
                <X className="h-3.5 w-3.5" />
                Clear all filters
              </button>
            )}
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {pagination.total} record{pagination.total === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {error ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>
            <button
              type="button"
              onClick={fetchFeedback}
              className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white dark:bg-indigo-600"
            >
              Try again
            </button>
          </div>
        ) : loading ? (
          <TableSkeleton rows={Math.min(limit, 8)} />
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No feedback matches your view
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {hasFilters
                ? 'Try broadening your search or clearing the active filters.'
                : 'No feedback entries have been recorded in this queue yet.'}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Feedback ID</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('customer_name')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Customer
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Title
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('rating')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Rating
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">AI Category</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('priority')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Priority
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Sentiment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('created_at')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Submitted
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr
                    key={item._id}
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                      <Link
                        to={`/admin/feedback/${item._id}`}
                        className="hover:text-indigo-700 hover:underline dark:hover:text-indigo-400"
                      >
                        {item.reference_id}
                      </Link>
                    </td>
                    <td className="max-w-[140px] truncate px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100">
                      {item.customer_name}
                    </td>
                    <td className="max-w-[170px] truncate px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {item.email}
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-3 text-xs font-medium text-slate-900 dark:text-white">
                      <Link
                        to={`/admin/feedback/${item._id}`}
                        className="hover:text-indigo-700 hover:underline dark:hover:text-indigo-400"
                      >
                        {item.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StarRatingDisplay rating={item.rating} />
                    </td>
                    <td className="px-4 py-3">
                      <CategoryText category={item.category} />
                      {item.analysis_status === 'Failed' && (
                        <p className="mt-0.5 text-[11px] font-medium text-red-600 dark:text-red-400">
                          Analysis failed
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <PriorityText priority={item.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <SentimentText sentiment={item.sentiment} />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.status}
                        disabled={updatingStatusId === item._id}
                        onChange={(e) => handleQuickStatusChange(item, e.target.value)}
                        aria-label={`Change status for ${item.reference_id}`}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      >
                        <option value={item.status}>{item.status}</option>
                        {getAllowedNextStatuses(item.status).map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatDate(item.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/admin/feedback/${item._id}`}
                          title="View details"
                          aria-label={`View details for ${item.reference_id}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          title="Retry AI analysis"
                          aria-label={`Retry AI analysis for ${item.reference_id}`}
                          disabled={retryingId === item._id}
                          onClick={() => handleRetryAnalysis(item._id)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-purple-700 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-purple-400"
                        >
                          <RotateCcw className={`h-4 w-4 ${retryingId === item._id ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                          type="button"
                          title="Delete feedback"
                          aria-label={`Delete ${item.reference_id}`}
                          onClick={() => setDeleteTarget(item)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-4 py-3 text-xs dark:border-slate-800">
            <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
              <span>Rows per page:</span>
              <select
                value={limit}
                onChange={(e) => updateParams({ limit: e.target.value })}
                aria-label="Rows per page"
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
              <span className="font-mono tabular-nums">
                Page {pagination.page} of {Math.max(1, pagination.totalPages)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => updateParams({ page: pagination.page - 1 }, false)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => updateParams({ page: pagination.page + 1 }, false)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete feedback record?"
        description={`This permanently removes ${deleteTarget?.reference_id || ''} (${deleteTarget?.title || ''}) along with its analysis and status history. This action cannot be undone.`}
        confirmLabel="Delete record"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

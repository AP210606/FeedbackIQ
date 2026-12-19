import { Download, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../../services/api.js';
import { triggerBlobDownload } from '../../utils/format.js';

const CATEGORIES = ['Product Issue', 'Service Issue', 'Payment Issue', 'General Feedback'];
const PRIORITIES = ['High', 'Medium', 'Low'];
const STATUSES = ['Pending Analysis', 'Pending', 'In Progress', 'Resolved', 'Rejected'];

export function ReportsPage() {
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    api
      .get('/analytics?range=all')
      .then((res) => setSummary(res.data?.data || null))
      .catch(() => {});
  }, []);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const params = {};
      if (category) params.category = category;
      if (priority) params.priority = priority;
      if (status) params.status = status;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await api.get('/feedback/export', { params, responseType: 'blob' });
      const stamp = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(res.data, `feedbackiq-report-${stamp}.csv`);
      toast.success('CSV report downloaded.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to export report.'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Reports &amp; CSV Export
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Generate spreadsheet-safe UTF-8 CSV exports filtered directly from MongoDB.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Printer className="h-4 w-4" />
          Print Summary
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Export Filters</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Leave fields blank to export all available records (up to 5,000 rows per file). Cells
          beginning with formula characters are escaped automatically to protect spreadsheet apps.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">All Priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Includes reference ID, customer info, rating, AI classification, summary, and UTC
            timestamps.
          </p>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Preparing CSV...' : 'Download CSV Report'}
          </button>
        </div>
      </div>

      {summary && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            All-Time Executive Snapshot
          </h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Total Records</dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {summary.totalFeedback}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Average Rating</dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {summary.averageRating.toFixed(2)} / 5
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Resolution Rate</dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {summary.resolutionPercentage}%
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">High Priority Open</dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-red-700 dark:text-red-400">
                {summary.unresolvedHighPriorityCount}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}

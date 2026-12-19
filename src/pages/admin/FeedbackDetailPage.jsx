import { ArrowLeft, RotateCcw, Send, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';
import { StarRatingDisplay } from '../../components/common/StarRating.jsx';
import {
  CategoryText,
  PriorityText,
  ProviderText,
  SentimentText,
  StatusText,
} from '../../components/common/StatusIndicators.jsx';
import { api, extractApiError } from '../../services/api.js';
import { formatDateTime, getAllowedNextStatuses } from '../../utils/format.js';

export function FeedbackDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [retrying, setRetrying] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadRecord = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/feedback/${id}`);
      const data = res.data?.data;
      setRecord(data);
      setNextStatus(data?.status || '');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load feedback record.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRecord();
  }, [loadRecord]);

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!record || !nextStatus) return;
    setSavingStatus(true);
    try {
      const res = await api.patch(`/feedback/${record._id}/status`, {
        status: nextStatus,
        note: statusNote.trim(),
      });
      setRecord(res.data?.data);
      setStatusNote('');
      toast.success(res.data?.message || 'Status updated.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update status.'));
    } finally {
      setSavingStatus(false);
    }
  };

  const handleNoteSubmit = async (e) => {
    e.preventDefault();
    if (!noteContent.trim() || !record) return;
    setSavingNote(true);
    try {
      const res = await api.post(`/feedback/${record._id}/notes`, {
        content: noteContent.trim(),
      });
      setRecord(res.data?.data);
      setNoteContent('');
      toast.success('Internal note saved.');
    } catch (err) {
      toast.error(extractApiError(err, 'Could not save internal note.'));
    } finally {
      setSavingNote(false);
    }
  };

  const handleRetry = async () => {
    if (!record) return;
    setRetrying(true);
    try {
      const res = await api.post(`/feedback/${record._id}/retry-analysis`);
      setRecord(res.data?.data);
      setNextStatus(res.data?.data?.status || nextStatus);
      toast.success(res.data?.message || 'AI analysis completed.');
    } catch (err) {
      toast.error(extractApiError(err, 'AI retry failed.'));
      if (err?.response?.data?.data) {
        setRecord(err.response.data.data);
      }
    } finally {
      setRetrying(false);
    }
  };

  const handleDelete = async () => {
    if (!record) return;
    setDeleting(true);
    try {
      await api.delete(`/feedback/${record._id}`);
      toast.success(`Deleted ${record.reference_id}.`);
      navigate('/admin/feedback', { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete feedback.'));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900/60 dark:bg-red-950/40">
        <p className="text-sm font-medium text-red-700 dark:text-red-300">
          {error || 'Feedback record not found.'}
        </p>
        <Link
          to="/admin/feedback"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Feedback
        </Link>
      </div>
    );
  }

  const allowedStatuses = [record.status, ...getAllowedNextStatuses(record.status)];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/admin/feedback"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to All Feedback
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {record.title}
            </h1>
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
              {record.reference_id}
            </span>
            <span aria-hidden="true">·</span>
            <StatusText status={record.status} />
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Submitted {formatDateTime(record.created_at)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Updated {formatDateTime(record.updated_at)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={retrying}
            onClick={handleRetry}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
            {retrying ? 'Analyzing...' : 'Retry AI Analysis'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Column: Customer Feedback + AI Analysis */}
        <div className="space-y-6 xl:col-span-8">
          {/* Original Customer Feedback */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Original Customer Feedback
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Submitted directly by the customer (unmodified record)
            </p>

            <dl className="mt-5 grid grid-cols-1 gap-4 border-y border-slate-100 py-4 text-xs sm:grid-cols-3 dark:border-slate-800">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Customer Name</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                  {record.customer_name}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Email Address</dt>
                <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{record.email}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Star Rating</dt>
                <dd className="mt-1">
                  <StarRatingDisplay rating={record.rating} showValue />
                </dd>
              </div>
            </dl>

            <div className="mt-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Description</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {record.description}
              </p>
            </div>
          </section>

          {/* AI-Generated Intelligence */}
          <section className="rounded-xl border border-indigo-200/80 bg-indigo-50/30 p-6 dark:border-indigo-900/60 dark:bg-indigo-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  AI-Generated Intelligence
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Engine: <ProviderText provider={record.ai_provider} /> · Analysis Status:{' '}
                  <span className="font-medium">{record.analysis_status}</span> · Attempts:{' '}
                  <span className="font-mono tabular-nums">{record.analysis_attempts}</span>
                </p>
              </div>
              {record.analyzed_at && (
                <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  Analyzed {formatDateTime(record.analyzed_at)}
                </span>
              )}
            </div>

            {record.analysis_status === 'Failed' && record.analysis_error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                <span className="font-semibold">Internal failure detail: </span>
                {record.analysis_error}
              </div>
            )}

            <dl className="mt-5 grid grid-cols-1 gap-4 border-y border-slate-200/70 py-4 sm:grid-cols-3 dark:border-slate-800">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Category</dt>
                <dd className="mt-1">
                  <CategoryText category={record.category} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Priority</dt>
                <dd className="mt-1">
                  <PriorityText priority={record.priority} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Sentiment</dt>
                <dd className="mt-1">
                  <SentimentText sentiment={record.sentiment} />
                </dd>
              </div>
            </dl>

            <div className="mt-5 space-y-4 text-sm">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Summary</p>
                <p className="mt-1 leading-relaxed text-slate-800 dark:text-slate-200">
                  {record.ai_summary || 'Not yet classified.'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Suggested Administrator Action
                </p>
                <p className="mt-1 leading-relaxed text-slate-800 dark:text-slate-200">
                  {record.ai_suggested_action || 'Run Retry AI Analysis to generate recommendations.'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Classification Explanation
                </p>
                <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">
                  {record.ai_reason || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Keywords</p>
                <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {record.ai_keywords?.length ? record.ai_keywords.join(' · ') : '—'}
                </p>
              </div>
            </div>
          </section>

          {/* Internal Notes */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Internal Administrator Notes
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Private to administrators. Never displayed on the public tracking page.
            </p>

            <form onSubmit={handleNoteSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <textarea
                rows={2}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Add investigation context, refund confirmation ID, or follow-up plan..."
                maxLength={1000}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={savingNote || noteContent.trim().length < 2}
                className="inline-flex shrink-0 items-center justify-center gap-2 self-end rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <Send className="h-4 w-4" />
                {savingNote ? 'Saving...' : 'Add Note'}
              </button>
            </form>

            {record.admin_notes?.length ? (
              <ul className="mt-5 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                {[...record.admin_notes].reverse().map((note, idx) => (
                  <li key={note._id || idx} className="py-3.5">
                    <p className="text-sm text-slate-800 dark:text-slate-200">{note.content}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {note.created_by} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatDateTime(note.created_at)}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                No internal notes recorded yet.
              </p>
            )}
          </section>
        </div>

        {/* Right Column: Status Management & History */}
        <div className="space-y-6 xl:col-span-4">
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Update Feedback Status
            </h2>
            <form onSubmit={handleStatusSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="status_select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  New Status
                </label>
                <select
                  id="status_select"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {allowedStatuses.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="status_note"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Optional Note
                </label>
                <textarea
                  id="status_note"
                  rows={3}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Reason for this status change..."
                  maxLength={1000}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={savingStatus}
                className="w-full rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                {savingStatus ? 'Updating...' : 'Save Status Update'}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Status History
            </h2>
            <ol className="mt-4 space-y-4">
              {[...(record.status_history || [])].reverse().map((entry, idx) => (
                <li
                  key={`${entry.new_status}-${idx}`}
                  className="border-b border-slate-100 pb-4 last:border-0 last:pb-0 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {entry.previous_status ? `${entry.previous_status} → ` : ''}
                      {entry.new_status}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {entry.updated_by} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatDateTime(entry.updated_at)}
                    </span>
                  </p>
                  {entry.note && (
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{entry.note}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete feedback record?"
        description={`This permanently deletes ${record.reference_id} and its full history.`}
        confirmLabel="Delete record"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

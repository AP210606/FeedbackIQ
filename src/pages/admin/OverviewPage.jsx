import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquareText,
  RefreshCw,
  SmilePlus,
  Star,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { FeedbackCharts } from '../../components/charts/FeedbackCharts.jsx';
import { ChartSkeleton, KpiGridSkeleton } from '../../components/common/Skeletons.jsx';
import { StarRatingDisplay } from '../../components/common/StarRating.jsx';
import { CategoryText, PriorityText, StatusText } from '../../components/common/StatusIndicators.jsx';
import { api, extractApiError } from '../../services/api.js';
import { formatDate, formatElapsed } from '../../utils/format.js';

export function OverviewPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics?range=all');
      setAnalytics(res.data?.data || null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load dashboard overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleQuickResolve = async (id) => {
    setUpdatingId(id);
    try {
      await api.patch(`/feedback/${id}/status`, {
        status: 'Resolved',
        note: 'Resolved directly from overview urgent queue.',
      });
      toast.success('Feedback marked as Resolved.');
      await loadAnalytics();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update status.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const kpiCards = analytics
    ? [
        {
          label: 'Total Feedback',
          value: analytics.totalFeedback,
          to: '/admin/feedback',
          icon: MessageSquareText,
          accent: 'text-slate-900 dark:text-white',
        },
        {
          label: 'High Priority',
          value: analytics.highPriorityCount,
          to: '/admin/feedback?priority=High',
          icon: AlertOctagon,
          accent: 'text-red-700 dark:text-red-400',
        },
        {
          label: 'Pending',
          value: analytics.pendingCount,
          to: '/admin/feedback?status=Pending',
          icon: Clock,
          accent: 'text-amber-700 dark:text-amber-400',
        },
        {
          label: 'In Progress',
          value: analytics.inProgressCount,
          to: '/admin/feedback?status=In%20Progress',
          icon: Loader2,
          accent: 'text-blue-700 dark:text-blue-400',
        },
        {
          label: 'Resolved',
          value: analytics.resolvedCount,
          to: '/admin/feedback?status=Resolved',
          icon: CheckCircle2,
          accent: 'text-emerald-700 dark:text-emerald-400',
        },
        {
          label: 'Average Rating',
          value: analytics.totalFeedback > 0 ? analytics.averageRating.toFixed(2) : '0.00',
          suffix: '/ 5',
          to: '/admin/analytics',
          icon: Star,
          accent: 'text-amber-600 dark:text-amber-400',
        },
        {
          label: 'Positive Sentiment',
          value: `${analytics.positiveSentimentPercentage}%`,
          to: '/admin/feedback?sentiment=Positive',
          icon: SmilePlus,
          accent: 'text-emerald-700 dark:text-emerald-400',
        },
        {
          label: 'Pending AI Analysis',
          value: analytics.pendingAnalysisCount,
          to: '/admin/pending-analysis',
          icon: Sparkles,
          accent: 'text-purple-700 dark:text-purple-400',
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Operations Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live database metrics, priority triage alerts, and classification trends across all
            customer feedback.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAnalytics}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {loading && !analytics ? (
        <>
          <KpiGridSkeleton count={8} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
        </>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.label}
                  to={card.to}
                  className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/60"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {card.label}
                    </p>
                    <Icon className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 dark:text-slate-500 dark:group-hover:text-indigo-400" />
                  </div>
                  <p className={`mt-3 font-mono text-2xl font-bold tabular-nums ${card.accent}`}>
                    {card.value}
                    {card.suffix && (
                      <span className="ml-1 text-xs font-normal text-slate-400">{card.suffix}</span>
                    )}
                  </p>
                </Link>
              );
            })}
          </div>

          {/* Empty database notice */}
          {analytics && analytics.totalFeedback === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                No feedback records yet
              </h2>
              <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-600 dark:text-slate-400">
                Submit feedback through the public customer form to watch live AI classification,
                KPIs, and MongoDB analytics populate automatically.
              </p>
              <Link
                to="/submit"
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                Open Public Feedback Form
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}

          {/* High Priority Overview & Recent Feedback */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* High Priority Overview */}
            <section className="rounded-xl border border-slate-200 bg-white xl:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Unresolved High Priority
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Oldest urgent complaints requiring attention
                  </p>
                </div>
                <Link
                  to="/admin/high-priority"
                  className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                >
                  View all
                </Link>
              </div>
              {analytics?.highPriorityOverview?.length ? (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analytics.highPriorityOverview.map((item) => (
                    <li key={item._id} className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/admin/feedback/${item._id}`}
                            className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-400"
                          >
                            {item.title}
                          </Link>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {item.customer_name} · {formatElapsed(item.created_at)}
                          </p>
                        </div>
                        <StatusText status={item.status} />
                      </div>
                      {item.ai_summary && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {item.ai_summary}
                        </p>
                      )}
                      <div className="mt-3 flex items-center gap-3">
                        <Link
                          to={`/admin/feedback/${item._id}`}
                          className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                        >
                          View details
                        </Link>
                        <button
                          type="button"
                          disabled={updatingId === item._id}
                          onClick={() => handleQuickResolve(item._id)}
                          className="text-xs font-medium text-emerald-700 hover:underline disabled:opacity-50 dark:text-emerald-400"
                        >
                          {updatingId === item._id ? 'Updating...' : 'Mark resolved'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No unresolved high-priority complaints.
                </div>
              )}
            </section>

            {/* Recent Feedback */}
            <section className="rounded-xl border border-slate-200 bg-white xl:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Recent Feedback
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Latest submissions stored in MongoDB
                  </p>
                </div>
                <Link
                  to="/admin/feedback"
                  className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                >
                  Open full table
                </Link>
              </div>
              {analytics?.recentFeedback?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Customer / Title</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Priority</th>
                        <th className="px-4 py-3">Rating</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {analytics.recentFeedback.map((item) => (
                        <tr
                          key={item._id}
                          className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="max-w-[230px] px-4 py-3">
                            <Link
                              to={`/admin/feedback/${item._id}`}
                              className="block truncate font-medium text-slate-900 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-400"
                            >
                              {item.title}
                            </Link>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {item.customer_name}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <CategoryText category={item.category} />
                          </td>
                          <td className="px-4 py-3">
                            <PriorityText priority={item.priority} />
                          </td>
                          <td className="px-4 py-3">
                            <StarRatingDisplay rating={item.rating} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusText status={item.status} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {formatDate(item.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Recent submissions will appear here.
                </div>
              )}
            </section>
          </div>

          {/* All 6 Analytics Charts */}
          <FeedbackCharts analytics={analytics} />
        </>
      )}
    </div>
  );
}

import { CATEGORIES, PRIORITIES, SENTIMENTS, STATUSES } from '../config/constants.js';
import { Feedback } from '../models/Feedback.js';

function resolveDateBounds({ range = '30d', startDate, endDate }) {
  const now = new Date();
  const end = new Date(now);
  end.setUTCHours(23, 59, 59, 999);

  if (range === 'all') {
    return { match: {}, label: 'All Time', start: null, end: null };
  }

  if (range === 'custom') {
    const dateCond = {};
    let startObj = null;
    let endObj = null;
    if (startDate) {
      const parsed = new Date(startDate);
      if (!Number.isNaN(parsed.getTime())) {
        startObj = parsed;
        dateCond.$gte = parsed;
      }
    }
    if (endDate) {
      const parsed = new Date(endDate);
      if (!Number.isNaN(parsed.getTime())) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
          parsed.setUTCHours(23, 59, 59, 999);
        }
        endObj = parsed;
        dateCond.$lte = parsed;
      }
    }
    return {
      match: Object.keys(dateCond).length ? { created_at: dateCond } : {},
      label: 'Custom Range',
      start: startObj,
      end: endObj,
    };
  }

  const start = new Date(now);
  if (range === 'today') {
    start.setUTCHours(0, 0, 0, 0);
    return { match: { created_at: { $gte: start, $lte: end } }, label: 'Today', start, end };
  }

  const daysMap = { '7d': 7, '30d': 30, '90d': 90 };
  const days = daysMap[range] || 30;
  start.setUTCDate(start.getUTCDate() - (days - 1));
  start.setUTCHours(0, 0, 0, 0);

  return {
    match: { created_at: { $gte: start, $lte: end } },
    label: `Last ${days} Days`,
    start,
    end,
  };
}

function mapBuckets(rawBuckets, allowedKeys, { includeUnclassified = false } = {}) {
  const map = new Map();
  for (const key of allowedKeys) {
    map.set(key, 0);
  }
  let unclassified = 0;

  for (const row of rawBuckets || []) {
    if (row._id && map.has(row._id)) {
      map.set(row._id, row.count);
    } else if (includeUnclassified) {
      unclassified += row.count;
    }
  }

  const result = {};
  for (const [key, val] of map.entries()) {
    result[key] = val;
  }
  if (includeUnclassified && unclassified > 0) {
    result.Unclassified = unclassified;
  }
  return result;
}

export async function getAnalytics(req, res) {
  const { range, startDate, endDate } = req.validatedQuery;
  const { match, label, start, end } = resolveDateBounds({ range, startDate, endDate });

  const pipeline = [
    { $match: match },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              avgRating: { $avg: '$rating' },
              highPriority: { $sum: { $cond: [{ $eq: ['$priority', 'High'] }, 1, 0] } },
              unresolvedHighPriority: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$priority', 'High'] },
                        { $in: ['$status', ['Pending Analysis', 'Pending', 'In Progress']] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              pending: { $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] } },
              inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
              resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
              rejected: { $sum: { $cond: [{ $eq: ['$status', 'Rejected'] }, 1, 0] } },
              pendingAnalysis: {
                $sum: { $cond: [{ $eq: ['$status', 'Pending Analysis'] }, 1, 0] },
              },
              failedAnalysis: {
                $sum: { $cond: [{ $eq: ['$analysis_status', 'Failed'] }, 1, 0] },
              },
              positiveSentiment: {
                $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] },
              },
              classifiedSentiment: {
                $sum: { $cond: [{ $ne: ['$sentiment', null] }, 1, 0] },
              },
            },
          },
        ],
        byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        bySentiment: [{ $group: { _id: '$sentiment', count: { $sum: 1 } } }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byRating: [{ $group: { _id: '$rating', count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
        trends: [
          {
            $group: {
              _id: {
                $dateToString: { format: '%Y-%m-%d', date: '$created_at', timezone: 'UTC' },
              },
              count: { $sum: 1 },
              highPriority: { $sum: { $cond: [{ $eq: ['$priority', 'High'] }, 1, 0] } },
              avgRating: { $avg: '$rating' },
            },
          },
          { $sort: { _id: 1 } },
        ],
        recent: [
          { $sort: { created_at: -1 } },
          { $limit: 6 },
          {
            $project: {
              reference_id: 1,
              customer_name: 1,
              title: 1,
              category: 1,
              priority: 1,
              sentiment: 1,
              rating: 1,
              status: 1,
              analysis_status: 1,
              created_at: 1,
            },
          },
        ],
        urgent: [
          {
            $match: {
              priority: 'High',
              status: { $in: ['Pending Analysis', 'Pending', 'In Progress'] },
            },
          },
          { $sort: { created_at: 1 } },
          { $limit: 5 },
          {
            $project: {
              reference_id: 1,
              customer_name: 1,
              title: 1,
              ai_summary: 1,
              status: 1,
              rating: 1,
              category: 1,
              created_at: 1,
            },
          },
        ],
      },
    },
  ];

  const [aggregated] = await Feedback.aggregate(pipeline);
  const s = aggregated?.summary?.[0] || {
    total: 0,
    avgRating: 0,
    highPriority: 0,
    unresolvedHighPriority: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    rejected: 0,
    pendingAnalysis: 0,
    failedAnalysis: 0,
    positiveSentiment: 0,
    classifiedSentiment: 0,
  };

  const totalFeedback = s.total || 0;
  const averageRating = totalFeedback > 0 ? Number((s.avgRating || 0).toFixed(2)) : 0;
  const resolutionPercentage =
    totalFeedback > 0 ? Number(((s.resolved / totalFeedback) * 100).toFixed(1)) : 0;
  const positiveSentimentPercentage =
    s.classifiedSentiment > 0
      ? Number(((s.positiveSentiment / s.classifiedSentiment) * 100).toFixed(1))
      : 0;

  const categoryCounts = mapBuckets(aggregated?.byCategory, CATEGORIES, {
    includeUnclassified: true,
  });
  const priorityCounts = mapBuckets(aggregated?.byPriority, PRIORITIES, {
    includeUnclassified: true,
  });
  const sentimentCounts = mapBuckets(aggregated?.bySentiment, SENTIMENTS, {
    includeUnclassified: true,
  });
  const statusCounts = mapBuckets(aggregated?.byStatus, STATUSES);

  const ratingMap = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of aggregated?.byRating || []) {
    if (ratingMap[row._id] !== undefined) {
      ratingMap[row._id] = row.count;
    }
  }

  const trends = (aggregated?.trends || []).map((row) => ({
    date: row._id,
    count: row.count,
    highPriority: row.highPriority,
    avgRating: Number((row.avgRating || 0).toFixed(2)),
  }));

  return res.status(200).json({
    success: true,
    data: {
      range: { key: range, label, start, end, timezone: 'UTC' },
      totalFeedback,
      averageRating,
      resolutionPercentage,
      positiveSentimentPercentage,
      highPriorityCount: s.highPriority,
      unresolvedHighPriorityCount: s.unresolvedHighPriority,
      pendingCount: s.pending,
      inProgressCount: s.inProgress,
      resolvedCount: s.resolved,
      rejectedCount: s.rejected,
      pendingAnalysisCount: s.pendingAnalysis,
      failedAnalysisCount: s.failedAnalysis,
      categoryCounts,
      priorityCounts,
      sentimentCounts,
      statusCounts,
      ratingCounts: ratingMap,
      trends,
      recentFeedback: (aggregated?.recent || []).map((doc) => ({
        ...doc,
        _id: doc._id.toString(),
      })),
      highPriorityOverview: (aggregated?.urgent || []).map((doc) => ({
        ...doc,
        _id: doc._id.toString(),
      })),
    },
  });
}

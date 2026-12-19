import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  Minus,
  ThumbsDown,
  ThumbsUp,
  XCircle,
  Zap,
} from 'lucide-react';

export function PriorityText({ priority }) {
  if (!priority) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">Unclassified</span>;
  }
  const map = {
    High: {
      cls: 'text-red-700 dark:text-red-400 font-semibold',
      icon: Zap,
    },
    Medium: {
      cls: 'text-amber-700 dark:text-amber-400 font-medium',
      icon: AlertTriangle,
    },
    Low: {
      cls: 'text-emerald-700 dark:text-emerald-400 font-medium',
      icon: Minus,
    },
  };
  const cfg = map[priority] || { cls: 'text-slate-600 dark:text-slate-400', icon: HelpCircle };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {priority}
    </span>
  );
}

export function SentimentText({ sentiment }) {
  if (!sentiment) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">Unclassified</span>;
  }
  const map = {
    Positive: { cls: 'text-emerald-700 dark:text-emerald-400', icon: ThumbsUp },
    Negative: { cls: 'text-red-700 dark:text-red-400', icon: ThumbsDown },
    Neutral: { cls: 'text-slate-600 dark:text-slate-400', icon: Minus },
  };
  const cfg = map[sentiment] || { cls: 'text-slate-600 dark:text-slate-400', icon: HelpCircle };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {sentiment}
    </span>
  );
}

export function StatusText({ status }) {
  const map = {
    'Pending Analysis': { cls: 'text-purple-700 dark:text-purple-400', icon: HelpCircle },
    Pending: { cls: 'text-amber-700 dark:text-amber-400', icon: Clock },
    'In Progress': { cls: 'text-blue-700 dark:text-blue-400', icon: Loader2 },
    Resolved: { cls: 'text-emerald-700 dark:text-emerald-400', icon: CheckCircle2 },
    Rejected: { cls: 'text-slate-600 dark:text-slate-400', icon: XCircle },
  };
  const cfg = map[status] || { cls: 'text-slate-600 dark:text-slate-400', icon: Clock };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {status}
    </span>
  );
}

export function CategoryText({ category }) {
  if (!category) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">Unclassified</span>;
  }
  return <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">{category}</span>;
}

export function ProviderText({ provider }) {
  if (!provider) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">Not run</span>;
  }
  if (provider === 'gemini') {
    return (
      <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
        Gemini AI (Live)
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
      Mock Classifier (Keyword)
    </span>
  );
}

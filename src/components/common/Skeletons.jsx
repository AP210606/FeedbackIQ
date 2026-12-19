export function KpiGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-[104px] animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mt-4 h-7 w-16 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-800">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex h-12 items-center gap-4 px-4">
          <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-28 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 flex-1 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-16 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="h-[310px] animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="h-4 w-40 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-6 h-[220px] rounded-lg bg-slate-100 dark:bg-slate-800/60" />
    </div>
  );
}

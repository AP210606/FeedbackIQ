import { Star } from 'lucide-react';
import { useState } from 'react';

const RATING_LABELS = {
  1: 'Very dissatisfied',
  2: 'Dissatisfied',
  3: 'Neutral',
  4: 'Satisfied',
  5: 'Very satisfied',
};

export function StarRatingInput({ value = 0, onChange, error, id = 'rating-group' }) {
  const [hovered, setHovered] = useState(0);
  const displayValue = hovered || value;

  return (
    <div>
      <div
        id={id}
        role="radiogroup"
        aria-label="Star rating from 1 to 5"
        className="flex flex-wrap items-center gap-2"
        onMouseLeave={() => setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= displayValue;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} star${star > 1 ? 's' : ''} — ${RATING_LABELS[star]}`}
              onClick={() => onChange(star)}
              onMouseEnter={() => setHovered(star)}
              className={`flex h-11 w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                active
                  ? 'border-amber-300 bg-amber-50 text-amber-500 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-400'
                  : 'border-slate-200 bg-white text-slate-300 hover:border-slate-300 hover:text-amber-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-600 dark:hover:border-slate-600'
              }`}
            >
              <Star className="h-5 w-5" fill={active ? 'currentColor' : 'none'} />
            </button>
          );
        })}
        {displayValue > 0 && (
          <span className="ml-2 text-sm font-medium text-slate-600 dark:text-slate-400">
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {displayValue}/5
            </span>{' '}
            · {RATING_LABELS[displayValue]}
          </span>
        )}
      </div>
      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function StarRatingDisplay({ rating = 0, showValue = false }) {
  const numeric = Math.max(0, Math.min(5, Number(rating) || 0));
  return (
    <span className="inline-flex items-center gap-0.5 whitespace-nowrap" aria-label={`${numeric} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`h-3.5 w-3.5 ${
            star <= numeric ? 'text-amber-500 dark:text-amber-400' : 'text-slate-200 dark:text-slate-700'
          }`}
          fill={star <= numeric ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
      ))}
      {showValue && (
        <span className="ml-1.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
          {numeric}/5
        </span>
      )}
    </span>
  );
}

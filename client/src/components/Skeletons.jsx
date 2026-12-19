export function CardSkeletonGrid({ count = 3, cols = 'md:grid-cols-3' }) {
  return (
    <div className={`grid grid-cols-1 gap-6 ${cols}`} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-lg border border-line bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="skeleton h-5 w-24 rounded-full" />
            <div className="skeleton h-5 w-16 rounded" />
          </div>
          <div className="skeleton h-6 w-4/5 rounded" />
          <div className="space-y-2">
            <div className="skeleton h-3.5 w-full rounded" />
            <div className="skeleton h-3.5 w-5/6 rounded" />
          </div>
          <div className="pt-2 flex gap-2">
            <div className="skeleton h-9 w-28 rounded-md" />
            <div className="skeleton h-9 w-28 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="rounded-lg border border-line bg-white p-5 space-y-3"
        >
          <div className="flex items-center gap-3">
            <div className="skeleton h-5 w-24 rounded-full" />
            <div className="skeleton h-4 w-32 rounded" />
          </div>
          <div className="skeleton h-6 w-2/3 rounded" />
          <div className="skeleton h-4 w-full rounded" />
          <div className="skeleton h-4 w-4/5 rounded" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 4 }) {
  return (
    <div className="rounded-lg border border-line bg-white overflow-hidden" aria-busy="true">
      <div className="bg-parchment px-4 py-3 flex gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="skeleton h-4 flex-1 rounded" />
        ))}
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="px-4 py-3.5 flex gap-4">
            {Array.from({ length: cols }).map((_, c) => (
              <div key={c} className="skeleton h-4 flex-1 rounded" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

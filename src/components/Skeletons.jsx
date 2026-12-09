export function PageLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-surface p-gutter-lg" aria-busy="true" aria-label="Loading page">
      <div className="max-w-7xl mx-auto flex flex-col gap-gutter-lg animate-pulse">
        <div className="h-14 rounded-lg bg-surface-container-lowest border border-outline-variant" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
          <div className="h-36 rounded-lg bg-surface-container-lowest border border-outline-variant" />
          <div className="h-36 rounded-lg bg-surface-container-lowest border border-outline-variant" />
          <div className="h-36 rounded-lg bg-surface-container-lowest border border-outline-variant" />
        </div>
        <div className="h-64 rounded-lg bg-surface-container-lowest border border-outline-variant" />
      </div>
    </div>
  );
}

export function CardGridSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg animate-pulse" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-44 rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col justify-between"
        >
          <div className="flex justify-between">
            <div className="h-5 w-24 rounded-full bg-surface-container" />
            <div className="h-5 w-20 rounded-full bg-surface-container" />
          </div>
          <div className="space-y-2">
            <div className="h-5 w-3/4 rounded bg-surface-container" />
            <div className="h-4 w-1/2 rounded bg-surface-container-low" />
          </div>
          <div className="h-2 w-full rounded-full bg-surface-container" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg animate-pulse space-y-3" aria-busy="true">
      <div className="h-8 bg-surface-container-low rounded" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 bg-surface-container-low/60 rounded" />
      ))}
    </div>
  );
}

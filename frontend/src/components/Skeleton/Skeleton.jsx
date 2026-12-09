export function DashboardSkeleton() {
  return (
    <div className="stack" role="status" aria-label="Loading dashboard">
      <div className="grid">
        {[1, 2, 3].map((k) => (
          <div className="card metric-card" key={k}>
            <div className="skeleton skeleton-line skeleton-sm" />
            <div className="skeleton skeleton-hero" />
            <div className="skeleton skeleton-line skeleton-md" />
          </div>
        ))}
      </div>
      <div className="card">
        <div className="skeleton skeleton-line skeleton-sm" />
        <div className="skeleton skeleton-line skeleton-lg" />
        <div className="skeleton skeleton-line skeleton-md" />
      </div>
    </div>
  )
}

export function ListSkeleton({ rows = 3 }) {
  return (
    <div className="stack" role="status" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div className="card" key={i}>
          <div className="skeleton skeleton-line skeleton-sm" />
          <div className="skeleton skeleton-line skeleton-lg" />
          <div className="skeleton skeleton-line skeleton-md" />
        </div>
      ))}
    </div>
  )
}

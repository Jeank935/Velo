export function LoadingSkeleton({ label = 'Cargando vista analítica...' }: { label?: string }) {
  return (
    <div className="grid gap-4" role="status" aria-live="polite" aria-label={label}>
      <div className="lojagas-card h-28 animate-pulse bg-white/80 p-5" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lojagas-card h-28 animate-pulse bg-white/80" />
        <div className="lojagas-card h-28 animate-pulse bg-white/80" />
        <div className="lojagas-card h-28 animate-pulse bg-white/80" />
        <div className="lojagas-card h-28 animate-pulse bg-white/80" />
      </div>
      <div className="lojagas-card h-72 animate-pulse bg-white/80" />
    </div>
  );
}

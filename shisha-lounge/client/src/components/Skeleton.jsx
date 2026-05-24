// Reusable skeleton loader — dark theme, animate-pulse.

export function Skeleton({ w = 'w-full', h = 'h-4', className = '' }) {
  return <div className={`${w} ${h} bg-slate-700/60 rounded animate-pulse ${className}`} />;
}

export function SkeletonCard({ className = '' }) {
  return (
    <div className={`bg-slate-800 border border-slate-700 rounded-xl p-4 space-y-3 ${className}`}>
      <Skeleton h="h-3" w="w-24" />
      <Skeleton h="h-7" w="w-32" />
    </div>
  );
}

export function SkeletonRow({ cols = 5 }) {
  const widths = ['w-32', 'w-24', 'w-40', 'w-16', 'w-20'];
  return (
    <tr className="border-b border-slate-700/50">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <Skeleton h="h-3.5" w={widths[i % widths.length]} />
        </td>
      ))}
    </tr>
  );
}

export function SkeletonTable({ rows = 5, cols = 5 }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
      <table className="w-full">
        <tbody>
          {Array.from({ length: rows }).map((_, i) => (
            <SkeletonRow key={i} cols={cols} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-slate-800 border border-slate-700 rounded-xl p-4 space-y-3">
          <Skeleton h="h-3" w="w-40" />
          <Skeleton h="h-48" />
        </div>
        <SkeletonCard className="h-64" />
      </div>
    </div>
  );
}

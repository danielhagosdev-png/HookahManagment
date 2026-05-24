// Reusable pagination bar — dark theme matching admin dashboard.
// Usage: <Pagination page={1} totalPages={10} onPage={(p) => setPage(p)} />

export default function Pagination({ page, totalPages, total, limit, onPage }) {
  if (!totalPages || totalPages <= 1) return null;

  const pages = [];
  const around = 2; // pages either side of current

  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= around) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…');
    }
  }

  const btn = (label, target, disabled = false, active = false) => (
    <button
      key={`${label}-${target}`}
      onClick={() => !disabled && target !== '…' && onPage(target)}
      disabled={disabled || target === '…'}
      className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-40 disabled:cursor-default"
      style={{
        background:  active ? '#c9a22722' : '#161616',
        color:       active ? '#c9a227'   : target === '…' ? '#555' : '#888',
        border:      `1px solid ${active ? '#c9a22744' : '#1e1e1e'}`,
        cursor:      disabled || target === '…' ? 'default' : 'pointer',
        minWidth:    32,
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="flex items-center justify-between flex-wrap gap-3 mt-4">
      <span className="text-xs" style={{ color: '#666' }}>
        {total != null ? `${total} total · ` : ''}Page {page} of {totalPages}
        {limit != null ? ` · ${limit} per page` : ''}
      </span>
      <div className="flex items-center gap-1">
        {btn('←', page - 1, page <= 1)}
        {pages.map((p) => btn(p, p, false, p === page))}
        {btn('→', page + 1, page >= totalPages)}
      </div>
    </div>
  );
}

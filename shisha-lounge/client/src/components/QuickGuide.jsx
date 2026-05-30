/**
 * QuickGuide — collapsible step-by-step admin guide.
 * Used both as a standalone page (/admin/quick-guide) and as a modal
 * triggered by the ? button in the AdminLayout header.
 *
 * Content lives in src/data/quickGuide.json — edit that file to update
 * any instructions without touching this component.
 */
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import GUIDE from '../data/quickGuide.json';

/* ── Print styles injected once ────────────────────────────────────────── */
const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #quick-guide-root, #quick-guide-root * { visibility: visible !important; }
  #quick-guide-root {
    position: fixed; inset: 0; background: #fff !important;
    color: #111 !important; padding: 2rem;
  }
  .no-print { display: none !important; }
  .guide-card { break-inside: avoid; border: 1px solid #ccc !important; margin-bottom: 1.5rem; }
  .guide-step { border-left: 3px solid #c9a227 !important; }
  a { color: #c9a227 !important; }
}
`;

/* ── Single step row ────────────────────────────────────────────────────── */
function Step({ index, label, detail }) {
  return (
    <div
      className="guide-step flex gap-4 py-3 px-3 rounded-lg"
      style={{
        borderLeft: '3px solid rgba(201,162,39,0.5)',
        background: 'rgba(255,255,255,0.03)',
        animation: `fadeUp 0.35s ease both`,
        animationDelay: `${index * 60}ms`,
      }}
    >
      {/* Step number */}
      <div
        className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
        style={{
          background: 'rgba(201,162,39,0.15)',
          border: '1px solid rgba(201,162,39,0.4)',
          color: '#c9a227',
        }}
      >
        {index + 1}
      </div>
      <div>
        <div className="text-sm font-semibold text-slate-100 mb-0.5">{label}</div>
        <div className="text-xs text-slate-400 leading-relaxed">{detail}</div>
      </div>
    </div>
  );
}

/* ── Single guide section card ──────────────────────────────────────────── */
function GuideCard({ section, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className="guide-card rounded-2xl overflow-hidden"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)',
        transition: 'border-color 0.2s',
        borderColor: open ? `${section.color}44` : undefined,
      }}
    >
      {/* Header / toggle */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-white/5"
        aria-expanded={open}
      >
        {/* Colour dot + icon */}
        <span
          className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-xl"
          style={{ background: `${section.color}22`, border: `1px solid ${section.color}44` }}
        >
          {section.icon}
        </span>

        {/* Title + summary */}
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-slate-100 text-sm">{section.title}</div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">{section.summary}</div>
        </div>

        {/* Chevron */}
        <span
          className="shrink-0 text-slate-500 transition-transform duration-200"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', fontSize: 12 }}
          aria-hidden
        >
          ▼
        </span>
      </button>

      {/* Body */}
      {open && (
        <div className="px-5 pb-5">
          {/* Divider */}
          <div className="mb-4 h-px" style={{ background: `linear-gradient(to right, ${section.color}44, transparent)` }} />

          {/* Steps */}
          <div className="flex flex-col gap-2">
            {section.steps.map((s, i) => (
              <Step key={i} index={i} label={s.label} detail={s.detail} />
            ))}
          </div>

          {/* Tip */}
          {section.tip && (
            <div
              className="mt-4 px-4 py-3 rounded-xl text-xs text-slate-300 leading-relaxed"
              style={{ background: 'rgba(201,162,39,0.08)', border: '1px solid rgba(201,162,39,0.2)' }}
            >
              <span className="text-amber-400 font-semibold">💡 Tip: </span>
              {section.tip}
            </div>
          )}

          {/* Go-there link */}
          {section.link && (
            <div className="mt-4 flex justify-end">
              <Link
                to={section.link}
                className="no-print text-xs px-4 py-2 rounded-lg transition-all duration-200 hover:scale-105"
                style={{
                  background: `${section.color}22`,
                  border: `1px solid ${section.color}44`,
                  color: section.color,
                }}
              >
                Go there →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Main component — works standalone or as modal content ──────────────── */
export default function QuickGuide({ modal = false, onClose }) {
  const [search, setSearch] = useState('');

  /* Inject print CSS once */
  useEffect(() => {
    const id = 'quick-guide-print-css';
    if (!document.getElementById(id)) {
      const style = document.createElement('style');
      style.id = id;
      style.textContent = PRINT_CSS;
      document.head.appendChild(style);
    }
  }, []);

  /* Close on Escape */
  const onKeyDown = useCallback((e) => {
    if (e.key === 'Escape' && onClose) onClose();
  }, [onClose]);

  useEffect(() => {
    if (modal) {
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    }
  }, [modal, onKeyDown]);

  const filtered = GUIDE.filter((s) =>
    !search ||
    s.title.toLowerCase().includes(search.toLowerCase()) ||
    s.steps.some((st) => st.label.toLowerCase().includes(search.toLowerCase()))
  );

  const content = (
    <div id="quick-guide-root">
      {/* ── Header ── */}
      <div
        className="flex items-start justify-between gap-4 mb-6"
        style={modal ? { paddingBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.07)' } : {}}
      >
        <div>
          <h2
            className="font-serif text-2xl text-amber-400"
            style={{ textShadow: '0 0 20px rgba(201,162,39,0.3)' }}
          >
            Quick Guide
          </h2>
          <p className="text-slate-500 text-xs mt-1">
            Step-by-step instructions for common tasks. Click a card to expand it.
          </p>
        </div>

        <div className="flex items-center gap-2 no-print shrink-0">
          {/* Print button */}
          <button
            onClick={() => window.print()}
            title="Print guide"
            className="text-xs px-3 py-1.5 rounded-lg transition-all duration-200 hover:scale-105 flex items-center gap-1.5"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#94a3b8',
            }}
          >
            🖨 Print
          </button>

          {/* Close button (modal only) */}
          {modal && onClose && (
            <button
              onClick={onClose}
              title="Close (Esc)"
              className="text-slate-400 hover:text-slate-100 transition-colors w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10"
              aria-label="Close guide"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* ── Search ── */}
      <div className="relative mb-5 no-print">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm pointer-events-none">🔍</span>
        <input
          type="text"
          placeholder="Search guide…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 rounded-xl text-sm bg-white/5 border border-white/8 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-500/50 transition-colors"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs"
          >
            ✕
          </button>
        )}
      </div>

      {/* ── Cards ── */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-500">
          <div className="text-3xl mb-3">🔍</div>
          <div className="text-sm">No sections match "{search}"</div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((section, i) => (
            <GuideCard
              key={section.id}
              section={section}
              defaultOpen={i === 0 && !search}
            />
          ))}
        </div>
      )}

      {/* ── Footer ── */}
      <div className="mt-8 pt-4 text-center text-xs text-slate-600 border-t border-white/5">
        Bab el Hara Management Guide · Last updated {new Date().toLocaleDateString('en-CA')}
      </div>
    </div>
  );

  /* ── Standalone page mode ── */
  if (!modal) {
    return (
      <div className="max-w-2xl mx-auto py-4">
        {content}
      </div>
    );
  }

  /* ── Modal overlay mode ── */
  return (
    <div
      className="no-print"
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end',
        padding: '1rem',
        background: 'rgba(0,0,0,0.55)',
        backdropFilter: 'blur(4px)',
        animation: 'fadeIn 0.2s ease',
      }}
      onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
    >
      <div
        style={{
          width: '100%', maxWidth: 520,
          maxHeight: 'calc(100vh - 2rem)',
          overflowY: 'auto',
          borderRadius: 20,
          background: 'linear-gradient(160deg, #161b22 0%, #0d1117 100%)',
          border: '1px solid rgba(201,162,39,0.18)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(201,162,39,0.08)',
          padding: '1.5rem',
          animation: 'slideInRight 0.25s ease',
          marginTop: '3.5rem', /* clear the sticky header */
        }}
      >
        {content}
      </div>
    </div>
  );
}

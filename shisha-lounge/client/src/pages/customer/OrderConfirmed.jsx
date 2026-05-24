import { Link, useLocation, Navigate } from 'react-router-dom';

function money(cents) { return `$${(cents / 100).toFixed(2)}`; }

export default function OrderConfirmed() {
  const { state } = useLocation();
  if (!state) return <Navigate to="/order" replace />;

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center">
      <div className="text-6xl mb-4">🎉</div>
      <h1 className="font-serif text-4xl text-amber-400 mb-2">Order received</h1>
      <p className="text-stone-300 mb-8">
        Your server has been notified. Sit back — your order is on its way.
      </p>

      <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6 text-left">
        {state.customer_name && (
          <Row label="Logged in as" value={state.customer_name} />
        )}
        <Row label="Table"   value={state.table_label} />
        <Row label="Items"   value={`${state.item_count} item${state.item_count === 1 ? '' : 's'}`} />
        <Row label="Subtotal" value={money(state.subtotal)} />
        <div className="text-xs text-stone-500 mt-3">
          Reference #{state.order_id} · The final bill (with tax) will be brought to your table when you're done.
        </div>
      </div>

      {state.is_new_account && (
        <div className="mt-4 bg-amber-900/20 border border-amber-700/40 rounded-2xl p-4 text-sm text-amber-200">
          <div className="font-semibold mb-1">🌟 Welcome to our loyalty programme!</div>
          Your account has been created. Use your phone number and PIN to sign in next time and earn points on every visit.
        </div>
      )}

      {state.customer_id && !state.is_new_account && (
        <div className="mt-4 bg-emerald-900/20 border border-emerald-700/40 rounded-2xl p-4 text-sm text-emerald-200">
          ⭐ Points will be added to your account once your bill is paid.
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3 justify-center">
        <Link
          to="/order"
          className="px-5 py-2 rounded-full bg-amber-500 text-stone-900 font-semibold hover:bg-amber-400 transition-colors"
        >
          Order something else
        </Link>
        <Link
          to="/menu"
          className="px-5 py-2 rounded-full border border-stone-700 hover:border-amber-500 hover:text-amber-400 transition-colors"
        >
          Back to menu
        </Link>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between py-2 border-b border-stone-800 last:border-0">
      <span className="text-stone-400 text-sm">{label}</span>
      <span className="text-stone-100 font-medium">{value}</span>
    </div>
  );
}

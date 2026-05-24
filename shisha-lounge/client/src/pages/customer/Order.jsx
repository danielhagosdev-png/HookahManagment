// Guest ordering flow.
//
// Steps:
//   1) Pick your table from the dropdown.
//   2) We check with the server whether a staff member has opened a tab
//      on that table. If not, we explain and stop.
//   3) Customer browses menu, taps items to add to cart.
//   4) Customer reviews cart, optionally adds their name, submits.
//   5) Confirmation page.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { flavorImg } from '../../utils/flavorImg';

function money(cents) { return `$${(cents / 100).toFixed(2)}`; }

export default function CustomerOrder() {
  const navigate = useNavigate();

  const [tables, setTables] = useState([]);
  const [menu, setMenu]     = useState([]);
  const [tableId, setTableId] = useState('');
  const [sessionInfo, setSessionInfo] = useState(null); // null | {has_open_session, table_label}
  const [checkingSession, setCheckingSession] = useState(false);

  const [cart, setCart]       = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]     = useState(null);

  // Identity panel: 'guest' | 'signin' | 'register'
  const [identityMode, setIdentityMode] = useState('guest');
  const [signinPhone,  setSigninPhone]  = useState('');
  const [signinPin,    setSigninPin]    = useState('');
  const [regName,      setRegName]      = useState('');
  const [regPhone,     setRegPhone]     = useState('');
  const [regPin,       setRegPin]       = useState('');
  const [regEmail,     setRegEmail]     = useState('');

  // Load tables + menu on mount.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get('/api/public/tables'),
      api.get('/api/public/menu'),
    ])
      .then(([t, m]) => { if (!cancelled) { setTables(t); setMenu(m); } })
      .catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, []);

  // When the user picks a table, ask the server if it has an open tab.
  useEffect(() => {
    if (!tableId) { setSessionInfo(null); return undefined; }
    setCheckingSession(true);
    let cancelled = false;
    api.get(`/api/public/tables/${tableId}/session`)
      .then((info) => { if (!cancelled) setSessionInfo(info); })
      .catch((e) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setCheckingSession(false); });
    return () => { cancelled = true; };
  }, [tableId]);

  // ---- Cart helpers --------------------------------------------------
  const addToCart = (item) => {
    setCart((c) => {
      const existing = c[item.id];
      return {
        ...c,
        [item.id]: { item, qty: (existing?.qty || 0) + 1 },
      };
    });
  };
  const decrement = (id) => {
    setCart((c) => {
      const existing = c[id];
      if (!existing) return c;
      if (existing.qty <= 1) {
        const next = { ...c };
        delete next[id];
        return next;
      }
      return { ...c, [id]: { ...existing, qty: existing.qty - 1 } };
    });
  };
  const removeFromCart = (id) => {
    setCart((c) => {
      const next = { ...c };
      delete next[id];
      return next;
    });
  };

  const cartLines = Object.values(cart);
  const subtotal = useMemo(
    () => cartLines.reduce((s, l) => s + l.item.price_cents * l.qty, 0),
    [cartLines],
  );

  // ---- Submit --------------------------------------------------------
  const submit = async () => {
    if (!tableId || !sessionInfo?.has_open_session || cartLines.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        items: cartLines.map((l) => ({ menu_item_id: l.item.id, quantity: l.qty })),
      };
      if (identityMode === 'signin') {
        payload.customer_login = { phone: signinPhone.trim(), pin: signinPin.trim() };
      } else if (identityMode === 'register') {
        payload.customer_register = {
          name:  regName.trim(),
          phone: regPhone.trim(),
          pin:   regPin.trim(),
          email: regEmail.trim() || undefined,
        };
      }
      const res = await api.post(`/api/public/orders/${tableId}/items`, payload);
      navigate('/order/confirmed', {
        state: {
          ...res,
          table_label: sessionInfo.table_label || '',
          item_count:  cartLines.length,
          subtotal,
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Render --------------------------------------------------------
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
      <header className="text-center mb-10">
        <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">Self-serve ordering</div>
        <h1 className="font-serif text-4xl sm:text-5xl text-stone-100">Order at your table</h1>
        <p className="text-stone-400 mt-3 max-w-xl mx-auto text-sm">
          Pick your table number from the menu on your seat. We'll deliver your order — no need to flag anyone down.
        </p>
      </header>

      {error && (
        <div className="text-red-300 bg-red-900/30 border border-red-700/50 rounded-xl p-3 mb-6 text-sm">
          {error}
        </div>
      )}

      {/* Step 1: pick a table */}
      <section className="bg-stone-900 border border-stone-800 rounded-2xl p-5 mb-6">
        <label className="block text-xs uppercase tracking-widest text-stone-400 mb-2">
          Step 1 · Your table
        </label>
        <select
          value={tableId}
          onChange={(e) => { setTableId(e.target.value); setCart({}); }}
          className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-3 text-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
        >
          <option value="">— Select your table —</option>
          {tables.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
        {checkingSession && (
          <div className="text-xs text-stone-400 mt-2">Checking your table…</div>
        )}
        {sessionInfo && !sessionInfo.has_open_session && (
          <div className="mt-3 text-sm bg-amber-900/30 border border-amber-700/50 text-amber-100 rounded-lg p-3">
            <strong>Your table doesn't have an open tab yet.</strong> Please flag down a server to start a tab,
            then come back to this page.
          </div>
        )}
        {sessionInfo && sessionInfo.has_open_session && (
          <div className="mt-3 text-sm text-emerald-300">
            ✓ Your tab is open on <strong>{sessionInfo.table_label}</strong>. Add items below.
          </div>
        )}
      </section>

      {sessionInfo?.has_open_session && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Menu */}
          <section className="lg:col-span-2 space-y-8">
            <div className="text-xs uppercase tracking-widest text-stone-400 mb-2">
              Step 2 · Pick your items
            </div>
            {menu.map((cat) => (
              <div key={cat.id}>
                <h2 className="font-serif text-xl text-amber-400 mb-3">{cat.name}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {cat.items.map((it) => {
                    const img = flavorImg(it.name);
                    return (
                      <button
                        key={it.id}
                        onClick={() => addToCart(it)}
                        className="text-left bg-stone-900 border border-stone-800 hover:border-amber-500/60 rounded-xl p-4 transition-colors group flex gap-3 items-start"
                      >
                        {/* Flavor image thumbnail */}
                        {img ? (
                          <img
                            src={img}
                            alt={it.name}
                            loading="lazy"
                            className="shrink-0 w-14 h-14 rounded-xl object-cover"
                            style={{ border: '1px solid rgba(201,162,39,0.25)' }}
                          />
                        ) : (
                          <div className="shrink-0 w-14 h-14 rounded-xl flex items-center justify-center text-2xl"
                            style={{ background: 'rgba(201,162,39,0.08)', border: '1px solid rgba(201,162,39,0.2)' }}>
                            💨
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-serif text-base text-stone-100 group-hover:text-amber-400 transition-colors leading-snug">
                              {it.name}
                            </div>
                            <div className="text-amber-400 font-semibold whitespace-nowrap shrink-0">
                              {money(it.price_cents)}
                            </div>
                          </div>
                          {it.description && (
                            <div className="text-xs text-stone-400 mt-1 line-clamp-2">{it.description}</div>
                          )}
                          <div className="text-xs text-stone-500 group-hover:text-amber-400 mt-2 transition-colors">+ Add to order</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>

          {/* Cart */}
          <aside className="lg:sticky lg:top-24 self-start">
            <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-800">
                <div className="text-xs uppercase tracking-widest text-stone-400">Step 3 · Review</div>
                <div className="font-serif text-xl text-amber-400">Your order</div>
              </div>
              {cartLines.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-stone-400">
                  Your cart is empty.<br />Tap an item on the left to add it.
                </div>
              ) : (
                <ul className="divide-y divide-stone-800">
                  {cartLines.map(({ item, qty }) => (
                    <li key={item.id} className="px-5 py-3 flex items-center gap-3">
                      <div className="flex-1">
                        <div className="text-sm text-stone-100">{item.name}</div>
                        <div className="text-xs text-stone-400">{money(item.price_cents)} ea</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => decrement(item.id)}
                          className="w-7 h-7 rounded-full bg-stone-800 hover:bg-stone-700 text-sm"
                          aria-label="Decrease quantity"
                        >−</button>
                        <span className="w-6 text-center text-sm">{qty}</span>
                        <button
                          onClick={() => addToCart(item)}
                          className="w-7 h-7 rounded-full bg-stone-800 hover:bg-stone-700 text-sm"
                          aria-label="Increase quantity"
                        >+</button>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="text-xs text-stone-500 hover:text-red-300"
                        aria-label="Remove item"
                      >×</button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="px-5 py-4 border-t border-stone-800 space-y-4">
                <div className="flex justify-between text-sm">
                  <span className="text-stone-400">Subtotal</span>
                  <span>{money(subtotal)}</span>
                </div>
                <div className="text-xs text-stone-500">Tax and any extras are added on your final bill.</div>

                {/* ── Identity panel ── */}
                <div>
                  <div className="text-xs text-stone-400 uppercase tracking-widest mb-2">Earn loyalty points?</div>
                  {/* Mode tabs */}
                  <div className="flex rounded-lg overflow-hidden border border-stone-700 mb-3">
                    {[
                      { key: 'guest',    label: 'Skip' },
                      { key: 'signin',   label: 'Sign In' },
                      { key: 'register', label: 'New? Join' },
                    ].map(({ key, label }) => (
                      <button
                        key={key}
                        onClick={() => setIdentityMode(key)}
                        className={`flex-1 py-1.5 text-xs font-semibold transition-colors ${
                          identityMode === key
                            ? 'bg-amber-500 text-stone-900'
                            : 'bg-stone-950 text-stone-400 hover:text-stone-200'
                        }`}
                      >{label}</button>
                    ))}
                  </div>

                  {identityMode === 'guest' && (
                    <p className="text-xs text-stone-500">Ordering as guest — no points earned.</p>
                  )}

                  {identityMode === 'signin' && (
                    <div className="space-y-2">
                      <input
                        type="tel" placeholder="Phone number"
                        value={signinPhone} onChange={(e) => setSigninPhone(e.target.value)}
                        className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <input
                        type="password" placeholder="PIN" maxLength={8}
                        value={signinPin} onChange={(e) => setSigninPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  )}

                  {identityMode === 'register' && (
                    <div className="space-y-2">
                      <input
                        type="text" placeholder="Your name" maxLength={100}
                        value={regName} onChange={(e) => setRegName(e.target.value)}
                        className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <input
                        type="tel" placeholder="Phone number"
                        value={regPhone} onChange={(e) => setRegPhone(e.target.value)}
                        className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <input
                        type="password" placeholder="Create a PIN (4–8 digits)" maxLength={8}
                        value={regPin} onChange={(e) => setRegPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <input
                        type="email" placeholder="Email (optional)"
                        value={regEmail} onChange={(e) => setRegEmail(e.target.value)}
                        className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <p className="text-xs text-stone-500">Remember your phone + PIN to sign in next time.</p>
                    </div>
                  )}
                </div>

                <button
                  onClick={submit}
                  disabled={submitting || cartLines.length === 0}
                  className="w-full py-3 rounded-full bg-amber-500 text-stone-900 font-semibold hover:bg-amber-400 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Sending…' : `Place order · ${money(subtotal)}`}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

// Customer loyalty portal — sign up / sign in / dashboard / redeem.

import { useState, useEffect, useCallback } from 'react';
import { useCustomerAuth, customerApi } from '../../context/CustomerAuthContext.jsx';
import HookahIcon from '../../components/HookahIcon.jsx';

// ── Shared UI helpers ─────────────────────────────────────────────────────────
const inp = 'w-full bg-stone-800 border border-stone-700 rounded-lg px-3 py-2.5 text-sm text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-500';
const btn = 'w-full py-2.5 rounded-lg font-semibold text-sm transition-colors';
const btnAmber = `${btn} bg-amber-500 hover:bg-amber-400 text-stone-900`;
const btnGhost = `${btn} bg-stone-700 hover:bg-stone-600 text-stone-100`;

function Label({ children }) {
  return <label className="block text-xs uppercase tracking-widest text-stone-400 mb-1">{children}</label>;
}

function StarRating({ value, onChange }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={`text-2xl transition-colors ${n <= value ? 'text-amber-400' : 'text-stone-600 hover:text-amber-300'}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

// ── Sign-up form ──────────────────────────────────────────────────────────────
function SignupForm({ onSwitch }) {
  const { signup } = useCustomerAuth();
  const [f, setF]   = useState({ name: '', phone: '', pin: '', email: '' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!/^\d{4,8}$/.test(f.pin)) { setErr('PIN must be 4–8 digits.'); return; }
    setLoading(true);
    try {
      await signup(f.name.trim(), f.phone.trim(), f.pin, f.email.trim() || null);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="text-xl font-semibold text-amber-400">Create account</h2>
      <div>
        <Label>Full name</Label>
        <input required value={f.name} onChange={set('name')} placeholder="Your name" className={inp} />
      </div>
      <div>
        <Label>Phone number</Label>
        <input required value={f.phone} onChange={set('phone')} placeholder="e.g. 6135550123" className={inp} />
      </div>
      <div>
        <Label>Email (optional)</Label>
        <input type="email" value={f.email} onChange={set('email')} placeholder="you@email.com" className={inp} />
      </div>
      <div>
        <Label>PIN (4–8 digits)</Label>
        <input required type="password" inputMode="numeric" value={f.pin} onChange={set('pin')} placeholder="••••" className={inp} maxLength={8} />
        <p className="text-xs text-stone-500 mt-1">This PIN will be used to sign in to your loyalty account.</p>
      </div>
      {err && <p className="text-red-400 text-sm">{err}</p>}
      <button type="submit" disabled={loading} className={btnAmber}>
        {loading ? 'Creating…' : 'Create account'}
      </button>
      <button type="button" onClick={onSwitch} className={btnGhost}>Already have an account? Sign in</button>
    </form>
  );
}

// ── Sign-in form ──────────────────────────────────────────────────────────────
function LoginForm({ onSwitch }) {
  const { login } = useCustomerAuth();
  const [f, setF]   = useState({ phone: '', pin: '' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      await login(f.phone.trim(), f.pin);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="text-xl font-semibold text-amber-400">Sign in</h2>
      <div>
        <Label>Phone number</Label>
        <input required value={f.phone} onChange={set('phone')} placeholder="e.g. 6135550123" className={inp} />
      </div>
      <div>
        <Label>PIN</Label>
        <input required type="password" inputMode="numeric" value={f.pin} onChange={set('pin')} placeholder="••••" className={inp} maxLength={8} />
      </div>
      {err && <p className="text-red-400 text-sm">{err}</p>}
      <button type="submit" disabled={loading} className={btnAmber}>
        {loading ? 'Signing in…' : 'Sign in'}
      </button>
      <button type="button" onClick={onSwitch} className={btnGhost}>New here? Create account</button>
    </form>
  );
}

// ── Feedback form ─────────────────────────────────────────────────────────────
function FeedbackForm({ onClose }) {
  const [f, setF] = useState({ type: 'praise', rating: 5, comment: '' });
  const [done, setDone] = useState(false);
  const [err, setErr]   = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (f.comment.trim().length < 3) { setErr('Comment must be at least 3 characters.'); return; }
    setLoading(true);
    try {
      await customerApi.post('/api/customer/feedback', {
        type:    f.type,
        rating:  f.rating,
        comment: f.comment.trim(),
      });
      setDone(true);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="text-center py-4 space-y-3">
        <div className="text-4xl">🙏</div>
        <p className="text-stone-200 font-medium">Thank you for your feedback!</p>
        <button onClick={onClose} className={btnAmber}>Done</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h3 className="text-lg font-semibold text-amber-400">Leave feedback</h3>
      <div>
        <Label>Type</Label>
        <select value={f.type} onChange={(e) => setF((p) => ({ ...p, type: e.target.value }))} className={inp}>
          <option value="praise">Praise</option>
          <option value="suggestion">Suggestion</option>
          <option value="complaint">Complaint</option>
        </select>
      </div>
      <div>
        <Label>Rating</Label>
        <StarRating value={f.rating} onChange={(r) => setF((p) => ({ ...p, rating: r }))} />
      </div>
      <div>
        <Label>Comment</Label>
        <textarea
          required
          rows={3}
          value={f.comment}
          onChange={(e) => setF((p) => ({ ...p, comment: e.target.value }))}
          placeholder="Tell us about your experience…"
          className={inp}
        />
      </div>
      {err && <p className="text-red-400 text-sm">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className={`${btn} bg-stone-700 hover:bg-stone-600 text-stone-100`}>Cancel</button>
        <button type="submit" disabled={loading} className={btnAmber}>{loading ? 'Sending…' : 'Send feedback'}</button>
      </div>
    </form>
  );
}

// ── Customer dashboard ────────────────────────────────────────────────────────
function Dashboard() {
  const { customer, logout } = useCustomerAuth();
  const [me, setMe]             = useState(null);
  const [history, setHistory]   = useState([]);
  const [visits, setVisits]     = useState([]);
  const [tab, setTab]           = useState('overview'); // 'overview' | 'history' | 'visits' | 'feedback'
  const [redemption, setRedemption] = useState(null);
  const [redeemErr, setRedeemErr]   = useState('');
  const [redeeming, setRedeeming]   = useState(false);
  const [loyaltyInfo, setLoyaltyInfo] = useState(null);
  const [showFeedback, setShowFeedback] = useState(false);

  const load = useCallback(async () => {
    try {
      const [meData, infoData] = await Promise.all([
        customerApi.get('/api/customer/me'),
        fetch('/api/public/loyalty-info').then((r) => r.json()),
      ]);
      setMe(meData);
      setLoyaltyInfo(infoData);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { load(); }, [load]);

  const loadHistory = useCallback(async () => {
    try {
      const data = await customerApi.get('/api/customer/points-history');
      setHistory(data);
    } catch { /* ignore */ }
  }, []);

  const loadVisits = useCallback(async () => {
    try {
      const data = await customerApi.get('/api/customer/visits');
      setVisits(data);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (tab === 'history') loadHistory();
    if (tab === 'visits')  loadVisits();
  }, [tab, loadHistory, loadVisits]);

  const handleRedeem = async () => {
    setRedeemErr('');
    setRedeeming(true);
    try {
      const data = await customerApi.post('/api/customer/redeem', {});
      setRedemption(data);
      await load();
    } catch (ex) {
      setRedeemErr(ex.message);
    } finally {
      setRedeeming(false);
    }
  };

  const pts = me?.loyalty_points ?? customer?.loyalty_points ?? 0;
  const required = loyaltyInfo
    ? (loyaltyInfo.points_for_free_hookah ?? parseInt(loyaltyInfo.points_required_free_hookah, 10) ?? 20)
    : 20;
  const progress = Math.min(100, (pts / required) * 100);

  const TabBtn = ({ id, label }) => (
    <button
      onClick={() => setTab(id)}
      className={`px-4 py-2 text-sm rounded-lg font-medium transition-colors ${tab === id ? 'bg-amber-500 text-stone-900' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xl font-semibold">{me?.name ?? customer?.name}</div>
          <div className="text-sm text-stone-400">{me?.phone ?? customer?.phone}</div>
        </div>
        <button onClick={logout} className="text-xs px-3 py-1.5 rounded-lg bg-stone-700 hover:bg-stone-600 text-stone-300">
          Sign out
        </button>
      </div>

      {/* Points card */}
      <div className="bg-gradient-to-br from-amber-900/40 to-stone-800 border border-amber-700/30 rounded-xl p-5 space-y-3">
        <div className="flex items-end gap-2">
          <span className="text-4xl font-bold text-amber-400">{pts}</span>
          <span className="text-stone-400 pb-1">points</span>
        </div>
        <div>
          <div className="flex justify-between text-xs text-stone-400 mb-1">
            <span>Progress to free hookah</span>
            <span>{pts}/{required}</span>
          </div>
          <div className="h-2 bg-stone-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
        {pts >= required ? (
          redemption ? (
            <div className="bg-stone-900 border border-amber-500 rounded-lg p-4 text-center space-y-2">
              <div className="text-xs text-stone-400 uppercase tracking-widest">Your code</div>
              <div className="text-3xl font-mono font-bold text-amber-400 tracking-widest">{redemption.code}</div>
              <div className="text-sm text-stone-300">{redemption.message}</div>
              <button onClick={() => setRedemption(null)} className="text-xs text-stone-500 underline">Dismiss</button>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                onClick={handleRedeem}
                disabled={redeeming}
                className={btnAmber}
              >
                {redeeming ? 'Generating code…' : 'Redeem for free hookah'}
              </button>
              {redeemErr && <p className="text-red-400 text-xs">{redeemErr}</p>}
            </div>
          )
        ) : (
          <p className="text-xs text-stone-500">
            Earn {required - pts} more point{required - pts !== 1 ? 's' : ''} to unlock a free hookah.
          </p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        <TabBtn id="overview" label="Overview" />
        <TabBtn id="history"  label="Points history" />
        <TabBtn id="visits"   label="My visits" />
      </div>

      {/* Tab panels */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-stone-800 border border-stone-700 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-amber-400">{pts}</div>
              <div className="text-xs text-stone-400 mt-1">Loyalty points</div>
            </div>
            <div className="bg-stone-800 border border-stone-700 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-stone-100">
                ${((me?.total_spent_cents ?? 0) / 100).toFixed(0)}
              </div>
              <div className="text-xs text-stone-400 mt-1">Total spent</div>
            </div>
          </div>

          <div className="bg-stone-800 border border-stone-700 rounded-xl p-4 text-sm space-y-3">
            <div className="font-medium text-stone-200">How points work</div>
            {loyaltyInfo?.points_brackets ? (
              <div className="space-y-1">
                {loyaltyInfo.points_brackets.filter((b) => b.points > 0 || b.overflow_per_20).map((b, i) => (
                  <div key={i} className="flex justify-between text-xs">
                    <span className="text-stone-400">
                      ${b.min}{b.max ? `–$${b.max}` : '+'}
                      {b.overflow_per_20 ? ` (then +1 per extra $20)` : ''}
                    </span>
                    <span className="text-amber-400 font-semibold">{b.points} pt{b.points !== 1 ? 's' : ''}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-stone-400 text-xs">Points are awarded based on your bill total.</p>
            )}
            <p className="text-stone-500 text-xs border-t border-stone-700 pt-2">
              Collect <span className="text-amber-400 font-semibold">{required}</span> points → free hookah 🎁
            </p>
          </div>

          <button
            onClick={() => setShowFeedback(true)}
            className="w-full py-2.5 rounded-lg font-medium text-sm bg-stone-800 border border-stone-700 hover:bg-stone-700 text-stone-200 transition-colors"
          >
            Leave feedback
          </button>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2">
          {history.length === 0 && (
            <p className="text-stone-400 text-sm text-center py-4">No points activity yet.</p>
          )}
          {history.map((tx) => (
            <div key={tx.id} className="bg-stone-800 border border-stone-700 rounded-xl px-4 py-3 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-base font-bold ${tx.points_change > 0 ? 'text-amber-400' : 'text-red-400'}`}>
                      {tx.points_change > 0 ? '+' : ''}{tx.points_change} pt{Math.abs(tx.points_change) !== 1 ? 's' : ''}
                    </span>
                    {tx.amount_spent_cents > 0 && (
                      <span className="text-xs text-stone-400">
                        on ${(tx.amount_spent_cents / 100).toFixed(2)} bill
                      </span>
                    )}
                  </div>
                  {tx.table_label && (
                    <div className="text-xs text-stone-500">Table {tx.table_label}</div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-stone-400">
                    {tx.paid_at
                      ? new Date(tx.paid_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                      : new Date(tx.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </div>
                  <div className="text-xs text-stone-600">
                    {(tx.paid_at ? new Date(tx.paid_at) : new Date(tx.created_at))
                      .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
              {tx.payment_method && (
                <div className="text-xs text-stone-600 capitalize">
                  {tx.payment_method === 'card' ? '💳 Card' : tx.payment_method === 'cash' ? '💵 Cash' : tx.payment_method}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'visits' && (
        <div className="space-y-2">
          {visits.length === 0 && (
            <p className="text-stone-400 text-sm text-center py-4">No visits recorded yet.</p>
          )}
          {visits.map((v) => (
            <div key={v.id} className="bg-stone-800 border border-stone-700 rounded-lg px-4 py-3 space-y-1">
              <div className="flex justify-between">
                <span className="text-sm font-medium text-stone-200">{v.table_label}</span>
                <span className="text-sm text-stone-300">${(v.total_cents / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs text-stone-500">
                <span>{v.payment_method || 'cash'}</span>
                <span>{v.points_earned > 0 ? `+${v.points_earned} pts` : ''}</span>
              </div>
              <div className="text-xs text-stone-600">{new Date(v.closed_at).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}

      {/* Feedback modal */}
      {showFeedback && (
        <div
          className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-4"
          onClick={() => setShowFeedback(false)}
        >
          <div
            className="bg-stone-900 border border-stone-700 rounded-2xl w-full max-w-md p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <FeedbackForm onClose={() => setShowFeedback(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

// ── Page root ─────────────────────────────────────────────────────────────────
export default function LoyaltyPortal() {
  const { customer } = useCustomerAuth();
  const [view, setView] = useState('login'); // 'login' | 'signup'

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex items-start justify-center p-4 pt-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="flex justify-center mb-2"><HookahIcon size={48} /></div>
          <h1 className="text-2xl font-serif text-amber-400">Loyalty Club</h1>
          <p className="text-stone-400 text-sm mt-1">Earn points on every visit</p>
        </div>

        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6">
          {customer ? (
            <Dashboard />
          ) : view === 'login' ? (
            <LoginForm onSwitch={() => setView('signup')} />
          ) : (
            <SignupForm onSwitch={() => setView('login')} />
          )}
        </div>
      </div>
    </div>
  );
}

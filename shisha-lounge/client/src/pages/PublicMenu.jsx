// Customer-facing digital menu — mobile-first, no auth required.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const API = '';  // same origin

export default function PublicMenu() {
  const [searchParams] = useSearchParams();
  const [wifi, setWifi] = useState(null);
  const [menu, setMenu] = useState([]);
  const [activeTab, setActiveTab] = useState(0);
  const [showCall, setShowCall] = useState(false);
  const [tableNo, setTableNo] = useState(searchParams.get('table') || '');
  const [callMsg, setCallMsg] = useState('');
  const [callSent, setCallSent] = useState(false);
  const [callBusy, setCallBusy] = useState(false);
  const [copied,        setCopied]        = useState(false);
  const [cleanZones,    setCleanZones]    = useState([]);
  const [showCleaning,  setShowCleaning]  = useState(false);
  const [cleanSelected, setCleanSelected] = useState('');
  const [cleanMsg,      setCleanMsg]      = useState('');
  const [cleanSent,     setCleanSent]     = useState(false);
  const [cleanBusy,     setCleanBusy]     = useState(false);

  useEffect(() => {
    fetch(`${API}/api/public/wifi`).then(r => r.json()).then(setWifi).catch(() => {});
    fetch(`${API}/api/public/menu`).then(r => r.json()).then(data => {
      setMenu(Array.isArray(data) ? data : []);
    }).catch(() => {});
    fetch(`${API}/api/public/cleaning-zones`).then(r => r.json()).then(data => {
      setCleanZones(Array.isArray(data) ? data : []);
    }).catch(() => {});
  }, []);

  const copyPassword = () => {
    if (!wifi?.wifi_password) return;
    navigator.clipboard.writeText(wifi.wifi_password).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const callWaiter = async () => {
    if (!tableNo.trim()) return alert('Please enter your table number');
    setCallBusy(true);
    try {
      await fetch(`${API}/api/call-waiter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table_number: tableNo, message: callMsg || undefined }),
      });
      setCallSent(true);
    } catch { alert('Failed to send. Please try again.'); }
    finally { setCallBusy(false); }
  };

  const loungeName = wifi?.lounge_name || 'Cloud 9 Hookah Lounge';

  return (
    <div style={{ backgroundColor: '#0d0d0d', minHeight: '100vh', color: '#f0f0f0', fontFamily: 'Inter, sans-serif', paddingBottom: 80 }}>
      {/* Header */}
      <div style={{ padding: '24px 20px 16px', textAlign: 'center', borderBottom: '1px solid #222' }}>
        <div style={{ fontSize: 28, fontWeight: 800, color: '#c9a227', letterSpacing: 1 }}>{loungeName}</div>
        <div style={{ fontSize: 12, color: '#888', marginTop: 4, letterSpacing: 2, textTransform: 'uppercase' }}>Digital Menu</div>
      </div>

      {/* WiFi Card */}
      {wifi && (
        <div style={{ margin: '16px', background: '#1a1a1a', borderRadius: 16, padding: '16px', border: '1px solid #2a2a2a' }}>
          <div style={{ fontSize: 12, color: '#c9a227', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 10 }}>📶 Free WiFi</div>
          <div style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 11, color: '#888' }}>Network: </span>
            <span style={{ fontWeight: 600 }}>{wifi.wifi_ssid || '—'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <div>
              <span style={{ fontSize: 11, color: '#888' }}>Password: </span>
              <span style={{ fontWeight: 600, fontFamily: 'monospace' }}>{wifi.wifi_password || '—'}</span>
            </div>
            <button onClick={copyPassword} style={{ marginLeft: 'auto', padding: '6px 14px', borderRadius: 8, background: copied ? '#2d5a27' : '#c9a227', color: copied ? '#7fff7f' : '#0d0d0d', fontWeight: 700, fontSize: 12, border: 'none', cursor: 'pointer' }}>
              {copied ? '✓ Copied!' : 'Copy'}
            </button>
          </div>
          {wifi.wifi_ssid && wifi.wifi_password && (
            <div style={{ textAlign: 'center', marginTop: 8 }}>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=WIFI:S:${encodeURIComponent(wifi.wifi_ssid)};T:WPA;P:${encodeURIComponent(wifi.wifi_password)};;`}
                alt="WiFi QR"
                style={{ borderRadius: 8, border: '3px solid #c9a227' }}
              />
              <div style={{ fontSize: 10, color: '#666', marginTop: 4 }}>Scan to connect</div>
            </div>
          )}
        </div>
      )}

      {/* Menu tabs */}
      {menu.length > 0 && (
        <div style={{ margin: '0 16px' }}>
          <div style={{ display: 'flex', overflowX: 'auto', gap: 8, paddingBottom: 8, marginBottom: 12 }}>
            {menu.map((cat, i) => (
              <button key={cat.id} onClick={() => setActiveTab(i)} style={{ flexShrink: 0, padding: '8px 18px', borderRadius: 20, border: `1px solid ${i === activeTab ? '#c9a227' : '#333'}`, background: i === activeTab ? '#c9a22720' : 'transparent', color: i === activeTab ? '#c9a227' : '#aaa', fontWeight: 600, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                {cat.name}
              </button>
            ))}
          </div>

          <div>
            {(menu[activeTab]?.items || []).map((item) => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', background: '#1a1a1a', borderRadius: 12, marginBottom: 8, border: '1px solid #222' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{item.name}</div>
                  {item.description && <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{item.description}</div>}
                </div>
                <div style={{ color: '#c9a227', fontWeight: 700, fontSize: 16, marginLeft: 16, flexShrink: 0 }}>
                  ${((item.price_cents || 0) / 100).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fixed bottom bar */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, padding: '10px 16px 14px', background: 'linear-gradient(to top, #0d0d0d ee, transparent)', backdropFilter: 'blur(4px)', display: 'flex', gap: 10 }}>
        <button onClick={() => { setShowCall(true); setCallSent(false); }} style={{ flex: 2, padding: '14px', borderRadius: 14, background: '#c9a227', color: '#0d0d0d', fontWeight: 800, fontSize: 15, border: 'none', cursor: 'pointer' }}>
          🔔 Call Waiter
        </button>
        {cleanZones.length > 0 && (
          <button onClick={() => { setShowCleaning(true); setCleanSent(false); setCleanSelected(''); setCleanMsg(''); }} style={{ flex: 1, padding: '14px', borderRadius: 14, background: '#1a1a1a', color: '#aaa', fontWeight: 700, fontSize: 13, border: '1px solid #333', cursor: 'pointer' }}>
            🧹 Report Issue
          </button>
        )}
      </div>

      {/* Cleaning Issue Report Modal */}
      {showCleaning && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'flex-end', zIndex: 100 }} onClick={() => setShowCleaning(false)}>
          <div style={{ width: '100%', background: '#1a1a1a', borderRadius: '20px 20px 0 0', padding: '24px 20px 36px', border: '1px solid #2a2a2a' }} onClick={e => e.stopPropagation()}>
            <div style={{ width: 40, height: 4, background: '#444', borderRadius: 2, margin: '0 auto 20px' }} />
            {cleanSent ? (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ fontSize: 40 }}>🧹✓</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#c9a227', marginTop: 8 }}>Staff notified!</div>
                <div style={{ color: '#888', marginTop: 6, fontSize: 14 }}>We'll send someone to attend shortly.</div>
                <button onClick={() => setShowCleaning(false)} style={{ marginTop: 20, padding: '12px 32px', background: '#c9a227', color: '#0d0d0d', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}>Close</button>
              </div>
            ) : (
              <>
                <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Report Cleaning Issue</div>
                <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>Which area?</label>
                <select value={cleanSelected} onChange={e => setCleanSelected(e.target.value)} style={{ width: '100%', padding: 12, background: '#0d0d0d', border: '1px solid #333', borderRadius: 10, color: '#fff', fontSize: 15, marginBottom: 14, boxSizing: 'border-box' }}>
                  <option value="">Select area…</option>
                  {cleanZones.map(z => <option key={z.id} value={z.id}>{z.icon} {z.name}{z.location ? ` — ${z.location}` : ''}</option>)}
                </select>
                <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>Message (optional)</label>
                <input value={cleanMsg} onChange={e => setCleanMsg(e.target.value)} placeholder="e.g. No soap, floor is wet…" style={{ width: '100%', padding: '12px', background: '#0d0d0d', border: '1px solid #333', borderRadius: 10, color: '#fff', fontSize: 15, marginBottom: 20, boxSizing: 'border-box' }} />
                <button
                  onClick={async () => {
                    if (!cleanSelected) return;
                    setCleanBusy(true);
                    try {
                      await fetch(`${API}/api/public/cleaning-request`, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ zone_id: Number(cleanSelected), table_number: tableNo || undefined, message: cleanMsg || undefined }),
                      });
                      setCleanSent(true);
                    } catch { alert('Failed to send. Please try again.'); }
                    finally { setCleanBusy(false); }
                  }}
                  disabled={!cleanSelected || cleanBusy}
                  style={{ width: '100%', padding: 15, background: cleanSelected ? '#c9a227' : '#333', color: cleanSelected ? '#0d0d0d' : '#666', border: 'none', borderRadius: 12, fontWeight: 800, fontSize: 15, cursor: cleanSelected ? 'pointer' : 'default' }}>
                  {cleanBusy ? 'Sending…' : 'Notify Staff'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Call Waiter Modal */}
      {showCall && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'flex-end', zIndex: 100 }} onClick={() => setShowCall(false)}>
          <div style={{ width: '100%', background: '#1a1a1a', borderRadius: '20px 20px 0 0', padding: '24px 20px 36px', border: '1px solid #2a2a2a' }} onClick={e => e.stopPropagation()}>
            <div style={{ width: 40, height: 4, background: '#444', borderRadius: 2, margin: '0 auto 20px' }} />
            {callSent ? (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ fontSize: 48 }}>✓</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#c9a227', marginTop: 8 }}>Waiter notified!</div>
                <div style={{ color: '#888', marginTop: 8 }}>Someone will be with you shortly.</div>
                <button onClick={() => setShowCall(false)} style={{ marginTop: 20, padding: '12px 32px', background: '#c9a227', color: '#0d0d0d', border: 'none', borderRadius: 12, fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>Close</button>
              </div>
            ) : (
              <>
                <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Call Waiter</div>
                <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>Table Number *</label>
                <input value={tableNo} onChange={e => setTableNo(e.target.value)} placeholder="e.g. A3" style={{ width: '100%', padding: '12px', background: '#0d0d0d', border: '1px solid #333', borderRadius: 10, color: '#fff', fontSize: 15, marginBottom: 14, boxSizing: 'border-box' }} />
                <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>Message (optional)</label>
                <input value={callMsg} onChange={e => setCallMsg(e.target.value)} placeholder="e.g. Need more water" style={{ width: '100%', padding: '12px', background: '#0d0d0d', border: '1px solid #333', borderRadius: 10, color: '#fff', fontSize: 15, marginBottom: 20, boxSizing: 'border-box' }} />
                <button onClick={callWaiter} disabled={callBusy} style={{ width: '100%', padding: '15px', background: callBusy ? '#666' : '#c9a227', color: '#0d0d0d', border: 'none', borderRadius: 12, fontWeight: 800, fontSize: 16, cursor: callBusy ? 'default' : 'pointer' }}>
                  {callBusy ? 'Sending…' : 'Notify Waiter'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Customer portal authentication context.
// Stores the customer JWT in localStorage (30-day token, so it should persist
// across browser sessions unlike the staff sessionStorage token).

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';

const CustomerAuthContext = createContext(null);

const TOKEN_KEY    = 'shisha.customer.token';
const CUSTOMER_KEY = 'shisha.customer.data';

function readStored() {
  try {
    const t = localStorage.getItem(TOKEN_KEY);
    const c = localStorage.getItem(CUSTOMER_KEY);
    if (t && c) return { token: t, customer: JSON.parse(c) };
  } catch { /* ignore */ }
  return { token: null, customer: null };
}

export function CustomerAuthProvider({ children }) {
  const [{ token, customer }, setAuth] = useState(readStored);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(CUSTOMER_KEY);
    } catch { /* ignore */ }
    setAuth({ token: null, customer: null });
  }, []);

  // Supply the token to api calls made inside customer pages.
  // We override the token getter only when a customer token is present
  // and there's no staff token active (staff auth wins).
  useEffect(() => {
    // Nothing to do — customer pages call api directly with the stored token
    // passed as a header via a separate helper below.
  }, [token]);

  const login = useCallback(async (phone, pin) => {
    const data = await api.post('/api/customer/login', { phone, pin });
    try {
      localStorage.setItem(TOKEN_KEY,    data.token);
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify(data.customer));
    } catch { /* ignore */ }
    setAuth({ token: data.token, customer: data.customer });
    return data.customer;
  }, []);

  const signup = useCallback(async (name, phone, pin, email) => {
    const data = await api.post('/api/customer/signup', { name, phone, pin, email: email || null });
    try {
      localStorage.setItem(TOKEN_KEY,    data.token);
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify(data.customer));
    } catch { /* ignore */ }
    setAuth({ token: data.token, customer: data.customer });
    return data.customer;
  }, []);

  const value = useMemo(
    () => ({ token, customer, login, signup, logout }),
    [token, customer, login, signup, logout],
  );

  return (
    <CustomerAuthContext.Provider value={value}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error('useCustomerAuth must be used inside <CustomerAuthProvider>');
  return ctx;
}

// Helper: fetch wrapper that injects the customer token.
// Use this inside customer-portal pages instead of `api.*` directly.
export async function customerFetch(method, path, body) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let data = {};
    try { data = await res.json(); } catch { /* ignore */ }
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const customerApi = {
  get:  (p)       => customerFetch('GET',  p),
  post: (p, body) => customerFetch('POST', p, body),
  put:  (p, body) => customerFetch('PUT',  p, body),
};

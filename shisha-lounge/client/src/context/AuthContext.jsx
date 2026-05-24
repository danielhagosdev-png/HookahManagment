// Authentication state for the whole app.
//
// We deliberately store the JWT only in sessionStorage (cleared when the
// browser tab is closed) — fine for a single-shift staff terminal, and
// less risky than localStorage. The token is also held in React state
// so re-renders flow naturally.

import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { api, configureApi } from '../api/client';
import { connectSocket, disconnectSocket } from '../api/socket';

const AuthContext = createContext(null);

const TOKEN_KEY = 'shisha.token';
const USER_KEY  = 'shisha.user';

function readStored() {
  try {
    const t = sessionStorage.getItem(TOKEN_KEY);
    const u = sessionStorage.getItem(USER_KEY);
    if (t && u) return { token: t, user: JSON.parse(u) };
  } catch { /* sessionStorage blocked */ }
  return { token: null, user: null };
}

export function AuthProvider({ children }) {
  const [{ token, user }, setAuth] = useState(readStored);

  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    } catch { /* ignore */ }
    disconnectSocket();
    setAuth({ token: null, user: null });
  }, []);

  // Wire the fetch wrapper to our token + auth-failure handler.
  useEffect(() => {
    configureApi({
      getToken: () => sessionStorage.getItem(TOKEN_KEY),
      onUnauthorized: () => logout(),
    });
  }, [logout]);

  // Maintain a single socket connection while logged in.
  useEffect(() => {
    if (token) {
      connectSocket(token);
    } else {
      disconnectSocket();
    }
    return () => { /* connection persists across renders */ };
  }, [token]);

  const login = useCallback(async (staffId, pin) => {
    const data = await api.post('/api/auth/login', { staffId, pin });
    try {
      sessionStorage.setItem(TOKEN_KEY, data.token);
      sessionStorage.setItem(USER_KEY,  JSON.stringify(data.user));
    } catch { /* ignore */ }
    setAuth({ token: data.token, user: data.user });
    return data.user;
  }, []);

  const value = useMemo(() => ({ token, user, login, logout }), [token, user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';

const AuthContext = createContext(null);

const TOKEN_KEY = 'waiter_token';

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [token,   setToken]   = useState(null);
  const [loading, setLoading] = useState(true);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    restoreSession();
    return () => { mounted.current = false; };
  }, []);

  function restoreSession() {
    AsyncStorage.getItem(TOKEN_KEY)
      .then((stored) => {
        if (!stored) return null;
        return api.get('/api/auth/me').then((me) => {
          if (!mounted.current) return;
          setUser(me.user ?? me);
          setToken(stored);
        });
      })
      .catch(() => {
        AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
      })
      .finally(() => {
        if (mounted.current) setLoading(false);
      });
  }

  const login = useCallback((staffId, pin) => {
    return api.post('/api/auth/login', { staffId, pin })
      .then((res) => {
        return AsyncStorage.setItem(TOKEN_KEY, res.token).then(() => {
          setToken(res.token);
          setUser(res.user);
          return res.user;
        });
      });
  }, []);

  const logout = useCallback(() => {
    return AsyncStorage.removeItem(TOKEN_KEY).then(() => {
      setToken(null);
      setUser(null);
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

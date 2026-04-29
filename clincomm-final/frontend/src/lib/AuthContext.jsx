// ─────────────────────────────────────────────────────────────
// AuthContext — provides { user, loading, login, logout, refresh } to any component
// ─────────────────────────────────────────────────────────────

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, tokens } from './apiClient.js';
import { UserSchema, LoginResponseSchema } from './schemas.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => tokens.getUser());
  const [loading, setLoading] = useState(true);

  // Re-fetch /me on mount. School-pilot builds keep access tokens in memory,
  // so a page reload may have no JS-readable token even though HttpOnly auth
  // cookies are still valid. If there is no cached identity, show the login
  // screen immediately and let cookie rehydration finish in the background.
  useEffect(() => {
    const hasCachedIdentity = api.hasCachedIdentity();
    if (!hasCachedIdentity) setLoading(false);

    api.get('/api/auth/me', { schema: UserSchema })
      .then((data) => {
        setUser(data);
        tokens.set({ user: data });
      })
      .catch(() => {
        tokens.clear();
        setUser(null);
      })
      .finally(() => {
        if (hasCachedIdentity) setLoading(false);
      });
  }, []);

  // Listen for auto-logout from the api client
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('clincomm:logout', onLogout);
    return () => window.removeEventListener('clincomm:logout', onLogout);
  }, []);

  const login = useCallback(async ({ email, password, institutionShortCode }) => {
    const data = await api.post(
      '/api/auth/login',
      { email, password, institutionShortCode },
      { schema: LoginResponseSchema },
    );
    tokens.set(data);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/api/auth/logout'); } catch {}
    tokens.clear();
    setUser(null);
  }, []);

  // For LTI launch: accept pre-obtained tokens
  const adoptTokens = useCallback(async ({ accessToken, refreshToken }) => {
    tokens.set({ accessToken, refreshToken });
    const me = await api.get('/api/auth/me', { schema: UserSchema });
    tokens.set({ user: me });
    setUser(me);
    return me;
  }, []);

  return (
    <AuthCtx.Provider value={{ user, loading, login, logout, adoptTokens }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

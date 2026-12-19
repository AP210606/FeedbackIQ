import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [aiInfo, setAiInfo] = useState({ provider: 'mock', model: '' });
  const [loading, setLoading] = useState(true);
  const [setupStatus, setSetupStatus] = useState({ setupRequired: false, envConfigured: false });

  const refreshSession = useCallback(async () => {
    try {
      const [meRes, statusRes] = await Promise.allSettled([
        api.get('/auth/me'),
        api.get('/auth/setup-status'),
      ]);

      if (statusRes.status === 'fulfilled' && statusRes.value?.data?.data) {
        setSetupStatus(statusRes.value.data.data);
      }

      if (meRes.status === 'fulfilled' && meRes.value?.data?.data?.user) {
        setUser(meRes.value.data.data.user);
        setAiInfo({
          provider: meRes.value.data.data.aiProvider || 'mock',
          model: meRes.value.data.data.aiModel || '',
        });
      } else {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (credentials) => {
    const res = await api.post('/auth/login', credentials);
    const loggedInUser = res.data?.data?.user || null;
    setUser(loggedInUser);
    try {
      const meRes = await api.get('/auth/me');
      setAiInfo({
        provider: meRes.data?.data?.aiProvider || 'mock',
        model: meRes.data?.data?.aiModel || '',
      });
    } catch {
      // session already set
    }
    return loggedInUser;
  }, []);

  const setupFirstAdmin = useCallback(async (payload) => {
    const res = await api.post('/auth/setup', payload);
    const createdUser = res.data?.data?.user || null;
    setUser(createdUser);
    setSetupStatus((prev) => ({ ...prev, setupRequired: false }));
    try {
      const meRes = await api.get('/auth/me');
      setAiInfo({
        provider: meRes.data?.data?.aiProvider || 'mock',
        model: meRes.data?.data?.aiModel || '',
      });
    } catch {
      // ignore
    }
    return createdUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        aiInfo,
        loading,
        setupStatus,
        isAuthenticated: Boolean(user),
        login,
        setupFirstAdmin,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

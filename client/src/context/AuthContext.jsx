import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(() => localStorage.getItem('smimp-theme') || 'light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');
    localStorage.setItem('smimp-theme', theme);
  }, [theme]);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      authService
        .me()
        .then(({ data }) => setUser(data))
        .catch(() => {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const persistSession = (data) => {
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const login = useCallback(async (email, password) => {
    const { data } = await authService.login({ email, password });
    return persistSession(data);
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await authService.register(payload);
    return persistSession(data);
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    const { data } = await authService.googleLogin(credential);
    return persistSession(data);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    try {
      await authService.logout(refreshToken);
    } catch {}
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
  }, []);

  const updateUser = useCallback((updates) => {
    setUser((prev) => ({ ...prev, ...updates }));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const hasRole = useCallback((...roles) => Boolean(user && roles.includes(user.role)), [user]);

  const canManage = useCallback(() => {
    return hasRole('super_admin', 'org_admin', 'inventory_manager', 'quality_manager', 'warehouse_manager', 'store_keeper', 'material_team', 'dtg_team');
  }, [hasRole]);

  const isAdmin = useCallback(() => hasRole('super_admin', 'org_admin'), [hasRole]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        theme,
        toggleTheme,
        login,
        register,
        loginWithGoogle,
        logout,
        updateUser,
        hasRole,
        canManage,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

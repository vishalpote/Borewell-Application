import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import http, { onUnauthorized } from '../../shared/api/httpClient';
import { loadApiBaseUrl } from '../../shared/api/serverConfig';
import {
  clearStoredToken,
  loadStoredToken,
} from '../../shared/api/tokenStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let active = true;
    const unsubscribe = onUnauthorized(() => {
      setUser(null);
    });

    async function bootstrap() {
      try {
        await loadApiBaseUrl();
        const token = await loadStoredToken();
        if (token) {
          try {
            const { data } = await http.get('/auth/me');
            if (active && data?.user) {
              setUser(data.user);
            }
          } catch (error) {
            // Only clear token on explicit auth failures; preserve session if offline.
            const status = error?.response?.status;
            if (status === 401 || status === 403) {
              await clearStoredToken();
            }
          }
        }
      } finally {
        if (active) setInitializing(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await clearStoredToken();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      initializing,
      setUser,
      signOut,
    }),
    [user, initializing, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}

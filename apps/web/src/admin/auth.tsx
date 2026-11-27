import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ApiError, request } from '../api/client';
import { Loading } from '../components/Status';

interface AdminUser { username: string; role: 'admin' }
interface AuthCtx {
  user: AdminUser | null; ready: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  call: <T>(method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<T>;
}
const Ctx = createContext<AuthCtx | null>(null);

/** Session lives in an httpOnly cookie; the CSRF token is kept in memory only and sent as X-CSRF-Token on writes. */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [csrf, setCsrf] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    request<{ data: { user: AdminUser; csrfToken: string } }>('GET', '/api/auth/me')
      .then((r) => { setUser(r.data.user); setCsrf(r.data.csrfToken); })
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);

  const login = async (username: string, password: string) => {
    const r = await request<{ data: { user: AdminUser; csrfToken: string } }>('POST', '/api/auth/login', { username, password });
    setUser(r.data.user); setCsrf(r.data.csrfToken);
  };
  const call = useCallback(async <T,>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    try {
      return await request<T>(method, path, body, method === 'GET' ? headers : { ...headers, 'X-CSRF-Token': csrf });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setUser(null);
      throw e;
    }
  }, [csrf]);
  const logout = async () => { try { await call('POST', '/api/auth/logout'); } finally { setUser(null); setCsrf(''); } };

  return <Ctx.Provider value={{ user, ready, login, logout, call }}>{children}</Ctx.Provider>;
}

export function useAdmin() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAdmin outside AdminAuthProvider');
  return c;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, ready } = useAdmin();
  const loc = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

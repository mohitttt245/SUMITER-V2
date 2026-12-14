import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { call, clearClient } from './transport.js';
const Auth = createContext(null);
export const useAuth = () => useContext(Auth);
export function AuthProvider({ children, initialInvitation }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [mfa, setMfa] = useState(null);
  const [invitation, setInvitation] = useState(initialInvitation);
  const sequence = useRef(0);
  const clear = useCallback(() => {
    sequence.current++;
    clearClient();
    setUser(null);
    setMfa(null);
    setInvitation('');
    setLoading(false);
  }, []);
  const sync = useCallback(async () => {
    const run = ++sequence.current;
    try {
      const current = await call('/auth/me');
      if (run === sequence.current) setUser(current);
      return current;
    } catch (err) {
      if (run === sequence.current) setUser(null);
      throw err;
    } finally {
      if (run === sequence.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    const expire = () => {
      sequence.current++;
      setUser(null);
      setLoading(false);
    };
    window.addEventListener('sumitr-expired', expire);
    sync().catch(() => {});
    return () => window.removeEventListener('sumitr-expired', expire);
  }, [sync]);
  const can = (p) => !p || !!user?.permissions.includes(p);
  return (
    <Auth.Provider
      value={{ user, loading, mfa, setMfa, invitation, setInvitation, can, sync, clear }}
    >
      {children}
    </Auth.Provider>
  );
}
export function Protected({ scope, permission }) {
  const { loading, user, can } = useAuth();
  if (loading)
    return (
      <p role="status" className="p-8">
        Checking your session…
      </p>
    );
  if (!user)
    return <Navigate replace to={scope === 'platform' ? '/login/admin' : '/login/dealer'} />;
  if ((scope && user.scope !== scope) || !can(permission)) return <Navigate replace to="/403" />;
  return <Outlet />;
}

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setCsrf } from './api.js';

const Ctx = createContext(null);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    api.me().then((r) => { setUser(r.user); setCsrf(r.csrf); }).catch(() => {}).finally(() => setReady(true));
  }, []);

  const notify = useCallback((text, tone = 'info') => {
    setToast({ text, tone, id: Date.now() });
    setTimeout(() => setToast((t) => (t && Date.now() - t.id >= 3800 ? null : t)), 4000);
  }, []);

  const signIn = async (mode, data) => {
    const r = mode === 'join' ? await api.register(data) : await api.login(data);
    setUser(r.user);
    if (r.notice) notify(r.notice);
    return r.user;
  };
  const signOut = async () => {
    await api.logout().catch(() => {});
    setUser(null);
    setCsrf(null);
  };

  return <Ctx.Provider value={{ user, setUser, ready, signIn, signOut, notify, toast }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);

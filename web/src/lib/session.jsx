import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setCsrf } from './api.js';

const Ctx = createContext(null);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    api.me().then((r) => { setUser(r.user); setCsrf(r.csrf); }).catch(() => {}).finally(() => setReady(true));
  }, []);

  const notify = useCallback((text, tone = 'info') => {
    setToast({ text, tone, id: Date.now() });
    setTimeout(() => setToast((t) => (t && Date.now() - t.id >= 3800 ? null : t)), 4000);
  }, []);

  // Checked on sign-in, every minute, and when the tab comes back into view.
  const userId = user?.id;
  useEffect(() => {
    setUnread(0);
    if (!userId) return undefined;
    const check = () => { if (!document.hidden) api.unread().then((r) => setUnread(r.unread)).catch(() => {}); };
    check();
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [userId]);

  // The academic confirmation link lands on /?verified=1.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('verified') !== '1') return;
    notify('Your academic email is confirmed. The badge is on your profile.');
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }, [notify]);

  const signIn = async (mode, data) => {
    const r = mode === 'join' ? await api.register(data) : await api.login(data);
    setUser(r.user);
    if (r.notice) notify(r.notice);
    return r.user;
  };
  const signOut = async () => {
    try {
      await api.logout();
    } catch (e) {
      // Don't look signed out while the session is still active.
      notify(`Couldn’t sign you out: ${e.message}`, 'error');
      return;
    }
    setUser(null);
    setCsrf(null);
  };

  return <Ctx.Provider value={{ user, setUser, ready, signIn, signOut, notify, toast, unread, setUnread }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);

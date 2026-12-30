import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, DEMO, setCsrf } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { useTitle } from '../lib/useTitle.js';
import { LIMITS } from '../../../shared/constants.js';
import { Field, PageHead, Empty } from '../components/ui.jsx';

export default function Settings() {
  const { user, ready, setUser, notify } = useSession();
  const nav = useNavigate();
  useTitle('Settings');
  const [f, setF] = useState({ current: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (!ready) return <div className="page"><div className="skeleton skeleton--hero" /></div>;
  if (!user) return <div className="page"><Empty title="Sign in to see your settings."><Link to="/signin" className="btn btn--sm">Sign in</Link></Empty></div>;

  const change = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.changePassword(f.current, f.password);
      setF({ current: '', password: '' });
      notify('Password changed. Other devices have been signed out.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const everywhere = async () => {
    try {
      await api.logoutEverywhere();
      setUser(null);
      setCsrf(null);
      notify('You’re signed out on every device.');
      nav('/signin');
    } catch (err) { notify(err.message, 'error'); }
  };

  return (
    <div className="page page--narrow">
      <PageHead eyebrow="Your account" title={<>Settings</>}>
        <p>Your name, field and bio are on <Link to={`/u/${user.handle}`} className="textlink">your profile</Link>.</p>
      </PageHead>
      {DEMO ? <Empty title="Passwords and sessions are switched off in the demo.">Your demo account lives only in this browser.</Empty> : (
        <>
          <form className="form form--card" onSubmit={change}>
            <h2 className="h3 h3--flush">Change password</h2>
            <input type="text" autoComplete="username" value={user.handle} readOnly hidden />
            <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={f.current} onChange={set('current')} required /></Field>
            <Field label="New password" hint={`At least ${LIMITS.password.min} characters.`}><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} minLength={LIMITS.password.min} maxLength={LIMITS.password.max} required /></Field>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div><button className="btn btn--sm" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button></div>
          </form>
          <div className="form form--card">
            <h2 className="h3 h3--flush">Signed-in devices</h2>
            <p className="is-muted">Used a shared computer? End every session, including this one.</p>
            <div><button className="btn btn--sm btn--ghost" onClick={everywhere}>Sign out everywhere</button></div>
          </div>
        </>
      )}
    </div>
  );
}

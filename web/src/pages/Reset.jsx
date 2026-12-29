import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { LIMITS } from '../../../shared/constants.js';
import { Field } from '../components/ui.jsx';

export function Forgot() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { setSent((await api.forgot(email)).message); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <div className="auth">
      <form className="auth__card" onSubmit={submit}>
        <p className="eyebrow">Account help</p>
        <h1 className="auth__title">Reset your <em>password</em></h1>
        {sent ? <p role="status">{sent} The link works for one hour.</p> : (
          <>
            <Field label="Email"><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Field>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn btn--lg btn--block" disabled={busy}>{busy ? 'One moment…' : 'Email me a reset link'}</button>
          </>
        )}
        <p className="auth__switch"><Link to="/signin">Back to sign in</Link></p>
      </form>
    </div>
  );
}

export function Reset() {
  const nav = useNavigate();
  const { notify, setUser } = useSession();
  const [token] = useState(() => window.location.hash.slice(1));
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.reset(token, password);
      setUser(null);
      notify('Password changed. Sign in with the new one.');
      nav('/signin', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <div className="auth">
      <form className="auth__card" onSubmit={submit}>
        <p className="eyebrow">Account help</p>
        <h1 className="auth__title">Choose a new <em>password</em></h1>
        {token ? (
          <>
            <Field label="New password" hint={`At least ${LIMITS.password.min} characters. This signs you out everywhere else.`}>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={LIMITS.password.min} maxLength={LIMITS.password.max} required />
            </Field>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn btn--lg btn--block" disabled={busy}>{busy ? 'One moment…' : 'Save new password'}</button>
          </>
        ) : <p>This page needs the link from your reset email.</p>}
        <p className="auth__switch"><Link to="/forgot">Request a new link</Link></p>
      </form>
    </div>
  );
}

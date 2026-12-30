import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session.jsx';
import { useTitle } from '../lib/useTitle.js';
import { FIELDS, LIMITS } from '../../../shared/constants.js';
import { Field } from '../components/ui.jsx';
import Particles from '../components/reactbits/Particles.jsx';
import { DEMO } from '../lib/api.js';

function strength(pw) {
  let s = 0;
  if (pw.length >= LIMITS.password.min) s++;
  if (pw.length >= 14) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

export default function Auth({ mode }) {
  const join = mode === 'join';
  useTitle(join ? 'Join' : 'Sign in');
  const { signIn } = useSession();
  const nav = useNavigate();
  const [f, setF] = useState({ handle: '', name: '', email: '', password: '', field: FIELDS[0], institution: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const st = strength(f.password);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await signIn(join ? 'join' : 'signin', join ? f : { email: f.email, password: f.password });
      nav(join ? `/u/${u.handle}` : '/rooms');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="auth">
      <div className="auth__bg" aria-hidden="true"><Particles particleCount={160} particleColors={['#E7C27D', '#A79BFF', '#ffffff']} speed={0.06} particleBaseSize={70} alphaParticles connections connectionDistance={90} /></div>
      <form className="auth__card" onSubmit={submit}>
        <p className="eyebrow">{join ? 'Join Lyceum' : 'Welcome back'}</p>
        <h1 className="auth__title">{join ? <>Take a seat at <em>the table</em></> : <>Sign <em>in</em></>}</h1>
        {DEMO && <p className="auth__demo">Demo preview: your account is kept only in this browser and no password leaves it.</p>}
        {join && (
          <div className="form__row">
            <Field label="Full name"><input className="input" value={f.name} onChange={set('name')} autoComplete="name" required maxLength={LIMITS.name.max} /></Field>
            <Field label="Handle" hint="Letters, numbers, _"><input className="input" value={f.handle} onChange={set('handle')} autoComplete="username" required pattern="[A-Za-z0-9_]{3,24}" maxLength={24} /></Field>
          </div>
        )}
        <Field label="Email" hint={join ? 'A university email earns a verified badge once you confirm it.' : null}><input className="input" type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></Field>
        <Field label="Password">
          <input className="input" type="password" value={f.password} onChange={set('password')} autoComplete={join ? 'new-password' : 'current-password'} required minLength={join ? LIMITS.password.min : 1} maxLength={LIMITS.password.max} />
        </Field>
        {join && (
          <>
            <div className="pw-meter" aria-label="Password strength"><span style={{ width: `${(st / 4) * 100}%` }} className={`pw-meter__bar pw-meter__bar--${st}`} /></div>
            <div className="form__row">
              <Field label="Main field"><select className="select" value={f.field} onChange={set('field')}>{FIELDS.map((x) => <option key={x}>{x}</option>)}</select></Field>
              <Field label="Role or affiliation" hint="Optional, e.g. “PhD student, sociology”"><input className="input" value={f.institution} onChange={set('institution')} maxLength={120} /></Field>
            </div>
          </>
        )}
        {!join && !DEMO && <Link to="/forgot" className="textlink textlink--sm auth__forgot">Forgot your password?</Link>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn--lg btn--block" disabled={busy}>{busy ? 'One moment…' : join ? 'Create my account' : 'Sign in'}</button>
        <p className="auth__switch">{join ? <>Already a member? <Link to="/signin">Sign in</Link></> : <>New here? <Link to="/join">Create an account</Link></>}</p>
        {join && <p className="auth__fine">By joining you agree to argue with ideas, not people. Read the <Link to="/guidelines">community norms</Link>.</p>}
      </form>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { initials, timeAgo } from '../lib/format.jsx';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';

export const KIND_LABEL = { note: 'Note', question: 'Question', objection: 'Objection', evidence: 'Evidence', suggestion: 'Suggestion', praise: 'Praise' };

export function KindTag({ kind, small }) {
  return <span className={`kind kind--${kind} ${small ? 'kind--sm' : ''}`}>{KIND_LABEL[kind] || kind}</span>;
}

const HUES = [38, 250, 170, 8, 290, 200, 120, 330];
export function Avatar({ name, handle, size = 36 }) {
  const h = HUES[[...(handle || name || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, hsl(${h} 55% 52%), hsl(${(h + 40) % 360} 45% 30%))` }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Byline({ author, at, compact }) {
  if (!author) return null;
  return (
    <span className="byline">
      <Link to={`/u/${author.handle}`} className="byline__name">{author.name}</Link>
      {author.verified && <span className={`badge-verified ${compact ? 'badge-verified--icon' : ''}`} title="Confirmed a university email" aria-label="Verified academic">{compact ? '' : 'Verified academic'}</span>}
      {!compact && <span className="byline__meta">{author.field}</span>}
      {at && <span className="byline__meta">{timeAgo(at)}</span>}
    </span>
  );
}

export function Votes({ type, id, score, myVote = 0, own, onChange }) {
  const { user, notify } = useSession();
  const [state, setState] = useState({ score, myVote });
  // Scores also change when other people vote while the page is open.
  useEffect(() => { setState({ score, myVote }); }, [score, myVote]);
  const cast = async (v) => {
    if (!user) return notify('Sign in to vote.');
    if (own) return notify('You can\u2019t vote on your own post.');
    const value = state.myVote === v ? 0 : v;
    try {
      const r = await api.vote(type, id, value);
      setState({ score: r.score, myVote: value });
      onChange?.(r.score, value);
    } catch (e) { notify(e.message, 'error'); }
  };
  return (
    <span className="votes" role="group" aria-label="Vote">
      <button className={`votes__btn ${state.myVote === 1 ? 'is-on' : ''}`} onClick={() => cast(1)} aria-label="Useful">▲</button>
      <span className="votes__score">{state.score}</span>
      <button className={`votes__btn ${state.myVote === -1 ? 'is-on is-down' : ''}`} onClick={() => cast(-1)} aria-label="Not useful">▼</button>
    </span>
  );
}

export function ReportButton({ type, id }) {
  const { user, notify } = useSession();
  const [done, setDone] = useState(false);
  const [open, setOpen] = useState(false);
  const go = async (reason) => {
    setOpen(false);
    try {
      const r = await api.report(type, id, reason);
      setDone(true);
      notify(r.message);
    } catch (e) { notify(e.message, 'error'); }
  };
  if (done) return <span className="linkish is-muted">Reported</span>;
  return (
    <span className="report">
      <button className="linkish" onClick={() => (user ? setOpen((o) => !o) : notify('Sign in to report a post.'))} aria-expanded={open}>Report</button>
      {open && (
        <span className="report__menu" role="menu">
          {['Abusive or personal attack', 'Spam or promotion', 'Off topic', 'Misleading or fabricated'].map((r) => (
            <button key={r} role="menuitem" onClick={() => go(r)}>{r}</button>
          ))}
        </span>
      )}
    </span>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <p className="empty__title">{title}</p>
      {children}
    </div>
  );
}

export function SignInFirst({ what }) {
  return <div className="page"><Empty title={`Sign in to ${what}.`}><Link to="/signin" className="btn btn--sm">Sign in</Link></Empty></div>;
}

export function Field({ label, hint, children, error }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint && !error && <span className="field__hint">{hint}</span>}
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

export function PageHead({ eyebrow, title, children }) {
  return (
    <header className="pagehead">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="pagehead__title">{title}</h1>
      {children && <div className="pagehead__sub">{children}</div>}
    </header>
  );
}

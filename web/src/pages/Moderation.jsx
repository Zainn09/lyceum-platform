import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { useTitle } from '../lib/useTitle.js';
import { Empty, Field, PageHead } from '../components/ui.jsx';

export default function Moderation() {
  const { user, ready, notify } = useSession();
  const [items, setItems] = useState(null);
  const [staff, setStaff] = useState({ team: [], banned: [] });
  const [handle, setHandle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmBan, setConfirmBan] = useState('');
  const admin = user?.role === 'admin';
  const allowed = admin || user?.role === 'moderator';
  useTitle('Moderation');

  const load = useCallback(async () => {
    try {
      setItems((await api.modReports()).items);
      if (admin) setStaff(await api.modTeam());
    } catch (e) { setError(e.message); }
  }, [admin]);
  useEffect(() => { if (allowed) load(); }, [allowed, load]);

  if (!ready) return <div className="page"><div className="skeleton skeleton--hero" /></div>;
  if (!allowed) return <div className="page"><Empty title="This page is for moderators." /></div>;

  const act = async (fn, done) => {
    setBusy(true);
    try { await fn(); notify(done); await load(); return true; } catch (e) { notify(e.message, 'error'); return false; } finally { setBusy(false); setConfirmBan(''); }
  };
  const appoint = async (e) => {
    e.preventDefault();
    if (await act(() => api.modRole(handle.replace(/^@/, ''), 'moderator'), 'Moderator added.')) setHandle('');
  };

  return (
    <div className="page page--narrow">
      <PageHead eyebrow="Moderation" title={<>Reported <em>posts</em></>}><p>Three different reports hide a post until someone decides here. Every decision is logged.</p></PageHead>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!items && !error && <div className="skeleton skeleton--row" />}
      {items && !items.length && <Empty title="All clear.">No open reports.</Empty>}
      <div className="paper-list">
        {(items || []).map((x) => (
          <article key={`${x.type}${x.id}`} className="form--card report-card">
            <p className="paper-row__meta"><span className="chip">{x.type}</span> {x.reports} {x.reports === 1 ? 'report' : 'reports'} · {x.hidden ? 'hidden now' : 'visible now'}</p>
            <p className="report-card__body">{x.preview}</p>
            <p className="is-muted">By <Link to={`/u/${x.author.handle}`} className="textlink textlink--sm">@{x.author.handle}</Link> · Reasons: {x.reasons}</p>
            <div className="own own--wrap">
              <button className="btn btn--sm" disabled={busy} onClick={() => act(() => api.modHide(x.type, x.id, true), 'Post hidden.')}>{x.hidden ? 'Keep hidden' : 'Hide post'}</button>
              <button className="btn btn--sm btn--ghost" disabled={busy} onClick={() => act(() => api.modHide(x.type, x.id, false), 'Post is visible and the reports are closed.')}>{x.hidden ? 'Restore' : 'Dismiss reports'}</button>
              <Link to={x.link} className="linkish">See in context</Link>
              {admin && x.authorRole !== 'admin' && !x.authorBanned && (confirmBan === x.author.handle
                ? <><span className="is-muted">Ban @{x.author.handle}?</span><button className="linkish linkish--danger" disabled={busy} onClick={() => act(() => api.modBan(x.author.handle, true), 'Account banned.')}>Ban account</button><button className="linkish" onClick={() => setConfirmBan('')}>Cancel</button></>
                : <button className="linkish" onClick={() => setConfirmBan(x.author.handle)}>Ban account…</button>)}
            </div>
          </article>
        ))}
      </div>
      {admin && (
        <>
          <h2 className="h3">Moderators</h2>
          <ul className="hits">
            {staff.team.map((u) => <li key={u.handle} className="hit hit--row"><span><strong>{u.name}</strong> <span className="is-muted">@{u.handle} · {u.role}</span></span>{u.role === 'moderator' && <button className="linkish" disabled={busy} onClick={() => act(() => api.modRole(u.handle, 'member'), 'Moderator removed.')}>Remove</button>}</li>)}
          </ul>
          <form className="inline-form" onSubmit={appoint}>
            <Field label="Add a moderator by handle"><input className="input" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@handle" required /></Field>
            <button className="btn btn--sm" disabled={busy}>Add</button>
          </form>
          {staff.banned.length > 0 && <>
            <h2 className="h3">Banned accounts</h2>
            <ul className="hits">{staff.banned.map((u) => <li key={u.handle} className="hit hit--row"><span><strong>{u.name}</strong> <span className="is-muted">@{u.handle}</span></span><button className="linkish" disabled={busy} onClick={() => act(() => api.modBan(u.handle, false), 'Ban lifted.')}>Lift ban</button></li>)}</ul>
          </>}
        </>
      )}
    </div>
  );
}

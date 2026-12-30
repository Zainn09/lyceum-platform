import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { useSession } from '../lib/session.jsx';
import { timeAgo } from '../lib/format.jsx';
import { Avatar, Empty, Field } from '../components/ui.jsx';
import CountUp from '../components/reactbits/CountUp.jsx';
import GradientText from '../components/reactbits/GradientText.jsx';
import { FIELDS, LIMITS } from '../../../shared/constants.js';

function EditProfile({ user, onSaved }) {
  const [f, setF] = useState({ name: user.name, field: user.field, institution: user.institution || '', bio: user.bio || '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { onSaved((await api.updateMe(f)).user); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className="form form--card" onSubmit={save}>
      <div className="form__row">
        <Field label="Name"><input className="input" value={f.name} onChange={set('name')} maxLength={LIMITS.name.max} /></Field>
        <Field label="Field"><select className="select" value={f.field} onChange={set('field')}>{FIELDS.map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div>
      <Field label="Role or affiliation"><input className="input" value={f.institution} onChange={set('institution')} maxLength={120} /></Field>
      <Field label="What are you working on?"><textarea className="input" rows={3} value={f.bio} onChange={set('bio')} maxLength={LIMITS.bio} /></Field>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn--sm" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
    </form>
  );
}

export default function Profile() {
  const { handle } = useParams();
  const { user: me, setUser } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  useTitle(data?.user.name);

  useEffect(() => { setData(null); api.user(handle).then(setData).catch((e) => setError(e.message)); }, [handle]);

  if (error) return <div className="page"><Empty title={error} /></div>;
  if (!data) return <div className="page"><div className="skeleton skeleton--hero" /></div>;
  const { user, papers, counts } = data;
  const mine = me?.handle === user.handle;

  return (
    <div className="page page--narrow">
      <div className="profile">
        <Avatar name={user.name} handle={user.handle} size={88} />
        <div>
          <h1 className="profile__name">{user.name}</h1>
          <p className="profile__meta">@{user.handle} · {user.field}{user.institution ? ` · ${user.institution}` : ''}</p>
          {user.verified && <span className="badge-verified">Verified academic</span>}
          {user.bio && <p className="profile__bio">{user.bio}</p>}
          <p className="is-muted">Joined {timeAgo(user.joinedAt)}</p>
          {mine && <button className="linkish" onClick={() => setEditing((x) => !x)}>{editing ? 'Close' : 'Edit profile'}</button>}
        </div>
      </div>
      {editing && <EditProfile user={user} onSaved={(u) => { setUser({ ...me, ...u }); setData({ ...data, user: { ...user, ...u } }); setEditing(false); }} />}

      <div className="profile__stats">
        <div className="stat"><span className="stat__num"><GradientText colors={['#E7C27D', '#A79BFF', '#5ED6BE']} animationSpeed={6}><CountUp to={user.reputation} duration={1.6} /></GradientText></span><span className="stat__label">Reputation</span></div>
        <div className="stat"><span className="stat__num"><CountUp to={counts.responses} duration={1.2} /></span><span className="stat__label">Responses written</span></div>
        <div className="stat"><span className="stat__num"><CountUp to={counts.messages} duration={1.2} /></span><span className="stat__label">Room posts</span></div>
        <div className="stat"><span className="stat__num"><CountUp to={counts.rooms} duration={1.2} /></span><span className="stat__label">Rooms hosted</span></div>
      </div>

      <h2 className="h3">Work shared</h2>
      {papers.length ? (
        <div className="paper-list">
          {papers.map((p) => (
            <Link key={p.id} to={`/workshop/${p.id}`} className="paper-row paper-row--compact">
              <div className="paper-row__score"><span>{p.score}</span><small>valued</small></div>
              <div className="paper-row__main"><p className="paper-row__meta"><span className="chip">{p.stage}</span> {p.field} · {timeAgo(p.createdAt)}</p><h3 className="paper-row__title">{p.title}</h3></div>
            </Link>
          ))}
        </div>
      ) : <Empty title={mine ? 'You haven’t shared anything yet.' : 'Nothing shared yet.'}>{mine && <Link to="/submit" className="btn btn--sm">Share a draft</Link>}</Empty>}
    </div>
  );
}

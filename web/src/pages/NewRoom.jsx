import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { useSession } from '../lib/session.jsx';
import { FIELDS, ROOM_KINDS, LIMITS } from '../../../shared/constants.js';
import { Field, PageHead, Empty } from '../components/ui.jsx';

export default function NewRoom() {
  const { user, ready } = useSession();
  useTitle('Open a room');
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', description: '', field: user?.field || FIELDS[0], kind: 'open', schedule: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (ready && !user) return <div className="page"><Empty title="Join to open a room."><Link to="/join" className="btn btn--sm">Create an account</Link></Empty></div>;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.createRoom(f);
      nav(`/rooms/${r.slug}`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="page page--narrow">
      <PageHead eyebrow="New room" title={<>Open a <em>room</em></>}>
        <p>A good room has a clear question or subject, and a host who keeps it on track.</p>
      </PageHead>
      <form className="form" onSubmit={submit}>
        <Field label="Room name"><input className="input" value={f.name} onChange={set('name')} maxLength={LIMITS.roomName} placeholder="e.g. Bayesian Methods for Field Experiments" required /></Field>
        <Field label="What is it for?" hint="One or two sentences. This is what people read before they join."><textarea className="input" rows={3} value={f.description} onChange={set('description')} maxLength={LIMITS.roomDescription} required /></Field>
        <div className="form__row">
          <Field label="Field"><select className="select" value={f.field} onChange={set('field')}>{FIELDS.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Format"><select className="select" value={f.kind} onChange={set('kind')}>{Object.entries(ROOM_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        </div>
        {f.kind !== 'open' && <Field label="When does it meet?" hint="Optional, e.g. “Fridays, 8 PM PKT”"><input className="input" value={f.schedule} onChange={set('schedule')} maxLength={80} /></Field>}
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn--lg" disabled={busy}>{busy ? 'Opening…' : 'Open the room'}</button>
      </form>
    </div>
  );
}

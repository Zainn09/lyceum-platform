import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { timeAgo } from '../lib/format.jsx';
import { FIELDS, ROOM_KINDS } from '../../../shared/constants.js';
import { PageHead, Empty } from '../components/ui.jsx';
import AnimatedContent from '../components/reactbits/AnimatedContent.jsx';
import SpotlightCard from '../components/reactbits/SpotlightCard.jsx';
import { useSession } from '../lib/session.jsx';

export default function Rooms() {
  const { user } = useSession();
  useTitle('Live rooms');
  const [field, setField] = useState('');
  const [kind, setKind] = useState('');
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRooms(null);
    api.rooms(field).then((r) => setRooms(r.rooms)).catch((e) => setError(e.message));
  }, [field]);

  const shown = (rooms || []).filter((r) => !kind || r.kind === kind);

  return (
    <div className="page">
      <PageHead eyebrow="Live rooms" title={<>Conversations <em>in progress</em></>}>
        <p>Rooms are public: anyone can read and listen. Members can speak, tagging each contribution so the discussion stays sharp.</p>
      </PageHead>

      <div className="toolbar">
        <div className="chips" role="tablist" aria-label="Room type">
          <button className={`chip chip--btn ${!kind ? 'is-on' : ''}`} onClick={() => setKind('')}>All</button>
          {Object.entries(ROOM_KINDS).map(([k, label]) => (
            <button key={k} className={`chip chip--btn ${kind === k ? 'is-on' : ''}`} onClick={() => setKind(k)}>{label}</button>
          ))}
        </div>
        <div className="toolbar__right">
          <select className="select" value={field} onChange={(e) => setField(e.target.value)} aria-label="Field">
            <option value="">All fields</option>
            {FIELDS.map((f) => <option key={f}>{f}</option>)}
          </select>
          <Link to={user ? '/rooms/new' : '/join'} className="btn btn--sm">Open a room</Link>
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}
      {!rooms && !error && <div className="grid-rooms">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton skeleton--card" />)}</div>}
      {rooms && !shown.length && <Empty title="No rooms here yet.">{user ? <Link to="/rooms/new" className="btn btn--sm">Open the first one</Link> : <p>Join to open the first one.</p>}</Empty>}

      <div className="grid-rooms">
        {shown.map((r, i) => (
          <AnimatedContent key={r.slug} distance={40} delay={i * 0.04}>
            <Link to={`/rooms/${r.slug}`} className="card-link">
              <SpotlightCard className="room-tile" spotlightColor="rgba(231,194,125,0.16)" theme="dark">
                <div className="room-card__top">
                  <span className={`chip chip--${r.kind}`}>{ROOM_KINDS[r.kind]}</span>
                  <span className="room-card__online"><span className="dot dot--live" /> {r.online} here</span>
                </div>
                <h3 className="room-card__name">{r.name}</h3>
                <p className="room-card__desc">{r.description}</p>
                {r.schedule && <p className="room-card__sched">Meets {r.schedule}</p>}
                <p className="room-card__meta">{r.field} · {r.messageCount} posts · active {timeAgo(r.lastActivity)}</p>
              </SpotlightCard>
            </Link>
          </AnimatedContent>
        ))}
      </div>
    </div>
  );
}

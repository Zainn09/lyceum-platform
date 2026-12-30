import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { timeAgo } from '../lib/format.jsx';
import { useSession } from '../lib/session.jsx';
import { useTitle } from '../lib/useTitle.js';
import { Avatar, Empty, PageHead, SignInFirst } from '../components/ui.jsx';

const DID = { response: 'responded to your work', reply: 'replied to you on', mention: 'mentioned you in' };

export default function Notifications() {
  const { user, ready, setUnread } = useSession();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useTitle('Notifications');

  useEffect(() => {
    if (!user) return undefined;
    let stale = false;
    api.notifications().then(async (r) => {
      if (stale) return;
      setItems(r.items);
      // New ones stay highlighted on this visit, then count as read.
      if (r.items.some((n) => !n.read)) await api.readNotifications(Math.max(...r.items.map((n) => n.id)));
      if (!stale) setUnread(0);
    }).catch((e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [user?.id, setUnread]);

  if (ready && !user) return <SignInFirst what="see your notifications" />;
  return (
    <div className="page page--narrow">
      <PageHead eyebrow="For you" title="Notifications"><p>Responses to your work, replies, and posts that mention your @handle.</p></PageHead>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!items && !error && <div className="skeleton skeleton--row" />}
      {items && !items.length && <Empty title="Nothing yet.">Share a draft or join a room, and answers will show up here.</Empty>}
      <ul className="hits">
        {(items || []).map((n) => (
          <li key={n.id}>
            <Link to={n.ref.type === 'room' ? `/rooms/${n.ref.id}` : `/workshop/${n.ref.id}`} className={`hit hit--person ${n.read ? '' : 'is-new'}`}>
              <Avatar name={n.author.name} handle={n.author.handle} size={34} />
              <span>
                <span><strong>{n.author.name}</strong> {DID[n.kind]} <em>{n.ref.title}</em></span>
                <span className="hit__body">{n.body}</span>
                <span className="is-muted">{timeAgo(n.createdAt)}{!n.read && ' · New'}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

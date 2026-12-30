import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { Avatar, Empty, PageHead } from '../components/ui.jsx';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const [q, setQ] = useState(query);
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  useTitle(query ? `Search: ${query}` : 'Search');

  useEffect(() => {
    if (q.trim() === query) return undefined;
    const t = setTimeout(() => setParams(q.trim() ? { q: q.trim() } : {}, { replace: true }), 300);
    return () => clearTimeout(t);
  }, [q, query, setParams]);

  useEffect(() => {
    setError('');
    if (query.length < 2) { setFound(null); return undefined; }
    let stale = false;
    api.search(query).then((r) => !stale && setFound(r)).catch((e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [query]);

  const total = found ? found.papers.length + found.rooms.length + found.people.length : 0;
  return (
    <div className="page page--narrow">
      <PageHead eyebrow="Search" title={<>Find a <em>conversation</em></>} />
      <input className="input input--big" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Work, rooms and people" aria-label="Search Lyceum" autoFocus />
      <p className="is-muted" role="status">{error || (found ? `${total} ${total === 1 ? 'result' : 'results'}` : 'Type at least two characters.')}</p>
      {found && !total && <Empty title="Nothing matches yet.">Try a shorter or more general word.</Empty>}
      {found?.papers.length > 0 && <section><h2 className="h3">Work in progress</h2><ul className="hits">{found.papers.map((p) => <li key={p.id}><Link to={`/workshop/${p.id}`} className="hit"><strong>{p.title}</strong><span className="is-muted">{p.stage} · {p.field}</span></Link></li>)}</ul></section>}
      {found?.rooms.length > 0 && <section><h2 className="h3">Rooms</h2><ul className="hits">{found.rooms.map((r) => <li key={r.slug}><Link to={`/rooms/${r.slug}`} className="hit"><strong>{r.name}</strong><span className="is-muted">{r.description}</span></Link></li>)}</ul></section>}
      {found?.people.length > 0 && <section><h2 className="h3">People</h2><ul className="hits">{found.people.map((u) => <li key={u.handle}><Link to={`/u/${u.handle}`} className="hit hit--person"><Avatar name={u.name} handle={u.handle} size={34} /><span><strong>{u.name}</strong><span className="is-muted">@{u.handle} · {u.field}</span></span></Link></li>)}</ul></section>}
    </div>
  );
}

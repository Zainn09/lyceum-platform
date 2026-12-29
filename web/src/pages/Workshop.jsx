import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { FIELDS } from '../../../shared/constants.js';
import { PageHead, Byline, Empty } from '../components/ui.jsx';
import AnimatedContent from '../components/reactbits/AnimatedContent.jsx';
import { useSession } from '../lib/session.jsx';

const SORTS = [['new', 'Newest'], ['top', 'Most valued'], ['needs-readers', 'Needs readers']];

export default function Workshop() {
  const { user } = useSession();
  const [sort, setSort] = useState('new');
  const [field, setField] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [papers, setPapers] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    setPapers(null);
    api.papers({ sort, field, q: query }).then((r) => setPapers(r.papers)).catch(() => setPapers([]));
  }, [sort, field, query]);

  return (
    <div className="page">
      <PageHead eyebrow="The Workshop" title={<>Work in progress, <em>read closely</em></>}>
        <p>Proposals, drafts, thesis chapters and preprints, shared before they’re finished. Each author says what feedback would help most.</p>
      </PageHead>

      <div className="toolbar">
        <div className="chips">
          {SORTS.map(([k, l]) => <button key={k} className={`chip chip--btn ${sort === k ? 'is-on' : ''}`} onClick={() => setSort(k)}>{l}</button>)}
        </div>
        <div className="toolbar__right">
          <input className="input input--search" placeholder="Search titles and abstracts" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          <select className="select" value={field} onChange={(e) => setField(e.target.value)} aria-label="Field">
            <option value="">All fields</option>
            {FIELDS.map((f) => <option key={f}>{f}</option>)}
          </select>
          <Link to={user ? '/submit' : '/join'} className="btn btn--sm">Share your work</Link>
        </div>
      </div>

      {!papers && <div className="paper-list">{[0, 1, 2].map((i) => <div key={i} className="skeleton skeleton--row" />)}</div>}
      {papers && !papers.length && <Empty title="Nothing matches yet.">Try another field, or be the first to share.</Empty>}
      <div className="paper-list">
        {(papers || []).map((p, i) => (
          <AnimatedContent key={p.id} distance={30} delay={i * 0.04}>
            <Link to={`/workshop/${p.id}`} className="paper-row">
              <div className="paper-row__score"><span>{p.score}</span><small>valued</small></div>
              <div className="paper-row__main">
                <p className="paper-row__meta"><span className="chip">{p.stage}</span> <span>{p.field}</span></p>
                <h3 className="paper-row__title">{p.title}</h3>
                <p className="paper-row__abs">{p.abstract.slice(0, 220)}{p.abstract.length > 220 ? '…' : ''}</p>
                {p.asks && <p className="paper-row__asks"><span>Asking for</span> {p.asks.slice(0, 140)}{p.asks.length > 140 ? '…' : ''}</p>}
                <p className="paper-row__foot"><Byline author={p.author} at={p.createdAt} compact /> <span className="is-muted">· {p.responseCount} {p.responseCount === 1 ? 'response' : 'responses'}</span></p>
              </div>
            </Link>
          </AnimatedContent>
        ))}
      </div>
    </div>
  );
}

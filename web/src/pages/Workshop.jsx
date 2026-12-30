import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { FIELDS } from '../../../shared/constants.js';
import { PageHead, Empty } from '../components/ui.jsx';
import PaperRow from '../components/PaperRow.jsx';
import { useTitle } from '../lib/useTitle.js';
import AnimatedContent from '../components/reactbits/AnimatedContent.jsx';
import { useSession } from '../lib/session.jsx';

const SORTS = [['new', 'Newest'], ['top', 'Most valued'], ['needs-readers', 'Needs readers']];

export default function Workshop() {
  const { user } = useSession();
  useTitle('Workshop');
  const [sort, setSort] = useState('new');
  const [field, setField] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [papers, setPapers] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQuery(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    setPapers(null);
    setError('');
    let stale = false;
    api.papers({ sort, field, q: query }).then((r) => !stale && setPapers(r.papers)).catch((e) => !stale && setError(e.message));
    return () => { stale = true; };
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

      {error && <p className="form-error" role="alert">{error}</p>}
      {!papers && !error && <div className="paper-list">{[0, 1, 2].map((i) => <div key={i} className="skeleton skeleton--row" />)}</div>}
      {papers && !papers.length && <Empty title="Nothing matches yet.">Try another field, or be the first to share.</Empty>}
      <div className="paper-list">
        {(papers || []).map((p, i) => (
          <AnimatedContent key={p.id} distance={30} delay={i * 0.04}>
            <PaperRow p={p} />
          </AnimatedContent>
        ))}
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { Byline } from './ui.jsx';

const cut = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);

export default function PaperRow({ p }) {
  return (
    <article className="paper-row">
      <div className="paper-row__score"><span>{p.score}</span><small>valued</small></div>
      <div className="paper-row__main">
        <p className="paper-row__meta"><span className="chip">{p.stage}</span> <span>{p.field}</span></p>
        <h3 className="paper-row__title"><Link to={`/workshop/${p.id}`} className="paper-row__link">{p.title}</Link></h3>
        <p className="paper-row__abs">{cut(p.abstract, 220)}</p>
        {p.asks && <p className="paper-row__asks"><span>Asking for</span> {cut(p.asks, 140)}</p>}
        <div className="paper-row__foot"><Byline author={p.author} at={p.createdAt} compact /> <span className="is-muted">· {p.responseCount} {p.responseCount === 1 ? 'response' : 'responses'}</span></div>
      </div>
    </article>
  );
}

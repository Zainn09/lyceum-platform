import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { RichText, timeAgo } from '../lib/format.jsx';
import { useSession } from '../lib/session.jsx';
import { Avatar, Byline, KindTag, Votes, ReportButton, Empty, KIND_LABEL } from '../components/ui.jsx';
import { RESPONSE_KINDS, LIMITS } from '../../../shared/constants.js';
import { OwnActions, EditBox } from '../components/OwnPost.jsx';
import BlurText from '../components/reactbits/BlurText.jsx';

const PROMPTS = {
  question: 'What would you like the author to clarify?',
  objection: 'Which claim do you think fails, and why?',
  evidence: 'What source, result or data bears on this?',
  suggestion: 'What would make this stronger?',
  praise: 'What works especially well, specifically?'
};

function Composer({ paperId, parentId, onDone, onCancel, isAuthor }) {
  const { notify } = useSession();
  const kinds = RESPONSE_KINDS.filter((k) => !(isAuthor && k === 'praise'));
  const [kind, setKind] = useState('question');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.respond(paperId, { kind, body, parentId: parentId || null });
      setBody('');
      notify('Your response is posted.');
      onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className={`respond ${parentId ? 'respond--reply' : ''}`} onSubmit={submit}>
      <div className="composer__kinds">
        {kinds.map((k) => <button type="button" key={k} className={`kindpick kind--${k} ${kind === k ? 'is-on' : ''}`} onClick={() => setKind(k)}>{KIND_LABEL[k]}</button>)}
      </div>
      <textarea className="input" rows={parentId ? 3 : 5} value={body} onChange={(e) => setBody(e.target.value)} placeholder={PROMPTS[kind]} maxLength={LIMITS.response} />
      {error && <p className="form-error">{error}</p>}
      <div className="respond__foot">
        <span className="is-muted">{body.length}/{LIMITS.response}</span>
        <span>
          {onCancel && <button type="button" className="linkish" onClick={onCancel}>Cancel</button>}
          <button className="btn btn--sm" disabled={busy || body.trim().length < 20}>{busy ? 'Posting…' : 'Post response'}</button>
        </span>
      </div>
    </form>
  );
}

function ResponseNode({ r, children, paper, me, reload, depth }) {
  const [replying, setReplying] = useState(false);
  const [open, setOpen] = useState(!r.collapsed);
  const [editing, setEditing] = useState(false);
  const own = me?.handle === r.author.handle;
  const isAuthorReply = r.author.handle === paper.author.handle;
  return (
    <li className={`resp resp--${r.kind}`}>
      <div className="resp__card">
        <div className="resp__head">
          <Avatar name={r.author.name} handle={r.author.handle} size={30} />
          <Byline author={r.author} at={r.createdAt} />
          {isAuthorReply && <span className="chip chip--author">Author</span>}
          <KindTag kind={r.kind} />
        </div>
        {r.deleted ? <p className="msg__hidden">Deleted by its author.</p>
          : r.hidden ? <p className="msg__hidden">Hidden while a moderator reviews it.</p>
          : editing ? <EditBox type="response" id={r.id} body={r.body} minLength={20} maxLength={LIMITS.response} onSaved={() => { setEditing(false); reload(); }} onCancel={() => setEditing(false)} />
          : open ? <RichText text={r.body} className="resp__body" />
          : <button className="linkish" onClick={() => setOpen(true)}>Folded by community votes. Show anyway</button>}
        {!r.hidden && !editing && (
          <div className="msg__actions">
            <Votes type="response" id={r.id} score={r.score} myVote={r.myVote} own={own} />
            {me && depth < 3 && <button className="linkish" onClick={() => setReplying((x) => !x)}>Reply</button>}
            {own ? <OwnActions type="response" id={r.id} onEdit={() => setEditing(true)} onDeleted={reload} /> : <ReportButton type="response" id={r.id} />}
            {r.editedAt && <span className="is-muted edited">edited</span>}
          </div>
        )}
        {replying && <Composer paperId={paper.id} parentId={r.id} isAuthor={me?.handle === paper.author.handle} onDone={() => { setReplying(false); reload(); }} onCancel={() => setReplying(false)} />}
      </div>
      {children}
    </li>
  );
}

export default function Paper() {
  const { id } = useParams();
  const { user, ready, notify } = useSession();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  useTitle(data?.paper.title);

  const load = useCallback(() => api.paper(id).then(setData).catch((e) => setError(e.message)), [id]);
  useEffect(() => { setData(null); setError(''); load(); }, [load, user?.id]);

  const toggleSaved = async () => {
    try {
      const { saved } = await api.savePaper(id, !data.paper.saved);
      setData((d) => ({ ...d, paper: { ...d.paper, saved } }));
    } catch (e) { notify(e.message, 'error'); }
  };

  const tree = useMemo(() => {
    if (!data) return [];
    const by = new Map();
    data.responses.forEach((r) => by.set(r.parentId || 0, [...(by.get(r.parentId || 0) || []), r]));
    return by;
  }, [data]);

  if (error) return <div className="page"><Empty title={error}><Link to="/workshop" className="btn btn--sm">Back to the Workshop</Link></Empty></div>;
  if (!data) return <div className="page"><div className="skeleton skeleton--hero" /></div>;
  const { paper, responses } = data;
  const own = user?.handle === paper.author.handle;
  const visible = responses.filter((r) => !r.hidden);
  const counts = visible.reduce((a, r) => ({ ...a, [r.kind]: (a[r.kind] || 0) + 1 }), {});
  const unanswered = visible.filter((r) => r.kind === 'question' && r.author.handle !== paper.author.handle && !visible.some((x) => x.parentId === r.id && x.author.handle === paper.author.handle)).length;

  const render = (parent, depth) => {
    const kids = (tree.get(parent) || []).filter((r) => depth > 0 || !filter || r.kind === filter);
    if (!kids.length) return null;
    return (
      <ul className={`resp-list ${depth ? 'resp-list--nested' : ''}`}>
        {kids.map((r) => <ResponseNode key={r.id} r={r} paper={paper} me={user} reload={load} depth={depth}>{render(r.id, depth + 1)}</ResponseNode>)}
      </ul>
    );
  };

  return (
    <div className="page page--paper">
      <Link to="/workshop" className="textlink">← The Workshop</Link>
      <article className="paper">
        <p className="paper-row__meta"><span className="chip">{paper.stage}</span> <span>{paper.field}</span></p>
        <div role="heading" aria-level={1}><BlurText text={paper.title} className="paper__title" animateBy="words" delay={40} /></div>
        <div className="paper__by"><Avatar name={paper.author.name} handle={paper.author.handle} size={40} /><Byline author={paper.author} at={paper.createdAt} />{paper.editedAt && <span className="is-muted edited">Revised {timeAgo(paper.editedAt)}</span>}</div>
        <div className="paper__grid">
          <div>
            <h2 className="paper__h">Abstract</h2>
            <RichText text={paper.abstract} className="paper__abs" />
            {paper.link && <p><a href={paper.link} target="_blank" rel="noopener noreferrer nofollow" className="textlink">Read the full draft ↗</a></p>}
          </div>
          <aside className="paper__side">
            {paper.asks && <div className="asks"><p className="asks__h">The author is asking for</p><p>{paper.asks}</p></div>}
            <div className="paper__vote"><Votes type="paper" id={paper.id} score={paper.score} myVote={paper.myVote} own={own} /><span className="is-muted">Is this work worth reading?</span></div>
            <div className="paper__tally">
              {Object.entries(counts).map(([k, n]) => <span key={k}><KindTag kind={k} small /> {n}</span>)}
              {unanswered > 0 && <p className="is-muted">{unanswered} question{unanswered > 1 ? 's' : ''} still waiting for the author.</p>}
            </div>
            {user && <button className={`btn btn--sm btn--ghost ${paper.saved ? 'is-saved' : ''}`} onClick={toggleSaved} aria-pressed={paper.saved}>{paper.saved ? '✓ On your reading list' : 'Save for later'}</button>}
            {own ? <OwnActions type="paper" id={paper.id} onEdit={() => nav(`/workshop/${paper.id}/edit`)} onDeleted={() => { notify('Your work has been removed.'); nav('/workshop'); }} /> : <ReportButton type="paper" id={paper.id} />}
          </aside>
        </div>
      </article>

      <section className="responses">
        <div className="section-head section-head--row">
          <h2 className="h3">Responses <span className="is-muted">{visible.length}</span></h2>
          <div className="chips">
            <button className={`chip chip--btn ${!filter ? 'is-on' : ''}`} onClick={() => setFilter('')}>All</button>
            {RESPONSE_KINDS.map((k) => counts[k] ? <button key={k} className={`chip chip--btn ${filter === k ? 'is-on' : ''}`} onClick={() => setFilter(filter === k ? '' : k)}>{KIND_LABEL[k]}</button> : null)}
          </div>
        </div>
        {user ? <Composer paperId={paper.id} isAuthor={user.handle === paper.author.handle} onDone={load} />
          : <div className="composer composer--guest"><p><Link to="/join">Join</Link> or <Link to="/signin">sign in</Link> to respond. Reading is always open.</p></div>}
        {responses.length ? render(0, 0) : <Empty title="No responses yet.">Be the first careful reader.</Empty>}
      </section>
    </div>
  );
}

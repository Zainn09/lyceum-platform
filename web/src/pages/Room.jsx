import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { gsap } from 'gsap';
import { api, connectRoom } from '../lib/api.js';
import { RichText, timeAgo } from '../lib/format.jsx';
import { useSession } from '../lib/session.jsx';
import { Avatar, Byline, KindTag, Votes, ReportButton, Empty } from '../components/ui.jsx';
import { OwnActions, EditBox } from '../components/OwnPost.jsx';
import { MESSAGE_KINDS, ROOM_KINDS, LIMITS } from '../../../shared/constants.js';
import { screenText } from '../../../shared/moderation.js';
import { useTitle } from '../lib/useTitle.js';

const KIND_HELP = {
  note: 'A thought, context or a new thread',
  question: 'Something you want answered',
  objection: 'A problem with a claim',
  evidence: 'A source, result or data point',
  suggestion: 'A way to improve or test it'
};

const PAGE = 60; // messages the server returns at a time

function Message({ m, me, canResolve, onPatch }) {
  const { notify } = useSession();
  const [editing, setEditing] = useState(false);
  const own = me === m.author.handle;
  const resolve = async () => {
    try { await api.resolve(m.id, !m.resolved); onPatch(m.id, { resolved: !m.resolved }); } catch (e) { notify(e.message, 'error'); }
  };
  const [open, setOpen] = useState(!m.collapsed);
  const ref = useRef(null);
  useEffect(() => {
    if (m.fresh && ref.current) gsap.from(ref.current, { y: 18, opacity: 0, duration: 0.5, ease: 'power3.out' });
  }, [m.fresh]);
  return (
    <article className={`msg msg--${m.kind}`} ref={ref}>
      <Avatar name={m.author.name} handle={m.author.handle} size={34} />
      <div className="msg__main">
        <div className="msg__head">
          <Byline author={m.author} at={m.createdAt} compact />
          <KindTag kind={m.kind} small />
          {m.resolved && !m.hidden && <span className="chip chip--answered">✓ Answered</span>}
          {m.editedAt && !m.hidden && <span className="is-muted edited">edited</span>}
        </div>
        {m.deleted ? <p className="msg__hidden">Deleted by its author.</p>
          : editing && !m.hidden ? <EditBox type="message" id={m.id} body={m.body} maxLength={LIMITS.message} onSaved={(body) => { setEditing(false); onPatch(m.id, { body, editedAt: Date.now() }); }} onCancel={() => setEditing(false)} />
          : m.hidden ? <p className="msg__hidden">This post is hidden while a moderator reviews it.</p>
          : open ? <RichText text={m.body} className="msg__body" />
          : <button className="linkish" onClick={() => setOpen(true)}>Folded by community votes. Show anyway</button>}
        {!m.hidden && !editing && (
          <div className="msg__actions">
            <Votes type="message" id={m.id} score={m.score} myVote={m.myVote} own={own} onChange={(score, myVote) => onPatch(m.id, { score, myVote })} />
            {m.kind === 'question' && canResolve && <button className="linkish" onClick={resolve}>{m.resolved ? 'Reopen question' : 'Mark answered'}</button>}
            {own ? <OwnActions type="message" id={m.id} onEdit={() => setEditing(true)} onDeleted={() => onPatch(m.id, { deleted: true, hidden: true, body: '' })} /> : <ReportButton type="message" id={m.id} />}
          </div>
        )}
      </div>
    </article>
  );
}

export default function Room() {
  const { slug } = useParams();
  const { user, ready, notify } = useSession();
  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [presence, setPresence] = useState({ members: [], listeners: 0 });
  const [status, setStatus] = useState('connecting');
  const [typing, setTyping] = useState(null);
  const [kind, setKind] = useState('note');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const live = useRef(null);
  const list = useRef(null);
  const lastTyping = useRef(0);
  const typingTimer = useRef(null);
  const atBottom = useRef(true);
  const [more, setMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  useTitle(room?.name);
  const patchMessage = useCallback((id, p) => setMessages((ms) => ms.map((x) => (x.id === id ? { ...x, ...p } : x))), []);

  useEffect(() => {
    if (!ready) return undefined;
    let cancelled = false;
    setError('');
    setRoom(null);
    setMessages([]);
    api.room(slug).then((r) => {
      if (cancelled) return;
      setRoom(r.room);
      setMessages(r.messages);
      setMore(r.messages.length >= PAGE);
    }).catch((e) => { if (!cancelled) setError(e.message); });
    let conn;
    connectRoom(slug, {
      onMessage: (m) => { setTyping((name) => (name === m.author.name ? null : name)); setMessages((ms) => (ms.some((x) => x.id === m.id) ? ms : [...ms, { ...m, fresh: true }])); },
      onUpdated: (m) => patchMessage(m.id, m),
      onPresence: setPresence,
      onTyping: (t) => { setTyping(t.name); clearTimeout(typingTimer.current); typingTimer.current = setTimeout(() => setTyping(null), 2500); },
      onScore: ({ id, score }) => patchMessage(id, { score }),
      onStatus: setStatus
    }).then((c) => { if (cancelled) c.close(); else { conn = c; live.current = c; } });
    return () => { cancelled = true; conn?.close(); live.current = null; clearTimeout(typingTimer.current); };
    // Signing in or out changes who the live connection speaks for, so reconnect.
  }, [slug, ready, user?.id, patchMessage]);

  // Follow the conversation, but leave people alone while they read back.
  const last = messages.at(-1);
  useEffect(() => {
    const el = list.current;
    if (!el || !last) return;
    if (atBottom.current || last.author.handle === user?.handle) el.scrollTo({ top: el.scrollHeight, behavior: last.fresh ? 'smooth' : 'auto' });
  }, [last?.id]);

  const loadOlder = async () => {
    setLoadingOlder(true);
    try {
      const r = await api.olderMessages(slug, messages[0].id);
      const el = list.current;
      const fromBottom = el.scrollHeight - el.scrollTop;
      setMessages((ms) => [...r.messages, ...ms]);
      setMore(r.messages.length >= PAGE);
      requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - fromBottom; });
    } catch (e) { notify(e.message, 'error'); } finally { setLoadingOlder(false); }
  };

  const shown = useMemo(() => messages.filter((m) => !filter || m.kind === filter), [messages, filter]);
  const counts = useMemo(() => messages.reduce((a, m) => ({ ...a, [m.kind]: (a[m.kind] || 0) + 1 }), {}), [messages]);
  const openQuestions = messages.filter((m) => m.kind === 'question' && !m.resolved && !m.hidden).slice(-3).reverse();

  const send = async (e) => {
    e.preventDefault();
    setError('');
    const text = body.trim();
    const check = screenText(text);
    if (!check.ok) return setError(check.reason);
    if (!live.current) return setError('Still connecting. Try again in a moment.');
    setSending(true);
    const r = await live.current.send(kind, text);
    setSending(false);
    if (r?.error) return setError(r.error);
    setBody('');
    setKind('note');
  };

  const onType = (v) => {
    setBody(v);
    if (Date.now() - lastTyping.current > 2000) { lastTyping.current = Date.now(); live.current?.typing(); }
  };

  if (error && !room) return <div className="page"><Empty title={error}><Link to="/rooms" className="btn btn--sm">Back to rooms</Link></Empty></div>;
  if (!room) return <div className="page"><div className="skeleton skeleton--hero" /></div>;

  return (
    <div className="page page--room">
      <div className="room">
        <aside className="room__side">
          <Link to="/rooms" className="textlink">← All rooms</Link>
          <span className={`chip chip--${room.kind}`}>{ROOM_KINDS[room.kind]}</span>
          <h1 className="room__title">{room.name}</h1>
          <p className="room__desc">{room.description}</p>
          {room.schedule && <p className="room-card__sched">Meets {room.schedule}</p>}
          <p className="room-card__meta">{room.field} · hosted by <Link to={`/u/${room.owner.handle}`}>{room.owner.name}</Link></p>

          <div className="room__panel">
            <p className="room__panel-h"><span className={`dot ${status === 'live' ? 'dot--live' : 'dot--wait'}`} /> {status === 'live' ? 'Live' : 'Reconnecting'} · {presence.members.length + presence.listeners} here</p>
            <ul className="presence">
              {presence.members.slice(0, 10).map((p) => (
                <li key={p.handle}><Avatar name={p.name} handle={p.handle} size={24} /> <Link to={`/u/${p.handle}`}>{p.name}</Link></li>
              ))}
              {presence.listeners > 0 && <li className="is-muted">+ {presence.listeners} listening</li>}
            </ul>
          </div>

          {openQuestions.length > 0 && (
            <div className="room__panel">
              <p className="room__panel-h">Open questions</p>
              {openQuestions.map((q) => <p key={q.id} className="room__q">“{q.body.slice(0, 120)}{q.body.length > 120 ? '…' : ''}” <span className="is-muted">· {q.author.name}, {timeAgo(q.createdAt)}</span></p>)}
            </div>
          )}
        </aside>

        <section className="room__chat" aria-label="Discussion">
          <div className="room__filters">
            <button className={`chip chip--btn ${!filter ? 'is-on' : ''}`} onClick={() => setFilter('')}>Everything · {messages.length}</button>
            {MESSAGE_KINDS.map((k) => counts[k] ? <button key={k} className={`chip chip--btn ${filter === k ? 'is-on' : ''}`} onClick={() => setFilter(filter === k ? '' : k)}><KindTag kind={k} small /> {counts[k]}</button> : null)}
          </div>
          <div className="room__list" ref={list} onScroll={(e) => { const el = e.currentTarget; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} data-lenis-prevent>
            {more && <button className="btn btn--sm btn--ghost room__older" onClick={loadOlder} disabled={loadingOlder}>{loadingOlder ? 'Loading…' : 'Show earlier messages'}</button>}
            {!shown.length && <Empty title="Quiet so far.">Open with a question or a claim worth testing.</Empty>}
            {shown.map((m) => <Message key={m.id} m={m} me={user?.handle} canResolve={!!user && (user.role !== 'member' || [m.author.handle, room.owner.handle].includes(user.handle))} onPatch={patchMessage} />)}
            {typing && <p className="typing"><span /><span /><span /> {typing} is writing…</p>}
          </div>

          {user ? (
            <form className="composer" onSubmit={send}>
              <div className="composer__kinds" role="radiogroup" aria-label="What kind of contribution is this?">
                {MESSAGE_KINDS.map((k) => (
                  <button type="button" key={k} role="radio" aria-checked={kind === k} title={KIND_HELP[k]} className={`kindpick kind--${k} ${kind === k ? 'is-on' : ''}`} onClick={() => setKind(k)}>{k[0].toUpperCase() + k.slice(1)}</button>
                ))}
                <span className="composer__help">{KIND_HELP[kind]}</span>
              </div>
              <div className="composer__row">
                <textarea
                  value={body}
                  onChange={(e) => onType(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }}
                  placeholder={kind === 'objection' ? 'Name the claim, then the problem with it…' : kind === 'evidence' ? 'Cite the source and what it shows…' : 'Add to the discussion…'}
                  maxLength={LIMITS.message}
                  rows={2}
                  aria-label="Your message"
                />
                <button className="btn" disabled={sending || !body.trim()}>{sending ? 'Sending…' : 'Send'}</button>
              </div>
              {error && <p className="form-error">{error}</p>}
              <p className="composer__fine">Enter to send, Shift+Enter for a new line. Use **bold**, *italics* and `code`. Mention people with @handle.</p>
            </form>
          ) : (
            <div className="composer composer--guest">
              <p>You’re listening. <Link to="/join">Join</Link> or <Link to="/signin">sign in</Link> to take part.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

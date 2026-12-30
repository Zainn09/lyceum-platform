import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { useSession } from '../lib/session.jsx';
import { FIELDS, PAPER_STAGES, LIMITS } from '../../../shared/constants.js';
import { Field, PageHead, Empty } from '../components/ui.jsx';

const DRAFT = 'lyceum-draft';
const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } };
const writeDraft = (f) => { try { if (f) localStorage.setItem(DRAFT, JSON.stringify(f)); else localStorage.removeItem(DRAFT); } catch { /* storage is off */ } };

export default function Submit() {
  const { id } = useParams();
  // Remount between "new" and "edit" so one never shows the other's text.
  return <SubmitForm key={id || 'new'} id={id} />;
}

function SubmitForm({ id }) {
  const { user, ready } = useSession();
  const nav = useNavigate();
  const [f, setF] = useState(() => ({ title: '', abstract: '', field: '', stage: 'Working draft', asks: '', link: '', ...(!id && readDraft()) }));
  const [loaded, setLoaded] = useState(!id);
  const [dirty, setDirty] = useState(false);
  useTitle(id ? 'Edit your work' : 'Share work');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setDirty(true); setF({ ...f, [k]: e.target.value }); };
  const field = f.field || user?.field || FIELDS[0];

  useEffect(() => {
    if (!id || !user) return;
    api.paper(id).then(({ paper }) => {
      if (paper.author.handle !== user.handle) return setError('You can only change your own work.');
      const { title, abstract, field: fld, stage, asks, link } = paper;
      setF({ title, abstract, field: fld, stage, asks, link });
      setLoaded(true);
    }).catch((e) => setError(e.message));
  }, [id, user?.id]);

  // Unfinished new work survives a refresh or a closed tab, on this device only.
  useEffect(() => {
    if (id || !dirty) return undefined;
    const t = setTimeout(() => writeDraft(f), 400);
    return () => clearTimeout(t);
  }, [id, dirty, f]);

  if (id && user && !loaded) return <div className="page">{error ? <Empty title={error}><Link to="/workshop" className="btn btn--sm">Back to the Workshop</Link></Empty> : <div className="skeleton skeleton--hero" />}</div>;
  if (ready && !user) return <div className="page"><Empty title="Join to share your work."><Link to="/join" className="btn btn--sm">Create an account</Link></Empty></div>;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const work = { ...f, field };
      const r = id ? await api.updatePaper(id, work) : await api.createPaper(work);
      if (!id) { setDirty(false); writeDraft(null); }
      nav(`/workshop/${r.id}`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="page page--narrow">
      <PageHead eyebrow={id ? 'Your work' : 'Share work in progress'} title={id ? <>Revise your <em>draft</em></> : <>Pre-circulate your <em>draft</em></>}>
        <p>Like a university workshop, readers see a summary and what you want from them. Link the full text if you’re ready to; never post anything you don’t have the right to share.</p>
      </PageHead>
      <form className="form" onSubmit={submit}>
        <Field label="Working title"><input className="input" value={f.title} onChange={set('title')} maxLength={LIMITS.paperTitle} required /></Field>
        <Field label="Abstract or summary" hint="What you argue, how, and what you found so far. A few short paragraphs is ideal.">
          <textarea className="input" rows={8} value={f.abstract} onChange={set('abstract')} maxLength={LIMITS.abstract} required />
        </Field>
        <div className="form__row">
          <Field label="Field"><select className="select" value={field} onChange={set('field')}>{FIELDS.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Stage"><select className="select" value={f.stage} onChange={set('stage')}>{PAPER_STAGES.map((x) => <option key={x}>{x}</option>)}</select></Field>
        </div>
        <Field label="What feedback do you want?" hint="The more specific, the better the responses. e.g. “Is my identification strategy credible?”">
          <textarea className="input" rows={3} value={f.asks} onChange={set('asks')} maxLength={LIMITS.asks} />
        </Field>
        <Field label="Link to the full draft (optional)" hint="An https link to a PDF, preprint or shared document."><input className="input" type="url" value={f.link} onChange={set('link')} placeholder="https://" /></Field>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn--lg" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Share with the Workshop'}</button>
        {!id && <p className="field__hint">Your unfinished text is kept on this device until you share it.</p>}
      </form>
    </div>
  );
}

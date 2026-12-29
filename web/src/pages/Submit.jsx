import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { FIELDS, PAPER_STAGES, LIMITS } from '../../../shared/constants.js';
import { Field, PageHead, Empty } from '../components/ui.jsx';

export default function Submit() {
  const { user, ready } = useSession();
  const nav = useNavigate();
  const [f, setF] = useState({ title: '', abstract: '', field: user?.field || FIELDS[0], stage: 'Working draft', asks: '', link: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (ready && !user) return <div className="page"><Empty title="Join to share your work."><Link to="/join" className="btn btn--sm">Create an account</Link></Empty></div>;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.createPaper(f);
      nav(`/workshop/${r.id}`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="page page--narrow">
      <PageHead eyebrow="Share work in progress" title={<>Pre-circulate your <em>draft</em></>}>
        <p>Like a university workshop, readers see a summary and what you want from them. Link the full text if you’re ready to; never post anything you don’t have the right to share.</p>
      </PageHead>
      <form className="form" onSubmit={submit}>
        <Field label="Working title"><input className="input" value={f.title} onChange={set('title')} maxLength={LIMITS.paperTitle} required /></Field>
        <Field label="Abstract or summary" hint="What you argue, how, and what you found so far. A few short paragraphs is ideal.">
          <textarea className="input" rows={8} value={f.abstract} onChange={set('abstract')} maxLength={LIMITS.abstract} required />
        </Field>
        <div className="form__row">
          <Field label="Field"><select className="select" value={f.field} onChange={set('field')}>{FIELDS.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Stage"><select className="select" value={f.stage} onChange={set('stage')}>{PAPER_STAGES.map((x) => <option key={x}>{x}</option>)}</select></Field>
        </div>
        <Field label="What feedback do you want?" hint="The more specific, the better the responses. e.g. “Is my identification strategy credible?”">
          <textarea className="input" rows={3} value={f.asks} onChange={set('asks')} maxLength={LIMITS.asks} />
        </Field>
        <Field label="Link to the full draft (optional)" hint="An https link to a PDF, preprint or shared document."><input className="input" type="url" value={f.link} onChange={set('link')} placeholder="https://" /></Field>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn--lg" disabled={busy}>{busy ? 'Sharing…' : 'Share with the Workshop'}</button>
      </form>
    </div>
  );
}

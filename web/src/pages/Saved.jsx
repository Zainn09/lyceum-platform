import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { useTitle } from '../lib/useTitle.js';
import { Empty, PageHead, SignInFirst } from '../components/ui.jsx';
import PaperRow from '../components/PaperRow.jsx';

export default function Saved() {
  const { user, ready } = useSession();
  const [papers, setPapers] = useState(null);
  const [error, setError] = useState('');
  useTitle('Reading list');
  useEffect(() => { if (user) api.saved().then((r) => setPapers(r.papers)).catch((e) => setError(e.message)); }, [user?.id]);

  if (ready && !user) return <SignInFirst what="keep a reading list" />;
  return (
    <div className="page page--narrow">
      <PageHead eyebrow="Only you can see this" title={<>Reading <em>list</em></>} />
      {error && <p className="form-error" role="alert">{error}</p>}
      {!papers && !error && <div className="skeleton skeleton--row" />}
      {papers && !papers.length && <Empty title="Nothing saved yet."><p>Press “Save for later” on any work to keep it here.</p><Link to="/workshop" className="btn btn--sm">Browse the Workshop</Link></Empty>}
      <div className="paper-list">{(papers || []).map((p) => <PaperRow key={p.id} p={p} />)}</div>
    </div>
  );
}

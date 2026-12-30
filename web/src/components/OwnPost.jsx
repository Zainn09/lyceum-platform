import { useState } from 'react';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';

/** Edit and delete buttons for the reader's own post. Deleting asks once, in place. */
export function OwnActions({ type, id, onEdit, onDeleted }) {
  const { notify } = useSession();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try {
      await api.removePost(type, id);
      onDeleted();
    } catch (e) { notify(e.message, 'error'); setBusy(false); setSure(false); }
  };
  if (sure) {
    return (
      <span className="own" role="group" aria-label="Confirm deletion">
        <span className="is-muted">Delete for good?</span>
        <button className="linkish linkish--danger" onClick={remove} disabled={busy}>{busy ? 'Deleting…' : 'Delete'}</button>
        <button className="linkish" onClick={() => setSure(false)} disabled={busy} autoFocus>Keep</button>
      </span>
    );
  }
  return (
    <span className="own">
      <button className="linkish" onClick={onEdit}>Edit</button>
      <button className="linkish" onClick={() => setSure(true)}>Delete</button>
    </span>
  );
}

export function EditBox({ type, id, body, maxLength, minLength = 1, onSaved, onCancel }) {
  const [text, setText] = useState(body);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.editPost(type, id, text.trim());
      onSaved(text.trim());
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <form className="editbox" onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={maxLength} aria-label="Edit your post" autoFocus />
      {error && <p className="form-error" role="alert">{error}</p>}
      <span className="own">
        <button className="btn btn--sm" disabled={busy || text.trim().length < minLength}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="linkish" onClick={onCancel}>Cancel</button>
      </span>
    </form>
  );
}

import { Fragment } from 'react';
import { Link } from 'react-router-dom';

export function timeAgo(ts) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// Turns plain text into React elements with a tiny, safe subset of markdown.
// Nothing is ever injected as HTML, so user text can't run scripts.
const INLINE = /((?<![\w@])@[a-zA-Z0-9_]{3,24}\b|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|https:\/\/[^\s)<>"']+)/g;

function inline(text, keyBase) {
  return text.split(INLINE).map((part, i) => {
    const key = `${keyBase}-${i}`;
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={key}>{part.slice(1, -1)}</em>;
    if (/^@[a-zA-Z0-9_]{3,24}$/.test(part)) return <Link key={key} to={`/u/${part.slice(1)}`}>{part}</Link>;
    if (part.startsWith('https://')) return <a key={key} href={part} target="_blank" rel="noopener noreferrer nofollow ugc">{part.replace(/^https:\/\//, '').slice(0, 48)}</a>;
    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function RichText({ text, className = '' }) {
  const paragraphs = String(text || '').split(/\n{2,}/);
  return (
    <div className={`rich ${className}`}>
      {paragraphs.map((p, i) => (
        <p key={i}>{p.split('\n').map((line, j) => <Fragment key={j}>{j > 0 && <br />}{inline(line, `${i}-${j}`)}</Fragment>)}</p>
      ))}
    </div>
  );
}

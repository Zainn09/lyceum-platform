import { PageHead, KindTag } from '../components/ui.jsx';

const NORMS = [
  ['Argue with claims, not people.', 'Say which sentence you disagree with and why. Personal remarks are removed.'],
  ['Read before you respond.', 'Respond to what the author asked for first. If you only read the abstract, say so.'],
  ['Tag honestly.', 'An objection dressed as a question wastes everyone’s time. Pick the tag that matches what you’re doing.'],
  ['Cite what you lean on.', 'Evidence posts name their source. Unsourced claims can be challenged and folded.'],
  ['Protect unpublished work.', 'Don’t copy, repost or claim others’ drafts. Ask the author before citing a work in progress.'],
  ['No promotion.', 'No selling essays, thesis-writing services, followers or courses.'],
  ['Disagree, then help.', 'The best objection comes with a way forward.']
];

export default function Guidelines() {
  return (
    <div className="page page--narrow">
      <PageHead eyebrow="Community norms" title={<>How we <em>argue</em> here</>}>
        <p>Lyceum works because people bring their best thinking and their best manners. These norms are short on purpose.</p>
      </PageHead>
      <ol className="norms">
        {NORMS.map(([h, b], i) => (
          <li key={h}><span className="norms__n">{String(i + 1).padStart(2, '0')}</span><div><h2>{h}</h2><p>{b}</p></div></li>
        ))}
      </ol>
      <div className="gap-box">
        <p className="eyebrow">The five moves</p>
        <div className="moves">
          <p><KindTag kind="question" /> Something you want answered.</p>
          <p><KindTag kind="objection" /> A problem with a specific claim.</p>
          <p><KindTag kind="evidence" /> A source, result or data point.</p>
          <p><KindTag kind="suggestion" /> A way to improve or test the work.</p>
          <p><KindTag kind="praise" /> What works, said specifically.</p>
        </div>
      </div>
      <div className="gap-box">
        <p className="eyebrow">How moderation works</p>
        <p>Posts voted to −3 or below fold away but stay readable. A post reported by three different members is hidden until a moderator reviews it. An automatic filter blocks obvious abuse and spam before it’s posted. Repeated or serious breaches lead to a ban.</p>
      </div>
    </div>
  );
}

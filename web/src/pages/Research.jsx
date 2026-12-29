import { Link } from 'react-router-dom';
import { PageHead } from '../components/ui.jsx';
import AnimatedContent from '../components/reactbits/AnimatedContent.jsx';
import SpotlightCard from '../components/reactbits/SpotlightCard.jsx';

const FINDINGS = [
  {
    name: 'alphaXiv',
    what: 'Comments attached to sections of arXiv papers. Started as a Stanford class project and opened to the public in December 2023.',
    learned: [
      'Its first year brought about 5,000 comments, mostly in CS and physics; over half were clarification or research-extension questions.',
      'Named comments kept the tone technical and calm, compared with anonymous sites.',
      'Limiting it to verified academics cut participation too much, so it opened to everyone.',
      'Posts voted below −3 are folded but still viewable; very few needed deleting.'
    ],
    take: 'Named identity, open sign-up, vote-folding at −3.',
    source: 'https://alphaxiv.org/blog/one-year'
  },
  {
    name: 'PubPeer',
    what: 'Anonymous post-publication comments, best known for spotting problems in published figures.',
    learned: ['Anonymity lets junior researchers raise real problems safely.', 'It also makes threads heated and adversarial, which puts many people off.'],
    take: 'Objections are first-class, but they come with a name and a norm of arguing with claims, not people.'
  },
  {
    name: 'ResearchGate and Academia.edu',
    what: 'Profile-first academic social networks.',
    learned: [
      'In Nature’s survey, just under half of respondents visited ResearchGate regularly, but its most popular use was keeping a profile, not discussing.',
      'Only 15% commented on research there, against 40% on Twitter.',
      'Automated invitation emails and auto-made profiles drew strong complaints.'
    ],
    take: 'No vanity metrics, no automated invites. Reputation comes from reading other people’s work.',
    source: 'https://www.nature.com/news/onlinecollaboration-scientistsand-the-social-network-1.15711'
  },
  {
    name: 'OpenReview',
    what: 'Open peer review for conference submissions.',
    learned: ['Structured, rigorous and public.', 'Built for finished submissions on a deadline, not for early drafts or open conversation.'],
    take: 'Structure without the deadline: every response is tagged by what it does.'
  },
  {
    name: 'University research workshops',
    what: 'Recurring groups like those at the Stanford Humanities Center, where graduate students serve as co-chairs, presenters and discussants.',
    learned: [
      'Dissertations first presented as works in progress often become published books and articles.',
      'They cut across fields and periods, and some groups have met for over ten years.',
      'They are open only to the campus that hosts them.'
    ],
    take: 'The core format: pre-circulated work in progress, a clear ask, named readers, and recurring rooms.',
    source: 'https://shc.stanford.edu/stanford-humanities-center/workshops/research-workshops'
  }
];

export default function Research() {
  return (
    <div className="page page--narrow">
      <PageHead eyebrow="Research notes" title={<>Why Lyceum <em>looks like this</em></>}>
        <p>Before building, we looked at how researchers already discuss work online and on campus. Each design choice traces back to something that worked, or didn’t, elsewhere.</p>
      </PageHead>

      <div className="gap-box">
        <p className="eyebrow">The gap</p>
        <p className="gap-box__text">There are places to <em>publish</em>, places to <em>review</em> and places to <em>be seen</em>. There is no open place to do what a good graduate workshop does: read someone’s unfinished work closely, push on it, and help it get better.</p>
      </div>

      <div className="findings">
        {FINDINGS.map((f, i) => (
          <AnimatedContent key={f.name} distance={40} delay={i * 0.04}>
            <SpotlightCard className="finding" spotlightColor="rgba(167,155,255,0.14)" theme="dark">
              <h2 className="finding__name">{f.name}</h2>
              <p className="finding__what">{f.what}</p>
              <ul className="finding__list">{f.learned.map((l) => <li key={l}>{l}</li>)}</ul>
              <p className="finding__take"><span>What Lyceum takes</span>{f.take}</p>
              {f.source && <a className="textlink textlink--sm" href={f.source} target="_blank" rel="noopener noreferrer">Source ↗</a>}
            </SpotlightCard>
          </AnimatedContent>
        ))}
      </div>

      <div className="gap-box">
        <p className="eyebrow">Design principles that came out of this</p>
        <ol className="principles">
          <li><strong>Open to read, named to speak.</strong> Anyone can listen; contributors use a real name or a consistent handle.</li>
          <li><strong>Every move is tagged.</strong> Question, Objection, Evidence, Suggestion, Praise: the reader knows what each reply is for.</li>
          <li><strong>Reward reading.</strong> Reputation grows when you respond carefully to someone else’s work.</li>
          <li><strong>Credentials are optional.</strong> A university email earns a badge, but arguments stand on their own.</li>
          <li><strong>Moderation is mostly the community.</strong> Votes fold weak posts; three reports hide a post for review; filters catch obvious abuse.</li>
        </ol>
        <Link to="/rooms" className="btn">See it in a live room</Link>
      </div>
    </div>
  );
}

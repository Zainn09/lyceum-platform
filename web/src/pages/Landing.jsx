import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Aurora from '../components/reactbits/Aurora.jsx';
import SplitText from '../components/reactbits/SplitText.jsx';
import ShinyText from '../components/reactbits/ShinyText.jsx';
import RotatingText from '../components/reactbits/RotatingText.jsx';
import StarBorder from '../components/reactbits/StarBorder.jsx';
import Magnet from '../components/reactbits/Magnet.jsx';
import CountUp from '../components/reactbits/CountUp.jsx';
import ScrollReveal from '../components/reactbits/ScrollReveal.jsx';
import SpotlightCard from '../components/reactbits/SpotlightCard.jsx';
import DotGrid from '../components/reactbits/DotGrid.jsx';
import DecryptedText from '../components/reactbits/DecryptedText.jsx';
import AnimatedContent from '../components/reactbits/AnimatedContent.jsx';
import { KindTag, Avatar } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { timeAgo } from '../lib/format.jsx';
import { ROOM_KINDS } from '../../../shared/constants.js';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STEPS = [
  { n: '01', title: 'Share the work in progress', body: 'A proposal, a thesis chapter, a half-built proof. Lyceum is for the draft stage, when feedback can still change the work.' },
  { n: '02', title: 'Say what you need', body: 'Ask for a methods check, a second field\u2019s view, or two named discussants. Readers know exactly how to help.' },
  { n: '03', title: 'Readers respond in tagged moves', body: 'Every reply is a Question, Objection, Evidence, Suggestion or Praise. A thread reads like a seminar, not a comment section.' },
  { n: '04', title: 'Argue it out live, revise in public', body: 'Take the hardest objection into a live room. The best drafts become better papers, with the conversation that shaped them.' }
];

const FEATURES = [
  { title: 'Live discussion rooms', body: 'Open rooms, scheduled seminars and reading groups, with real-time presence. Listen without an account; speak when you\u2019re ready.', tag: 'Realtime', color: 'rgba(167,155,255,0.22)' },
  { title: 'The Workshop', body: 'Pre-circulate a draft, the way university workshops do, and get structured responses from people outside your department.', tag: 'Async', color: 'rgba(231,194,125,0.22)' },
  { title: 'Arguments with structure', body: 'Tagged contributions make it obvious what kind of help each reply offers, and what still needs an answer.', tag: 'Format', color: 'rgba(94,214,190,0.2)' },
  { title: 'Reputation you earn by reading', body: 'You gain standing by responding carefully to other people\u2019s work, not by posting your own.', tag: 'Incentives', color: 'rgba(242,128,110,0.2)' },
  { title: 'Credentials optional', body: 'Confirm a university email for a badge if you like. Arguments are judged on their merits either way.', tag: 'Open', color: 'rgba(167,155,255,0.2)' },
  { title: 'Safe by design', body: 'Abuse filters, community votes that fold away low-quality posts, and reports that hide a post for review.', tag: 'Moderation', color: 'rgba(94,214,190,0.2)' }
];

function Hero() {
  return (
    <section className="hero">
      <div className="hero__bg" aria-hidden="true">
        <Aurora colorStops={['#3B2A8C', '#C99A4B', '#2D6F7A']} amplitude={1.1} blend={0.55} speed={0.6} glow={0.5} layers={2} opacity={0.85} />
      </div>
      <div className="hero__veil" aria-hidden="true" />
      <div className="hero__inner">
        <p className="eyebrow eyebrow--pill"><ShinyText text="The open graduate seminar" speed={3} color="#b9b2a4" shineColor="#fff6e3" /></p>
        <SplitText tag="h1" className="hero__title" text="Where serious ideas meet serious readers." splitType="words" effect="blur" delay={70} duration={1.1} textAlign="left" trigger="load" />
        <div className="hero__rotator">
          <span>A live seminar for</span>
          <RotatingText
            texts={['economists', 'philosophers', 'physicists', 'immunologists', 'historians', 'mathematicians', 'anyone thinking hard']}
            mainClassName="hero__rot"
            splitBy="characters"
            staggerDuration={0.02}
            rotationInterval={2200}
            effect="slide"
          />
        </div>
        <p className="hero__lede">Bring a thesis chapter, a proposal or a stubborn question. Get the kind of careful, cross-disciplinary feedback that usually only happens in a university workshop room, open to anyone willing to argue in good faith.</p>
        <div className="hero__cta">
          <Magnet padding={60} magnetStrength={4}>
            <StarBorder as={Link} to="/rooms" className="cta-star" color="#E7C27D" duration={5} thickness={1} radius={999}>Enter a live room</StarBorder>
          </Magnet>
          <Link to="/workshop" className="btn btn--ghost btn--lg">Read the Workshop</Link>
        </div>
      </div>
      <div className="hero__scroll" aria-hidden="true"><span /></div>
    </section>
  );
}

function Ticker({ rooms }) {
  const track = useRef(null);
  useGSAP(() => {
    if (!track.current || !rooms.length) return;
    const w = track.current.scrollWidth / 2;
    gsap.fromTo(track.current, { x: 0 }, { x: -w, duration: 40, ease: 'none', repeat: -1 });
  }, { dependencies: [rooms.length] });
  if (!rooms.length) return null;
  const items = [...rooms, ...rooms];
  return (
    <div className="ticker" aria-label="Rooms active now">
      <div className="ticker__track" ref={track}>
        {items.map((r, i) => (
          <Link key={i} to={`/rooms/${r.slug}`} className="ticker__item">
            <span className="dot dot--live" /> {r.name} <span className="ticker__meta">{r.online} here</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Stats({ stats }) {
  const cells = [
    ['members', 'Members'],
    ['rooms', 'Live rooms'],
    ['papers', 'Works in progress'],
    ['contributions', 'Contributions']
  ];
  return (
    <section className="stats">
      {cells.map(([k, label]) => (
        <div className="stat" key={k}>
          <span className="stat__num">{stats ? <CountUp to={stats[k]} separator="," duration={2.2} /> : '\u2014'}</span>
          <span className="stat__label">{label}</span>
        </div>
      ))}
    </section>
  );
}

function Manifesto() {
  return (
    <section className="manifesto">
      <p className="eyebrow">The problem</p>
      <ScrollReveal baseOpacity={0.08} enableBlur baseRotation={2} blurStrength={6} textClassName="manifesto__text">
        Academic networks are built for profiles, citations and download counts. The part of research that matters most happens between drafts: the question that reframes a chapter, the objection that saves a defence. Lyceum is built for that part.
      </ScrollReveal>
    </section>
  );
}

function Steps() {
  const wrap = useRef(null);
  const rail = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const distance = () => rail.current.scrollWidth - window.innerWidth + 96;
      gsap.to(rail.current, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: { trigger: wrap.current, start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 0.8, invalidateOnRefresh: true }
      });
    });
    return () => mm.revert();
  }, { scope: wrap });
  return (
    <section className="steps" ref={wrap}>
      <div className="steps__head">
        <p className="eyebrow">How a session works</p>
        <h2 className="h2">The workshop format, <em>opened up.</em></h2>
      </div>
      <div className="steps__rail" ref={rail}>
        {STEPS.map((s) => (
          <article className="step" key={s.n}>
            <span className="step__n">{s.n}</span>
            <h3 className="step__title">{s.title}</h3>
            <p className="step__body">{s.body}</p>
          </article>
        ))}
        <article className="step step--example">
          <p className="eyebrow">What a reply looks like</p>
          <div className="mini-thread">
            <div className="mini"><KindTag kind="objection" small /><p>Section 3 treats two intervention methods as one. Your argument leans on the difference.</p></div>
            <div className="mini mini--reply"><KindTag kind="question" small /><p>Which assumption breaks first if I separate them?</p></div>
            <div className="mini mini--reply2"><KindTag kind="evidence" small /><p>Patching results in Figure 4 already answer half of this.</p></div>
          </div>
        </article>
      </div>
    </section>
  );
}

function Features() {
  return (
    <section className="features">
      <div className="section-head">
        <p className="eyebrow">What’s inside</p>
        <h2 className="h2">Built for depth, <em>not</em> for engagement.</h2>
      </div>
      <div className="features__grid">
        {FEATURES.map((f, i) => (
          <AnimatedContent key={f.title} distance={50} delay={i * 0.06} duration={0.9}>
            <SpotlightCard className="feature" spotlightColor={f.color} theme="dark">
              <span className="feature__tag">{f.tag}</span>
              <h3 className="feature__title">{f.title}</h3>
              <p className="feature__body">{f.body}</p>
            </SpotlightCard>
          </AnimatedContent>
        ))}
      </div>
    </section>
  );
}

function Learned() {
  const rows = [
    ['alphaXiv', 'Named comments on arXiv papers stayed civil and technical.', 'Comments are tied to one paper; no live discussion, mostly CS and physics.'],
    ['PubPeer', 'Anonymity lets junior people raise real problems.', 'Anonymity also makes threads heated and adversarial.'],
    ['ResearchGate', 'Huge reach and easy profiles.', 'Built around metrics; few people comment, and the emails feel like spam.'],
    ['OpenReview', 'Rigorous, structured review.', 'Only for formal conference submissions, not early drafts.'],
    ['University workshops', 'Pre-circulated drafts, named discussants, real progress.', 'Closed to the campus that hosts them.']
  ];
  return (
    <section className="learned">
      <div className="section-head">
        <p className="eyebrow">We studied what exists</p>
        <h2 className="h2">Lyceum keeps what works, <em>and drops the rest.</em></h2>
      </div>
      <div className="learned__table" role="table">
        <div className="learned__row learned__row--head" role="row"><span role="columnheader">Platform</span><span role="columnheader">What works</span><span role="columnheader">What falls short</span></div>
        {rows.map(([name, good, bad], i) => (
          <AnimatedContent key={name} distance={30} delay={i * 0.05}>
            <div className="learned__row" role="row">
              <span className="learned__name" role="cell"><DecryptedText text={name} animateOn="view" speed={40} maxIterations={12} sequential revealDirection="start" /></span>
              <span role="cell">{good}</span>
              <span role="cell" className="is-muted">{bad}</span>
            </div>
          </AnimatedContent>
        ))}
      </div>
      <Link to="/research" className="textlink">Read the full research notes →</Link>
    </section>
  );
}

function LiveNow({ rooms, activity }) {
  return (
    <section className="livenow">
      <div className="section-head section-head--row">
        <div>
          <p className="eyebrow"><span className="dot dot--live" /> Happening now</p>
          <h2 className="h2">Pull up a chair.</h2>
        </div>
        <Link to="/rooms" className="btn btn--ghost">All rooms</Link>
      </div>
      <div className="livenow__grid">
        <div className="livenow__rooms">
          {rooms.slice(0, 4).map((r) => (
            <Link key={r.slug} to={`/rooms/${r.slug}`} className="room-card">
              <div className="room-card__top"><span className="chip">{ROOM_KINDS[r.kind]}</span><span className="room-card__online"><span className="dot dot--live" /> {r.online}</span></div>
              <h3 className="room-card__name">{r.name}</h3>
              <p className="room-card__desc">{r.description}</p>
              <p className="room-card__meta">{r.field} · active {timeAgo(r.lastActivity)}</p>
            </Link>
          ))}
        </div>
        <div className="livenow__feed" aria-label="Latest contributions">
          {activity.slice(0, 6).map((a) => (
            <Link key={`${a.type}${a.id}`} to={a.type === 'message' ? `/rooms/${a.ref.id}` : `/workshop/${a.ref.id}`} className="feed-item">
              <Avatar name={a.author.name} handle={a.author.handle} size={30} />
              <div>
                <p className="feed-item__head"><strong>{a.author.name}</strong> <KindTag kind={a.kind} small /> <span className="is-muted">in {a.ref.title}</span></p>
                <p className="feed-item__body">{a.body}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="final">
      <div className="final__bg" aria-hidden="true">
        <DotGrid dotSize={3} gap={22} baseColor="#24222c" activeColor="#E7C27D" proximity={130} shockRadius={240} shockStrength={4} />
      </div>
      <div className="final__inner">
        <h2 className="final__title">Your draft deserves <em>better readers</em> than your inbox.</h2>
        <div className="hero__cta hero__cta--center">
          <Magnet padding={70} magnetStrength={3}>
            <Link to="/join" className="btn btn--lg">Create a free account</Link>
          </Magnet>
          <Link to="/rooms" className="btn btn--ghost btn--lg">Just listen first</Link>
        </div>
      </div>
    </section>
  );
}

export default function Landing() {
  const [rooms, setRooms] = useState([]);
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  useEffect(() => {
    api.rooms().then((r) => setRooms(r.rooms)).catch(() => {});
    api.stats().then(setStats).catch(() => {});
    api.activity().then((r) => setActivity(r.items)).catch(() => {});
  }, []);
  useEffect(() => { const t = setTimeout(() => ScrollTrigger.refresh(), 400); return () => clearTimeout(t); }, [rooms.length, activity.length]);

  return (
    <div className="landing">
      <Hero />
      <Ticker rooms={rooms} />
      <Stats stats={stats} />
      <Manifesto />
      <Steps />
      <Features />
      <Learned />
      <LiveNow rooms={rooms} activity={activity} />
      <FinalCta />
    </div>
  );
}

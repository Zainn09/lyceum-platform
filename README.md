# Lyceum

**The open graduate seminar.** Lyceum is a public platform where people discuss research the way the best university workshops do: share a draft, a proposal or a thesis chapter, say what feedback you need, and get careful, tagged responses from readers in other fields. Live rooms host open discussion, scheduled seminars and reading groups.

Anyone can read and listen. Members (free account) can post.

## What's inside

| Area | What it does |
| --- | --- |
| **Live rooms** | Real-time discussion (Socket.IO) with presence, typing indicators and three formats: open room, seminar, reading group. Every post is tagged as Note, Question, Objection, Evidence or Suggestion, and the room can be filtered by tag. Open questions are pinned in the sidebar. |
| **Workshop** | Pre-circulate work in progress (Idea, Proposal, Working draft, Thesis chapter, Preprint) with an abstract, an optional https link and "what feedback I want". Readers answer with tagged, threaded responses (Question, Objection, Evidence, Suggestion, Praise). |
| **Notifications** | A badge and an inbox for responses to your work, replies, and posts that mention your @handle. |
| **Search and reading list** | Search work, rooms and people in one place. Save work to a private reading list. |
| **Your own posts** | Edit or delete messages, responses and shared work. Mark a question answered. Unfinished drafts are kept on your device. |
| **Account** | Password reset by email, password change, and signing out everywhere. |
| **Reputation** | Earned by responding to other people's work (+2 each) and by votes on your posts. No follower counts or download metrics. |
| **Verified academic badge** | Optional. Registering with a university email (`.edu`, `.ac.xx`, `.edu.xx`) sends a one-time confirmation link. |
| **Moderation** | Abuse and spam filter on every post, votes fold posts at −3 (still viewable), three distinct reports hide a post until a moderator reviews it, a moderation page for reviewing reports, admins who can appoint moderators and ban accounts, audit log. The first real account becomes admin. |
| **Research notes and norms** | `/research` explains which existing platforms we learned from; `/guidelines` sets the community norms. Full notes: [RESEARCH.md](RESEARCH.md). |

### Design and motion

- **React Bits** components (official source, in `web/src/components/reactbits/`): Aurora, SplitText, ShinyText, RotatingText, StarBorder, Magnet, CountUp, ScrollReveal, SpotlightCard, DotGrid, DecryptedText, AnimatedContent, BlurText, Particles, GradientText, ClickSpark.
- **Lenis** smooth scrolling, driven by **GSAP**'s ticker so ScrollTrigger stays in sync (`web/src/components/SmoothScroll.jsx`).
- **GSAP** ScrollTrigger for the pinned horizontal "How a session works" section, the live-room ticker and message entrances.
- Type: Instrument Serif (display), Inter (text), JetBrains Mono (labels), bundled locally. Motion respects `prefers-reduced-motion`.

## Security

- Passwords hashed with bcrypt (cost 12); at least 10 characters; login takes the same time whether or not the email exists.
- Sessions are random 256-bit tokens; only their SHA-256 hash is stored. Cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production. Changing or resetting a password ends the other sessions. Reset links work once, for an hour, and are stored only as a hash.
- CSRF: every write from a signed-in browser must send the per-session token in `X-CSRF-Token`; writes from other origins are refused.
- Helmet security headers with a strict Content Security Policy (no inline scripts, no framing), HSTS in production.
- Rate limits on sign-in/registration, on all writes, on the whole API, and on live chat messages per user.
- All input validated with Zod; request bodies capped at 24 KB; user text is stored and rendered as plain text (a small safe markdown subset is turned into React elements, never HTML), so posts can't run scripts. Links must be https and open with `rel="noopener noreferrer nofollow ugc"`.
- Socket connections check origin and session; bans take effect on open sockets.
- Same error for "handle taken" and "email taken", so the sign-up form can't be used to find out who has an account.

## Run it locally

Requires Node.js 22.13 or newer (it uses Node's built-in SQLite).

```bash
npm run install:all
npm run build          # builds the web app into web/dist
npm start              # http://localhost:8080 (API + web app)
```

For development with hot reload, run `npm run dev:server` and `npm run dev:web` in two terminals and open http://localhost:5173 (Vite proxies the API and sockets to port 8080).

Tests (GitHub Actions runs all of them on every push):

```bash
npm test               # API, security, account and live-room tests
npm install && npm run build && npm run e2e   # full browser flows in Chrome, on temporary in-memory databases
```

## Deploy

**Docker (any VPS, e.g. Hetzner, DigitalOcean, a local server):**

```bash
cp .env.example .env     # set PUBLIC_URL to your https address
docker compose up -d --build
```

Put Caddy or Nginx in front for https, then set `SECURE_COOKIES=1`. The database lives in the `lyceum-data` volume; back up `/data/lyceum.db`.

**Render or Railway:** create a web service from this repo using the Dockerfile, add a persistent disk mounted at `/data`, and set `PUBLIC_URL`, `SECURE_COOKIES=1`, `TRUST_PROXY=1`.

Before going public:

1. Set `SEED=0` if you don't want the sample rooms and papers (all sample people are fictional).
2. Connect real email: set `SMTP_URL` and `MAIL_FROM` (see `.env.example`). Without them, password resets and academic confirmation links are not delivered in production.
3. Register your own account first: the first real account becomes the admin.
4. Add a privacy policy and terms page that suit where you operate.

**Scaling past one server:** SQLite with WAL comfortably handles a busy single instance. For several instances, move to Postgres (the SQL is standard; queries are in `server/src/routes/`) and add `@socket.io/redis-adapter` in `server/src/realtime.js` so rooms span processes.

## Demo build

`npm run build:demo` produces `web/dist-demo/index.html`, one self-contained file with an in-browser stand-in for the server and simulated colleagues who reply in live rooms. It's for previews only: accounts and posts stay in that browser.

## Project layout

```
shared/       constants, moderation rules and sample content used by both sides
server/       Express API, Socket.IO live rooms, SQLite schema, tests
web/          React app (Vite), React Bits components, pages, styles
e2e/          browser flows: posting and replies, plus editing, notifications, moderation and phones
```

React Bits components are by David Haz, MIT + Commons Clause licence (see `web/src/components/reactbits/README.md`).

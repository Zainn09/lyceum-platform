import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useSession } from '../lib/session.jsx';
import { Avatar } from './ui.jsx';
import { DEMO } from '../lib/api.js';

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Lyceum home">
      <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
        <path d="M4 27h24M6 24h20M8 11v13M13 11v13M19 11v13M24 11v13M4 11h24L16 4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      <span>Lyceum</span>
    </Link>
  );
}

const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

function AccountMenu({ user, signOut }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const button = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { setOpen(false); button.current.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div className="account" ref={box}>
      <button className="nav__me" ref={button} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Your account"><Avatar name={user.name} handle={user.handle} size={32} /></button>
      {open && (
        <div className="account__menu" onClick={() => setOpen(false)}>
          <p className="account__who">{user.name}<span className="is-muted">@{user.handle}</span></p>
          <Link to={`/u/${user.handle}`}>Profile</Link>
          <Link to="/submit">Share work</Link>
          <Link to="/saved">Reading list</Link>
          <Link to="/settings">Settings</Link>
          {user.role !== 'member' && <Link to="/moderation">Moderation</Link>}
          <button onClick={signOut}>Sign out</button>
        </div>
      )}
    </div>
  );
}

export default function Nav() {
  const { user, signOut, unread } = useSession();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const links = [
    ['/rooms', 'Rooms'],
    ['/workshop', 'Workshop'],
    ['/research', 'Why Lyceum'],
    ['/guidelines', 'Norms']
  ];

  return (
    <header className={`nav ${scrolled ? 'nav--solid' : ''}`}>
      {DEMO && <div className="demo-bar">Demo preview: everything you post stays in this browser.</div>}
      <div className="nav__inner">
        <Logo />
        <nav className={`nav__links ${open ? 'is-open' : ''}`} onClick={() => setOpen(false)}>
          {links.map(([to, label]) => <NavLink key={to} to={to} className="nav__link">{label}</NavLink>)}
        </nav>
        <div className="nav__actions">
          <Link to="/search" className="nav__icon" aria-label="Search"><Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" /></Link>
          {user ? (
            <>
              <Link to="/submit" className="btn btn--sm btn--ghost">Share work</Link>
              <Link to="/notifications" className="nav__icon" aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}>
                <Icon d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20h4" />
                {unread > 0 && <span className="nav__count" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
              </Link>
              <AccountMenu user={user} signOut={signOut} />
            </>
          ) : (
            <>
              <Link to="/signin" className="nav__link">Sign in</Link>
              <Link to="/join" className="btn btn--sm">Join</Link>
            </>
          )}
          <button className="nav__burger" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}><span /><span /></button>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div>
          <Logo />
          <p className="footer__tag">An open seminar for people who think for a living, or would like to.</p>
        </div>
        <div className="footer__cols">
          <div><p className="footer__h">Take part</p><Link to="/rooms">Live rooms</Link><Link to="/workshop">Workshop</Link><Link to="/submit">Share a draft</Link></div>
          <div><p className="footer__h">Lyceum</p><Link to="/research">Why Lyceum</Link><Link to="/guidelines">Community norms</Link><Link to="/join">Create an account</Link></div>
        </div>
      </div>
      <p className="footer__fine">Lyceum is independent and not affiliated with any university. Sample members and papers shown are fictional.</p>
    </footer>
  );
}

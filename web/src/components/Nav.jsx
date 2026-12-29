import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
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

export default function Nav() {
  const { user, signOut } = useSession();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();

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
          {user ? (
            <>
              <Link to="/submit" className="btn btn--sm btn--ghost">Share work</Link>
              <button className="nav__me" onClick={() => nav(`/u/${user.handle}`)} title="Your profile"><Avatar name={user.name} handle={user.handle} size={32} /></button>
              <button className="linkish" onClick={signOut}>Sign out</button>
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

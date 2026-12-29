import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Nav, { Footer } from './components/Nav.jsx';
import SmoothScroll from './components/SmoothScroll.jsx';
import ClickSpark from './components/reactbits/ClickSpark.jsx';
import { useSession } from './lib/session.jsx';
import Landing from './pages/Landing.jsx';

const Rooms = lazy(() => import('./pages/Rooms.jsx'));
const Room = lazy(() => import('./pages/Room.jsx'));
const NewRoom = lazy(() => import('./pages/NewRoom.jsx'));
const Workshop = lazy(() => import('./pages/Workshop.jsx'));
const Paper = lazy(() => import('./pages/Paper.jsx'));
const Submit = lazy(() => import('./pages/Submit.jsx'));
const Auth = lazy(() => import('./pages/Auth.jsx'));
const Forgot = lazy(() => import('./pages/Reset.jsx').then((m) => ({ default: m.Forgot })));
const Reset = lazy(() => import('./pages/Reset.jsx').then((m) => ({ default: m.Reset })));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Research = lazy(() => import('./pages/Research.jsx'));
const Guidelines = lazy(() => import('./pages/Guidelines.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

function Toast() {
  const { toast } = useSession();
  if (!toast) return null;
  return <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">{toast.text}</div>;
}

export default function App() {
  return (
    <ClickSpark sparkColor={['#E7C27D', '#A79BFF']} sparkSize={9} sparkRadius={22} sparkCount={7} duration={420}>
      <SmoothScroll />
      <Nav />
      <main className="main">
        <Suspense fallback={<div className="loading">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/rooms" element={<Rooms />} />
            <Route path="/rooms/new" element={<NewRoom />} />
            <Route path="/rooms/:slug" element={<Room />} />
            <Route path="/workshop" element={<Workshop />} />
            <Route path="/workshop/:id" element={<Paper />} />
            <Route path="/submit" element={<Submit />} />
            <Route path="/signin" element={<Auth mode="signin" />} />
            <Route path="/join" element={<Auth mode="join" />} />
            <Route path="/forgot" element={<Forgot />} />
            <Route path="/reset" element={<Reset />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/u/:handle" element={<Profile />} />
            <Route path="/research" element={<Research />} />
            <Route path="/guidelines" element={<Guidelines />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <Toast />
    </ClickSpark>
  );
}

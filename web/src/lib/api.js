import { io } from 'socket.io-client';

export const DEMO = import.meta.env.VITE_DEMO === '1';

let csrf = null;
export const setCsrf = (t) => { csrf = t; };

let demo = null;
const getDemo = async () => (demo ||= (await import('./demo.js')).createDemo());

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function request(method, path, body) {
  if (DEMO) {
    const d = await getDemo();
    const res = await d.handle(method, path, body);
    if (res.body?.csrf) csrf = res.body.csrf;
    if (res.status >= 400) throw new ApiError(res.status, res.body?.error || 'Something went wrong.');
    return res.body;
  }
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { ...(body && { 'content-type': 'application/json' }), ...(csrf && method !== 'GET' && { 'x-csrf-token': csrf }) },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (json.csrf) csrf = json.csrf;
  if (!res.ok) throw new ApiError(res.status, json.error || 'Something went wrong.');
  return json;
}

export const api = {
  me: () => request('GET', '/api/auth/me'),
  register: (d) => request('POST', '/api/auth/register', d),
  login: (d) => request('POST', '/api/auth/login', d),
  logout: () => request('POST', '/api/auth/logout'),
  updateMe: (d) => request('PATCH', '/api/auth/me', d),
  stats: () => request('GET', '/api/stats'),
  activity: () => request('GET', '/api/activity'),
  rooms: (field) => request('GET', `/api/rooms${field ? `?field=${encodeURIComponent(field)}` : ''}`),
  room: (slug) => request('GET', `/api/rooms/${encodeURIComponent(slug)}`),
  olderMessages: (slug, before) => request('GET', `/api/rooms/${encodeURIComponent(slug)}/messages?before=${before}`),
  createRoom: (d) => request('POST', '/api/rooms', d),
  papers: (q = {}) => request('GET', `/api/papers?${new URLSearchParams(Object.entries(q).filter(([, v]) => v))}`),
  paper: (id) => request('GET', `/api/papers/${Number(id)}`),
  createPaper: (d) => request('POST', '/api/papers', d),
  respond: (id, d) => request('POST', `/api/papers/${Number(id)}/responses`, d),
  vote: (type, id, value) => request('POST', '/api/vote', { type, id, value }),
  report: (type, id, reason) => request('POST', '/api/report', { type, id, reason }),
  user: (handle) => request('GET', `/api/users/${encodeURIComponent(handle)}`),
  modReports: () => request('GET', '/api/mod/reports'),
  modHide: (type, id, hidden) => request('POST', '/api/mod/hide', { type, id, hidden })
};

/**
 * Live connection to one room. Same interface in demo mode, where the
 * "other people" in the room are simulated in the browser.
 */
export async function connectRoom(slug, handlers) {
  if (DEMO) return (await getDemo()).connectRoom(slug, handlers);
  const socket = io({ path: '/socket.io', transports: ['websocket', 'polling'], withCredentials: true });
  socket.on('connect', () => socket.emit('join', slug));
  socket.on('message', (m) => handlers.onMessage?.(m));
  socket.on('presence', (p) => p.slug === slug && handlers.onPresence?.(p));
  socket.on('typing', (t) => t.slug === slug && handlers.onTyping?.(t));
  socket.on('score', (s) => handlers.onScore?.(s));
  socket.on('connect_error', () => handlers.onStatus?.('reconnecting'));
  socket.on('connect', () => handlers.onStatus?.('live'));
  socket.on('disconnect', () => handlers.onStatus?.('reconnecting'));
  return {
    send: (kind, body) => new Promise((resolve) => socket.emit('message', { slug, kind, body }, resolve)),
    typing: () => socket.emit('typing', slug),
    close: () => socket.close()
  };
}

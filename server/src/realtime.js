import { Server } from 'socket.io';
import { parse as parseCookie } from './cookie.js';
import { SESSION_COOKIE, sessionFromToken } from './auth.js';
import { messageSchema, postMessage } from './routes/rooms.js';
import { makeRateGate } from './util.js';

/**
 * Live rooms. Anyone may listen (rooms are public); only signed-in members may
 * speak. For more than one server process, add the Redis adapter
 * (@socket.io/redis-adapter) so rooms span processes.
 */
export function attachRealtime({ server, db, config }) {
  const io = new Server(server, {
    path: '/socket.io',
    serveClient: false,
    maxHttpBufferSize: 16 * 1024,
    cors: { origin: config.allowedOrigins, credentials: true }
  });

  const gate = makeRateGate({ perMinute: 20, burst: 6 });
  // room slug -> Map(socketId -> { handle, name })
  const present = new Map();

  const roster = (slug) => {
    const seen = new Map();
    let listeners = 0;
    for (const p of (present.get(slug) || new Map()).values()) {
      if (p.handle) seen.set(p.handle, p);
      else listeners += 1;
    }
    return { members: [...seen.values()], listeners };
  };
  const presence = (slug) => {
    const r = roster(slug);
    return r.members.length + r.listeners;
  };
  const emitPresence = (slug) => io.to(`room:${slug}`).emit('presence', { slug, ...roster(slug) });

  io.use((socket, next) => {
    const origin = socket.handshake.headers.origin;
    if (origin && !config.allowedOrigins.includes(origin)) return next(new Error('origin not allowed'));
    const cookies = parseCookie(socket.handshake.headers.cookie || '');
    const s = sessionFromToken(db, cookies[SESSION_COOKIE]);
    socket.data.user = s?.user || null;
    next();
  });

  io.on('connection', (socket) => {
    const joined = new Set();

    socket.on('join', (slug, ack) => {
      if (typeof slug !== 'string' || slug.length > 64) return;
      const room = db.prepare('SELECT id, slug FROM rooms WHERE slug = ?').get(slug);
      if (!room) return typeof ack === 'function' && ack({ error: 'Room not found.' });
      if (joined.size >= 5) return typeof ack === 'function' && ack({ error: 'You can follow up to 5 rooms at once.' });
      socket.join(`room:${slug}`);
      joined.add(slug);
      if (!present.has(slug)) present.set(slug, new Map());
      const u = socket.data.user;
      present.get(slug).set(socket.id, u ? { handle: u.handle, name: u.name, field: u.field } : {});
      emitPresence(slug);
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('leave', (slug) => {
      if (!joined.has(slug)) return;
      socket.leave(`room:${slug}`);
      joined.delete(slug);
      present.get(slug)?.delete(socket.id);
      emitPresence(slug);
    });

    socket.on('typing', (slug) => {
      const u = socket.data.user;
      if (!u || !joined.has(slug)) return;
      socket.to(`room:${slug}`).emit('typing', { slug, handle: u.handle, name: u.name });
    });

    socket.on('message', (payload, ack) => {
      const reply = (x) => typeof ack === 'function' && ack(x);
      const u = socket.data.user;
      if (!u) return reply({ error: 'Please sign in to take part.' });
      // Re-check the session, so a sign-out or ban takes effect on open sockets too.
      const fresh = db.prepare('SELECT banned FROM users WHERE id = ?').get(u.id);
      if (!fresh || fresh.banned) return reply({ error: 'Your account can\u2019t post right now.' });
      if (!gate(`u${u.id}`)) return reply({ error: 'You\u2019re posting very fast. Give others room to reply.' });
      const slug = payload?.slug;
      if (typeof slug !== 'string' || !joined.has(slug)) return reply({ error: 'Join the room first.' });
      const parsed = messageSchema.safeParse({ kind: payload.kind, body: payload.body });
      if (!parsed.success) return reply({ error: 'That message is empty or too long.' });
      const room = db.prepare('SELECT * FROM rooms WHERE slug = ?').get(slug);
      const out = postMessage(db, { room, user: u, ...parsed.data });
      if (out.error) return reply({ error: out.error });
      io.to(`room:${slug}`).emit('message', out.message);
      reply({ ok: true, message: out.message });
    });

    socket.on('disconnect', () => {
      for (const slug of joined) {
        present.get(slug)?.delete(socket.id);
        emitPresence(slug);
      }
    });
  });

  return {
    io,
    presence,
    broadcast: (slug, event, data) => io.to(`room:${slug}`).emit(event, data)
  };
}

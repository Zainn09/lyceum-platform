import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ZodError } from 'zod';
import { openDb, seedIfEmpty } from './db.js';
import { loadSession, csrfGuard } from './auth.js';
import { authRoutes } from './routes/auth.js';
import { roomRoutes } from './routes/rooms.js';
import { paperRoutes } from './routes/papers.js';
import { socialRoutes } from './routes/social.js';
import { attachRealtime } from './realtime.js';

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  return {
    port: Number(env.PORT || 8080),
    dbFile: env.DATABASE_FILE || './data/lyceum.db',
    publicUrl: (env.PUBLIC_URL || 'http://localhost:8080').replace(/\/$/, ''),
    allowedOrigins: (env.ALLOWED_ORIGINS || env.PUBLIC_URL || 'http://localhost:8080,http://localhost:5173').split(',').map((s) => s.trim().replace(/\/$/, '')),
    secureCookies: production || env.SECURE_COOKIES === '1',
    trustProxy: env.TRUST_PROXY || (production ? 1 : 0),
    seed: env.SEED !== '0',
    staticDir: env.STATIC_DIR || join(import.meta.dirname, '../../web/dist'),
    rateLimits: env.DISABLE_RATE_LIMITS === '1' ? false : true,
    mailer: {
      // Swap this for SMTP (e.g. nodemailer) or a provider API in production.
      async send(to, subject, text) {
        if (env.NODE_ENV !== 'test') console.log(`[mail] to=${to} subject="${subject}"\n${text}`);
      }
    }
  };
}

export function createApp(config = loadConfig()) {
  const db = openDb(config.dbFile);
  if (config.seed) seedIfEmpty(db);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:'],
        'font-src': ["'self'", 'data:'],
        'connect-src': ["'self'", ...config.allowedOrigins.map((o) => o.replace(/^http/, 'ws')), ...config.allowedOrigins],
        'frame-ancestors': ["'none'"],
        'object-src': ["'none'"],
        'upgrade-insecure-requests': config.secureCookies ? [] : null
      }
    },
    crossOriginEmbedderPolicy: false,
    hsts: config.secureCookies ? { maxAge: 31536000, includeSubDomains: true } : false
  }));

  // Requests that change something must come from our own site.
  app.use('/api', (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (origin && !config.allowedOrigins.includes(origin)) return res.status(403).json({ error: 'Cross-site request blocked.' });
    next();
  });

  app.use(express.json({ limit: '24kb' }));
  app.use(cookieParser());
  app.use(loadSession(db));

  const limiter = (opts) => (config.rateLimits ? rateLimit({ standardHeaders: 'draft-7', legacyHeaders: false, ...opts }) : (_q, _s, n) => n());
  const authLimiter = limiter({ windowMs: 15 * 60_000, limit: 20, message: { error: 'Too many attempts. Please wait a few minutes.' } });
  const writeLimiter = limiter({ windowMs: 60_000, limit: 30, keyGenerator: (req) => (req.user ? `u${req.user.id}` : ipKeyGenerator(req.ip)), message: { error: 'You\u2019re posting very fast. Take a breath and try again in a minute.' } });
  app.use('/api', limiter({ windowMs: 60_000, limit: 600 }));
  app.use('/api', csrfGuard);

  const server = createServer(app);
  const realtime = attachRealtime({ server, db, config });

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes({ db, config, authLimiter }));
  app.use('/api/rooms', roomRoutes({ db, presence: realtime.presence, broadcast: realtime.broadcast, writeLimiter }));
  app.use('/api/papers', paperRoutes({ db, writeLimiter }));
  app.use('/api', socialRoutes({ db, writeLimiter, broadcast: realtime.broadcast }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

  if (existsSync(config.staticDir)) {
    app.use(express.static(config.staticDir, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(join(config.staticDir, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof ZodError) {
      const first = err.issues[0];
      return res.status(400).json({ error: first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Invalid input.' });
    }
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That is too long.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
    console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong on our side.' });
  });

  return { app, server, db, realtime };
}

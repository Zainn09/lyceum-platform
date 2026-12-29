import { createApp, loadConfig } from '../src/app.js';

export const PASS = 'a long passphrase 42';
export const ORIGIN = 'http://localhost:5173';

export async function startApp(overrides = {}) {
  const ctx = createApp({ ...loadConfig({ NODE_ENV: 'test' }), dbFile: ':memory:', rateLimits: false, allowedOrigins: [ORIGIN], ...overrides });
  await new Promise((r) => ctx.server.listen(0, r));
  return { ...ctx, base: `http://127.0.0.1:${ctx.server.address().port}`, stop: () => { ctx.realtime.io.close(); ctx.server.close(); } };
}

export function client(base) {
  let cookie = '';
  let csrf = '';
  return {
    get cookie() { return cookie; },
    async call(method, path, body) {
      const res = await fetch(base + path, {
        method,
        headers: { 'content-type': 'application/json', ...(cookie && { cookie }), ...(csrf && { 'x-csrf-token': csrf }) },
        body: body ? JSON.stringify(body) : undefined,
        redirect: 'manual'
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const json = await res.json().catch(() => ({}));
      if (json.csrf) csrf = json.csrf;
      return { status: res.status, body: json };
    }
  };
}

export const reg = (c, handle, email = `${handle}@example.org`) =>
  c.call('POST', '/api/auth/register', { handle, name: `Person ${handle}`, email, password: PASS, field: 'Physics' });

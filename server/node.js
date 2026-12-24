// Runs the platform on any Node host: npm start
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { handle } from './app.js';
import { sqlite } from './db.js';
import { makeAi } from './ai.js';
import { makeMail } from './mail.js';

const ROOT = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
export const HEADERS = { 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'", 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' };

export const serve = async ({ port = 8080, host = '0.0.0.0', file = './data/pool.db', ai = null, mail = null, site = '', trustProxy = false, iterations = 600000 } = {}) => {
  if (file !== ':memory:') await mkdir(path.dirname(path.resolve(file)), { recursive: true });
  const raw = new DatabaseSync(file), db = sqlite(raw);
  const server = http.createServer(async (q, s) => {
    const send = (status, headers, body) => { s.writeHead(status, headers); s.end(q.method === 'HEAD' ? undefined : body); };
    try {
      const url = new URL(q.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        const chunks = []; let size = 0; for await (const c of q) { size += c.length; if (size > 400000) return send(413, { 'content-type': 'application/json', connection: 'close' }, '{"error":"That is too much text."}'); chunks.push(c); }
        const headers = new Headers(); for (const [k, v] of Object.entries(q.headers)) if (typeof v === 'string') headers.set(k, v);
        const ip = trustProxy && q.headers['x-forwarded-for'] ? q.headers['x-forwarded-for'].split(',').at(-1).trim() : q.socket.remoteAddress;
        const r = await handle(new Request(url, { method: q.method, headers, body: chunks.length && !['GET', 'HEAD'].includes(q.method) ? Buffer.concat(chunks) : undefined }), { db, ip, secure: trustProxy && q.headers['x-forwarded-proto'] === 'https', iterations, ai, mail: site ? mail : null, site: site.replace(/\/$/, ''), defer: () => {} });
        return send(r.status, Object.fromEntries(r.headers), Buffer.from(await r.arrayBuffer()));
      }
      if (!['GET', 'HEAD'].includes(q.method)) return send(405, {}, '');
      const f = path.join(ROOT, path.normalize(decodeURIComponent(url.pathname)).replace(/\/$/, '/index.html'));
      if (!f.startsWith(ROOT + path.sep)) return send(404, {}, 'Not found');
      const type = TYPES[path.extname(f)], body = type && await readFile(f).catch(() => null); if (!body) return send(404, { 'content-type': 'text/plain' }, 'Not found');
      const zip = !f.endsWith('.woff2') && /\bgzip\b/.test(q.headers['accept-encoding'] || '');
      send(200, { ...HEADERS, 'content-type': type, 'cache-control': f.endsWith('.woff2') ? 'public, max-age=31536000' : 'no-cache', vary: 'accept-encoding', ...(zip ? { 'content-encoding': 'gzip' } : {}) }, zip ? gzipSync(body) : body);
    } catch (e) { console.error(e); if (!s.headersSent) send(e instanceof URIError ? 400 : 500, {}, 'Error'); }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, host, ok));
  return { port: server.address().port, close: () => new Promise(ok => { server.closeAllConnections(); server.close(() => { raw.close(); ok(); }); }) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const e = process.env, ai = makeAi(e), mail = makeMail(e), s = await serve({ port: Number(e.PORT || 8080), file: e.DB_FILE || './data/pool.db', trustProxy: e.TRUST_PROXY === '1', ai, mail, site: e.PUBLIC_URL });
  console.log(`Gamification Pool is running on http://localhost:${s.port} (writing assistant ${ai ? 'on' : 'off'}, email ${mail && e.PUBLIC_URL ? 'on' : 'off'})`);
  if (mail && !e.PUBLIC_URL) console.warn('Set PUBLIC_URL to the address of this site to turn on password reset by email.');
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await s.close(); process.exit(0); });
}

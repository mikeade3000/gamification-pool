// Runs the platform on Cloudflare Workers with a D1 database. Static files are served from public/.
import { handle } from './app.js';
import { d1 } from './db.js';
import { makeAi } from './ai.js';
import { makeMail } from './mail.js';
let db, ai, mail;
export default {
  fetch(req, env, ctx) {
    db ||= d1(env.DB); ai ??= makeAi(env); mail ??= makeMail(env);
    if (!new URL(req.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    // Workers allow at most 100,000 PBKDF2 iterations.
    return handle(req, { db, ip: req.headers.get('cf-connecting-ip') || 'local', secure: new URL(req.url).protocol === 'https:', iterations: 100000, ai, mail, site: (env.PUBLIC_URL || new URL(req.url).origin).replace(/\/$/, ''), defer: p => ctx.waitUntil(p) });
  },
};

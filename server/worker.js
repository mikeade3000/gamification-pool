// Runs the platform on Cloudflare Workers with a D1 database. Static files are served from public/.
import { handle } from './app.js';
import { d1 } from './db.js';
import { makeAi } from './ai.js';
let db, ai;
export default {
  fetch(req, env) {
    db ||= d1(env.DB); ai ??= makeAi(env);
    if (!new URL(req.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    // Workers allow at most 100,000 PBKDF2 iterations.
    return handle(req, { db, ip: req.headers.get('cf-connecting-ip') || 'local', secure: new URL(req.url).protocol === 'https:', iterations: 100000, ai });
  },
};

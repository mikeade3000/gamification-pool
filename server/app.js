// The API, written against web-standard Request and Response so that it runs on Node and on Cloudflare Workers.
import { normalise, newState, act, check, PROGRAMMES, KINDS } from '../public/shared/core.js';
import { report } from '../public/shared/report.js';
import { rulesDraft, aiDraft } from './draft.js';
import { resetMail } from './mail.js';

const DAY = 864e5, enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const random = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1
const newCode = () => { let s = ''; while (s.length < 6) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += ALPHA[b % 31]; } return s; };
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const pbkdf = async (pw, salt, it) => hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: it }, await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']), 256));
const hashPw = async (pw, it) => { const salt = random(16); return `${it}$${salt}$${await pbkdf(pw, salt, it)}`; };
const checkPw = async (pw, stored) => { const [it, salt, h] = stored.split('$'); return same(h, await pbkdf(pw, salt, Number(it))); };

class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new Fail(status, message); };
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
const text = (v, max, what, min = 1) => { const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : ''; if (s.length < min) fail(400, `Enter ${what}.`); if (s.length > max) fail(400, `Keep ${what} under ${max} characters.`); return s; };
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };

// env: { db, ip, secure, iterations, ai?: { client, model }, mail?: send(message), site: public address, defer: run after responding }
export const handle = async (req, env) => {
  try { await env.db.init(); return await route(req, env); }
  catch (e) { if (e instanceof Fail) return json({ error: e.message }, e.status); console.error(e); return json({ error: 'Something went wrong on our side. Try again in a moment.' }, 500); }
};

const route = async (req, env) => {
  const { db } = env, url = new URL(req.url), path = url.pathname.replace(/^\/api\//, '').split('/'), method = req.method, now = Date.now();
  if (method !== 'GET') {
    const site = req.headers.get('sec-fetch-site'); if (site && !['same-origin', 'none'].includes(site)) fail(403, 'This request came from another site.');
    if (!(req.headers.get('content-type') || '').startsWith('application/json')) fail(415, 'Send JSON.');
  }
  let body = {};
  if (method !== 'GET') { const raw = await req.text(); if (raw.length > 100000) fail(413, 'That is too much text.'); try { body = raw ? JSON.parse(raw) : {}; } catch { fail(400, 'The request could not be read.'); } if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'The request could not be read.'); }
  const one = async (...a) => (await db.all(...a))[0];
  const limit = async (key, max, ms, message) => {
    const id = await sha(key); const [r] = await db.all('INSERT INTO limits (id, n, reset) VALUES (?, 1, ?) ON CONFLICT(id) DO UPDATE SET n = CASE WHEN reset < ? THEN 1 ELSE n + 1 END, reset = CASE WHEN reset < ? THEN excluded.reset ELSE reset END RETURNING n', id, now + ms, now, now);
    if (r.n > max) fail(429, message);
  };
  const cookie = (v, age) => ({ 'set-cookie': `sid=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${env.secure ? '; Secure' : ''}` });
  const sid = (req.headers.get('cookie') || '').match(/(?:^|;\s*)sid=([0-9a-f]{64})/)?.[1];
  const user = async () => { const u = sid && await one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user WHERE s.id = ? AND s.expires > ?', await sha(sid), now); return u || fail(401, 'Sign in to continue.'); };
  const start = async id => { const t = random(); await db.batch([['DELETE FROM sessions WHERE expires < ?', now], ['DELETE FROM limits WHERE reset < ?', now], ['DELETE FROM resets WHERE expires < ?', now], ['INSERT INTO sessions (id, user, expires) VALUES (?, ?, ?)', await sha(t), id, now + 30 * DAY]]); return cookie(t, 30 * 86400); };
  const pub = u => ({ name: u.name, email: u.email, institution: u.institution });
  const is = (m, ...p) => method === m && path.length === p.length && p.every((x, i) => x === '*' || x === path[i]);

  if (is('GET', 'health')) return json({ ok: true, ai: !!env.ai, mail: !!env.mail });

  // ---------- lecturer accounts
  if (is('POST', 'signup')) {
    const name = text(body.name, 100, 'your name'), email = text(body.email, 200, 'your email').toLowerCase(), institution = text(body.institution, 150, 'your institution');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.');
    if (typeof body.password !== 'string' || body.password.length < 10) fail(400, 'Use a password of at least 10 characters.'); if (body.password.length > 200) fail(400, 'Use a shorter password.');
    await limit(`signup|${env.ip}`, 20, 36e5, 'Too many new accounts from this network. Try again in an hour.');
    const id = random(12); if (!await db.run('INSERT INTO users (id, name, email, institution, pass, created) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING', id, name, email, institution, await hashPw(body.password, env.iterations), now)) fail(409, 'An account with this email already exists. Sign in instead.');
    return json({ user: { name, email, institution } }, 201, await start(id));
  }
  if (is('POST', 'login')) {
    const email = String(body.email || '').trim().toLowerCase().slice(0, 200), pw = String(body.password || '').slice(0, 200);
    await limit(`login|${env.ip}|${email}`, 10, 9e5, 'Too many tries. Wait 15 minutes and try again.'); await limit(`login|${env.ip}`, 100, 9e5, 'Too many tries. Wait 15 minutes and try again.');
    const u = await one('SELECT * FROM users WHERE email = ?', email), ok = u ? await checkPw(pw, u.pass) : (await pbkdf(pw, 'none', env.iterations), false);
    if (!ok) fail(401, 'That email and password do not match.');
    return json({ user: pub(u) }, 200, await start(u.id));
  }
  if (is('POST', 'forgot')) {
    if (!env.mail) fail(503, 'Password reset by email is not switched on yet.');
    const email = text(body.email, 200, 'your email').toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.');
    await limit(`forgot|${env.ip}`, 20, 36e5, 'Too many requests from this network. Try again in an hour.'); await limit(`forgot|${email}`, 3, 36e5, 'You have asked for several links already. Use the newest email, or try again in an hour.');
    // The answer is the same, and takes the same time, whether or not the account exists.
    env.defer((async () => {
      const u = await one('SELECT id, email FROM users WHERE email = ?', email); if (!u) return;
      const token = random(); await db.run('INSERT INTO resets (id, user, expires) VALUES (?, ?, ?)', await sha(token), u.id, now + 36e5);
      await env.mail(resetMail(u.email, `${env.site}/#/reset/${token}`));
    })().catch(e => console.error('reset email failed:', e?.message)));
    return json({});
  }
  if (is('POST', 'reset')) {
    await limit(`reset|${env.ip}`, 30, 9e5, 'Too many tries. Wait 15 minutes and try again.');
    if (typeof body.password !== 'string' || body.password.length < 10 || body.password.length > 200) fail(400, 'Use a new password of 10 to 200 characters.');
    const token = String(body.token || ''), hash = await hashPw(body.password, env.iterations);
    const [r] = /^[0-9a-f]{64}$/.test(token) ? await db.all('DELETE FROM resets WHERE id = ? AND expires > ? RETURNING user', await sha(token), now) : [], u = r && await one('SELECT id, email FROM users WHERE id = ?', r.user);
    if (!u) fail(400, 'This link has expired or has already been used. Ask for a new one.');
    await db.batch([['UPDATE users SET pass = ? WHERE id = ?', hash, u.id], ['DELETE FROM sessions WHERE user = ?', u.id], ['DELETE FROM resets WHERE user = ?', u.id], ['DELETE FROM limits WHERE id = ?', await sha(`login|${env.ip}|${u.email}`)]]);
    return json({}, 200, cookie('', 0));
  }
  if (is('POST', 'logout')) { if (sid) await db.run('DELETE FROM sessions WHERE id = ?', await sha(sid)); return json({}, 200, cookie('', 0)); }
  if (is('GET', 'me')) { try { return json({ user: pub(await user()) }); } catch (e) { if (e.status === 401) return json({ user: null }); throw e; } }
  if (is('POST', 'me', 'password')) {
    const u = await user(); await limit(`pw|${u.id}`, 10, 9e5, 'Too many tries. Wait 15 minutes and try again.'); if (!await checkPw(String(body.current || '').slice(0, 200), u.pass)) fail(403, 'Your current password is not right.');
    if (typeof body.password !== 'string' || body.password.length < 10 || body.password.length > 200) fail(400, 'Use a new password of 10 to 200 characters.');
    await db.batch([['UPDATE users SET pass = ? WHERE id = ?', await hashPw(body.password, env.iterations), u.id], ['DELETE FROM sessions WHERE user = ?', u.id], ['DELETE FROM resets WHERE user = ?', u.id]]); return json({}, 200, await start(u.id));
  }
  if (is('DELETE', 'me')) {
    const u = await user(); await limit(`pw|${u.id}`, 10, 9e5, 'Too many tries. Wait 15 minutes and try again.'); if (!await checkPw(String(body.password || '').slice(0, 200), u.pass)) fail(403, 'That password is not right.');
    await db.batch([['DELETE FROM attempts WHERE activity IN (SELECT id FROM activities WHERE user = ?)', u.id], ['DELETE FROM activities WHERE user = ?', u.id], ['DELETE FROM sessions WHERE user = ?', u.id], ['DELETE FROM resets WHERE user = ?', u.id], ['DELETE FROM users WHERE id = ?', u.id]]); return json({}, 200, cookie('', 0));
  }

  // ---------- drafting from an instruction
  if (is('POST', 'draft')) {
    const u = await user(); if (!Object.hasOwn(PROGRAMMES, body.programme)) fail(400, 'Choose a programme.');
    const a = { programme: body.programme, kind: Object.hasOwn(KINDS, body.kind) ? body.kind : null, instruction: text(body.instruction, 4000, 'an instruction'), current: body.current ? normalise(body.current) : null };
    if (a.current && a.current.programme !== a.programme) fail(400, 'The programme does not match this activity.');
    if (env.ai) {
      await limit(`draft|${u.id}`, 40, DAY, 'You have reached today’s limit of 40 drafts. You can still edit by hand.');
      try { return json(await aiDraft(a, env.ai)); } catch (e) { console.error('draft failed:', e?.message); const r = rulesDraft(a); return json({ ...r, note: `The writing assistant is not available right now. ${r.note}` }); }
    }
    return json(rulesDraft(a));
  }

  // ---------- activities
  const view = r => ({ id: r.id, status: r.status, code: r.code, updated: r.updated, config: JSON.parse(r.config) });
  if (is('GET', 'activities')) { const u = await user(); return json({ activities: (await db.all('SELECT a.*, (SELECT COUNT(*) FROM attempts t WHERE t.activity = a.id) started, (SELECT COUNT(*) FROM attempts t WHERE t.activity = a.id AND t.finished IS NOT NULL) finished FROM activities a WHERE a.user = ? ORDER BY a.updated DESC LIMIT 500', u.id)).map(r => ({ ...view(r), started: r.started, finished: r.finished })) }); }
  const create = async (u, config) => { if ((await one('SELECT COUNT(*) n FROM activities WHERE user = ?', u.id)).n >= 500) fail(400, 'You have 500 activities. Delete some first.'); const id = random(12); await db.run('INSERT INTO activities (id, user, config, status, code, created, updated) VALUES (?, ?, ?, ?, NULL, ?, ?)', id, u.id, JSON.stringify(config), 'draft', now, now); return json({ id }, 201); };
  if (is('POST', 'activities')) { const u = await user(), c = normalise(body.config); if (!c) fail(400, 'Choose a programme and a template.'); return create(u, c); }
  if (path[0] === 'activities' && path[1]) {
    const u = await user(), row = await one('SELECT * FROM activities WHERE id = ? AND user = ?', path[1], u.id); if (!row) fail(404, 'This activity does not exist, or it belongs to someone else.');
    const cfg = JSON.parse(row.config), set = (s, ...a) => db.run(`UPDATE activities SET ${s}, updated = ? WHERE id = ?`, ...a, now, row.id);
    if (is('GET', 'activities', '*')) return json(view(row));
    if (is('PUT', 'activities', '*')) { if (row.status !== 'draft') fail(409, 'This activity is published, so it cannot be changed. Make a copy to edit.'); const c = normalise(body.config); if (!c || c.programme !== cfg.programme || c.kind !== cfg.kind) fail(400, 'These settings do not match the activity.'); if (!await db.run("UPDATE activities SET config = ?, updated = ? WHERE id = ? AND status = 'draft'", JSON.stringify(c), now, row.id)) fail(409, 'This activity has just been published.'); return json({ config: c }); }
    if (is('DELETE', 'activities', '*')) { await db.batch([['DELETE FROM attempts WHERE activity = ?', row.id], ['DELETE FROM activities WHERE id = ?', row.id]]); return json({}); }
    if (is('POST', 'activities', '*', 'copy')) return create(u, normalise({ ...cfg, title: `${cfg.title.slice(0, 110)} (copy)` }));
    if (is('POST', 'activities', '*', 'publish')) {
      if (row.status !== 'draft') return json({ code: row.code });
      const bad = check(cfg).filter(c => !c.ok); if (bad.length) fail(400, `Fix this first: ${bad[0].text}`); if (body.reviewed !== true) fail(400, 'Confirm that you have played and reviewed the activity.');
      for (let i = 0; i < 6; i++) { const code = newCode(); if (await one('SELECT id FROM activities WHERE code = ?', code)) continue; await set("status = 'live', code = ?", code); return json({ code }); } fail(500, 'Try again.');
    }
    if (is('POST', 'activities', '*', 'close')) { if (row.status !== 'live') fail(409, 'This activity is not open.'); await set("status = 'closed'"); return json({}); }
    if (is('POST', 'activities', '*', 'reopen')) { if (row.status !== 'closed') fail(409, 'This activity is not closed.'); await set("status = 'live'"); return json({}); }
    const load = async () => (await db.all('SELECT id, name, ref, state, score, mark, started, finished FROM attempts WHERE activity = ? ORDER BY started LIMIT 5000', row.id)).map(a => ({ ...a, state: JSON.parse(a.state), score: a.score ? JSON.parse(a.score) : null }));
    if (is('GET', 'activities', '*', 'results')) { const at = await load(); return json({ ...view(row), report: report(cfg, at), attempts: at.map(a => ({ id: a.id, name: a.name, ref: a.ref, started: a.started, finished: a.finished, mark: a.mark, pct: a.score?.pct ?? null, outcomes: a.score?.outcomes ?? null, written: a.state.w, progress: cfg.kind === 'case' ? a.state.path.length : Object.values(a.state.a).filter(x => x.done).length })) }); }
    if (is('GET', 'activities', '*', 'results.csv')) {
      const iso = t => t ? new Date(t).toISOString().slice(0, 16).replace('T', ' ') : '';
      const rows = [['Name', 'Student number', 'Started (UTC)', 'Finished (UTC)', 'Score %', ...cfg.outcomes.map(o => `${o.text} (%)`), 'Written answer', 'Written mark (0-4)'], ...(await load()).map(a => [a.name, a.ref, iso(a.started), iso(a.finished), a.score?.pct ?? '', ...cfg.outcomes.map((_, i) => a.score?.outcomes[i] == null ? '' : Math.round(100 * a.score.outcomes[i])), a.state.w, a.mark ?? ''])];
      return new Response('\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="results.csv"', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    }
    if (is('PUT', 'activities', '*', 'attempts', '*')) { const m = body.mark; if (m !== null && !(Number.isInteger(m) && m >= 0 && m <= 4)) fail(400, 'Give a mark from 0 to 4.'); if (!await db.run('UPDATE attempts SET mark = ? WHERE id = ? AND activity = ? AND finished IS NOT NULL', m, path[3], row.id)) fail(404, 'That attempt does not exist or is not finished.'); return json({}); }
    if (is('DELETE', 'activities', '*', 'attempts', '*')) { await db.run('DELETE FROM attempts WHERE id = ? AND activity = ?', path[3], row.id); return json({}); }
  }

  // ---------- students
  if (path[0] === 'play' && path.length === 2) {
    await limit(`play|${env.ip}`, 3000, 36e5, 'Too many requests from this network. Try again later.');
    const a = await one('SELECT * FROM activities WHERE code = ?', path[1].toUpperCase().slice(0, 12)); if (!a) fail(404, 'No activity has this code. Check it with your lecturer.');
    const config = JSON.parse(a.config);
    if (method === 'GET') return json({ title: config.title, course: config.course, minutes: config.minutes, programme: config.programme, kind: config.kind, open: a.status === 'live' });
    if (method === 'POST') {
      if (a.status !== 'live') fail(403, 'Your lecturer has closed this activity.');
      const name = text(body.name, 100, 'your name'), ref = typeof body.ref === 'string' ? body.ref.trim().slice(0, 60) : '', id = random(12), token = random(), state = newState(config);
      if ((await one('SELECT COUNT(*) n FROM attempts WHERE activity = ?', a.id)).n >= 5000) fail(403, 'This activity is full.');
      await db.run('INSERT INTO attempts (id, activity, token, name, ref, state, rev, started) VALUES (?, ?, ?, ?, ?, ?, 0, ?)', id, a.id, await sha(token), name, ref, JSON.stringify(state), now);
      return json({ key: `${id}.${token}`, seed: id, config, state, name }, 201);
    }
  }
  if (path[0] === 'attempt' && path.length === 1) {
    const [id, token] = (req.headers.get('x-attempt') || '').split('.'), r = id && token && await one('SELECT t.*, a.config, a.status FROM attempts t JOIN activities a ON a.id = t.activity WHERE t.id = ?', id);
    if (!r || !same(r.token, await sha(token))) fail(404, 'This attempt was not found. Join again with your code.');
    const config = JSON.parse(r.config), state = JSON.parse(r.state);
    if (method === 'GET') return json({ seed: r.id, config, state, name: r.name, score: r.score ? JSON.parse(r.score) : null, open: r.status === 'live' });
    if (method === 'POST') {
      if (r.status !== 'live') fail(403, 'Your lecturer has closed this activity.');
      const out = act(config, r.id, state, body); if (out.error) fail(400, out.error);
      const done = out.state.done; if (!await db.run('UPDATE attempts SET state = ?, score = ?, finished = ?, rev = rev + 1 WHERE id = ? AND rev = ?', JSON.stringify(out.state), done ? JSON.stringify(out.result) : null, done ? now : null, r.id, r.rev)) fail(409, 'Your last answer is still being saved. Try again.');
      return json(out);
    }
  }
  fail(404, 'Not found.');
};

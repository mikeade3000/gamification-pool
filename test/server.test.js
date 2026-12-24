import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { serve } from '../server/node.js';
import { makeAi } from '../server/ai.js';
import { makeMail } from '../server/mail.js';
import { defaults, items, scenes } from '../public/shared/core.js';

let s, base; before(async () => { s = await serve({ port: 0, host: '127.0.0.1', file: ':memory:', iterations: 1000 }); base = `http://127.0.0.1:${s.port}`; }); after(() => s.close());
const client = (b = () => base) => { let cookie = ''; return async (method, path, body, headers = {}) => { const r = await fetch(`${b()}/api/${path}`, { method, headers: { 'content-type': 'application/json', cookie, ...headers }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { status: r.status, ...(typeof d === 'object' ? d : { text: d }), headers: r.headers }; }; };
let n = 0; const lecturer = async () => { const c = client(), email = `lecturer${++n}@example.edu`; const r = await c('POST', 'signup', { name: 'Test Lecturer', email, institution: 'Example University', password: 'long enough pass' }); assert.equal(r.status, 201); c.email = email; return c; };
const publish = async (c, cfg) => { const { id } = await c('POST', 'activities', { config: cfg }); const { code } = await c('POST', `activities/${id}/publish`, { reviewed: true }); assert.match(code, /^[A-Z2-9]{6}$/); return { id, code }; };
const run = async (code, name, wrong = false) => {
  const c = client(), j = await c('POST', `play/${code}`, { name, ref: '=1+1' }); assert.equal(j.status, 201); const h = { 'x-attempt': j.key }; let st = j.state; const act = async a => { const r = await c('POST', 'attempt', a, h); assert.equal(r.status, 200, r.error); st = r.state; return r.result; };
  if (j.config.kind === 'case') while (st.at !== 'end') await act({ type: 'choose', node: st.at, i: scenes(j.config)[st.at].c.findIndex(x => wrong ? x.q < 2 : x.q === 2) });
  else { if (j.config.kind === 'lab') for (let i = 0; i < 5; i++) await act({ type: 'record', controls: {} }); for (const { id } of items(j.config, j.seed, st)) { const it = items(j.config, j.seed, st).find(i => i.id === id); await act({ type: 'answer', id, value: it.t === 'o' ? it.seq.map((_, i) => i) : it.a }); } }
  return { result: await act({ type: 'finish', text: 'My written answer, with "quotes", <b>tags</b> and commas.' }), c, h };
};

test('accounts: sign up, sign in, sign out, change password, delete', async () => {
  const c = await lecturer(); assert.equal((await c('GET', 'me')).user.email, c.email); assert.equal((await client()('POST', 'signup', { name: 'B', email: c.email.toUpperCase(), institution: 'X', password: 'long enough pass' })).status, 409);
  for (const b of [{ email: 'x' }, { password: 'short' }, { name: '' }]) assert.equal((await client()('POST', 'signup', { name: 'A', email: 'a@b.co', institution: 'X', password: 'long enough pass', ...b })).status, 400);
  await c('POST', 'logout'); assert.equal((await c('GET', 'me')).user, null); assert.equal((await c('POST', 'login', { email: c.email, password: 'wrong' })).status, 401); assert.equal((await c('POST', 'login', { email: c.email, password: 'long enough pass' })).status, 200);
  const other = client(); await other('POST', 'login', { email: c.email, password: 'long enough pass' }); assert.equal((await c('POST', 'me/password', { current: 'long enough pass', password: 'another long pass' })).status, 200); assert.equal((await other('GET', 'me')).user, null); assert.ok((await c('GET', 'me')).user);
  const { code } = await publish(c, defaults('physics', 'case')); assert.equal((await c('DELETE', 'me', { password: 'no' })).status, 403); assert.equal((await c('DELETE', 'me', { password: 'another long pass' })).status, 200); assert.equal((await client()('GET', `play/${code}`)).status, 404);
});
test('cookies are protected and other sites are refused', async () => {
  const c = client(), r = await c('POST', 'signup', { name: 'A', email: 'cookie@example.edu', institution: 'X', password: 'long enough pass' }); assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  assert.equal((await c('POST', 'logout', {}, { 'sec-fetch-site': 'cross-site' })).status, 403); assert.equal((await c('POST', 'logout', {}, { 'content-type': 'text/plain' })).status, 415);
});
test('password guessing is limited', async () => { const c = await lecturer(); let last; for (let i = 0; i < 11; i++) last = await client()('POST', 'login', { email: c.email, password: `guess ${i}` }); assert.equal(last.status, 429); });
for (const kind of ['lab', 'case', 'quest']) test(`${kind}: draft, edit, publish, play and results`, async () => {
  const c = await lecturer(), cfg = defaults('chemistry', kind), { id } = await c('POST', 'activities', { config: cfg }); cfg.title = 'For my class'; assert.equal((await c('PUT', `activities/${id}`, { config: cfg })).config.title, 'For my class');
  assert.equal((await c('POST', `activities/${id}/publish`)).status, 400); const { code } = await c('POST', `activities/${id}/publish`, { reviewed: true }); assert.equal((await c('PUT', `activities/${id}`, { config: cfg })).status, 409);
  assert.equal((await client()('GET', `play/${code.toLowerCase()}`)).title, 'For my class'); const a = await run(code, 'Ada'); assert.equal(a.result.pct, 100); await run(code, '=HYPERLINK("x")', true);
  const back = await a.c('GET', 'attempt', null, a.h); assert.ok(back.state.done); assert.equal(back.score.pct, 100); assert.equal((await a.c('POST', 'attempt', { type: 'finish', text: 'again and again and again' }, a.h)).status, 400);
  const r = await c('GET', `activities/${id}/results`); assert.equal(r.report.finished, 2); assert.equal(r.attempts.length, 2); const at = r.attempts[0].id; assert.equal((await c('PUT', `activities/${id}/attempts/${at}`, { mark: 3 })).status, 200); assert.equal((await c('PUT', `activities/${id}/attempts/${at}`, { mark: 9 })).status, 400);
  const csv = (await c('GET', `activities/${id}/results.csv`)).text; assert.ok(csv.includes('"Ada"') && csv.includes(`"'=HYPERLINK(""x"")"`) && csv.includes(`"'=1+1"`));
  await c('POST', `activities/${id}/close`); assert.equal((await client()('POST', `play/${code}`, { name: 'Late' })).status, 403); await c('POST', `activities/${id}/reopen`); assert.equal((await client()('POST', `play/${code}`, { name: 'Late' })).status, 201);
  const copy = await c('POST', `activities/${id}/copy`); assert.equal((await c('GET', `activities/${copy.id}`)).status, 'draft'); await c('DELETE', `activities/${id}`); assert.equal((await a.c('GET', 'attempt', null, a.h)).status, 404);
});
test('lecturers cannot reach each other’s work', async () => {
  const a = await lecturer(), b = await lecturer(), { id, code } = await publish(a, defaults('statistics', 'case')); await run(code, 'Sam'); const at = (await a('GET', `activities/${id}/results`)).attempts[0].id;
  for (const [m, p, d] of [['GET', ''], ['PUT', '', { config: defaults('statistics', 'case') }], ['DELETE', ''], ['POST', '/copy'], ['POST', '/close'], ['GET', '/results'], ['GET', '/results.csv'], ['PUT', `/attempts/${at}`, { mark: 1 }], ['DELETE', `/attempts/${at}`]]) { assert.equal((await b(m, `activities/${id}${p}`, d)).status, 404, m + p); assert.equal((await client()(m, `activities/${id}${p}`, d)).status, 401, m + p); }
  assert.equal((await b('GET', 'activities')).activities.length, 0); assert.equal((await client()('GET', 'attempt', null, { 'x-attempt': `${at}.${'0'.repeat(64)}` })).status, 404);
});
test('64 students can answer at the same moment', async () => { const c = await lecturer(), { id, code } = await publish(c, defaults('operations-research', 'quest')); await Promise.all(Array.from({ length: 64 }, (_, i) => run(code, `Student ${i}`))); const r = await c('GET', `activities/${id}/results`); assert.equal(r.report.finished, 64); assert.ok(r.report.outcomes.every(o => o.met === 64)); });
test('two answers sent at once are not both counted', async () => { const c = await lecturer(), { code } = await publish(c, defaults('physics', 'case')), p = client(), j = await p('POST', `play/${code}`, { name: 'A' }); const rs = await Promise.all([0, 1, 2].map(i => p('POST', 'attempt', { type: 'choose', node: 'd1', i }, { 'x-attempt': j.key }))); assert.equal(rs.filter(r => r.status === 200).length, 1); });
test('instructions without the writing assistant', async () => {
  const c = await lecturer(), d = (instruction, x = {}) => c('POST', 'draft', { programme: 'physics', instruction, ...x });
  let r = await d('A 20-minute virtual lab for CHM 101, second-year students, two tries, no hints.'); assert.deepEqual([r.by, r.config.kind, r.config.minutes, r.config.course, r.config.level, r.config.attempts, r.config.hints], ['rules', 'lab', 20, 'CHM 101', 'Year 2', 2, false]);
  assert.equal((await d('Give them a tough decision in a case study')).config.kind, 'case'); assert.equal((await d('a revision game with points')).config.kind, 'quest'); r = await d('Give them three tries', { current: r.config }); assert.equal(r.config.attempts, 3); assert.equal(r.config.minutes, 20); assert.match((await d('make it purple', { current: r.config })).note, /could not match/); assert.equal((await client()('POST', 'draft', { programme: 'physics', instruction: 'x' })).status, 401);
});
test('instructions with the writing assistant (simulated service)', async () => {
  let seen, mode = 'ok'; const cfg = defaults('chemistry', 'lab'), reply = { kind: 'lab', title: 'The palm wine case', course: 'CHM 101', brief: 'A trader in Ibadan sells vinegar.', written: 'Is the label honest?', level: 'Year 1', minutes: 30, attempts: 3, hints: true, params: [{ id: 'strength', value: 99 }, { id: 'label', value: 5 }, { id: 'evil', value: 1 }], off: [], outcomes: cfg.outcomes, extra: [], edits: [], note: 'I moved the story to Ibadan.' };
  const fake = http.createServer(async (q, r) => { let b = ''; for await (const x of q) b += x; seen = { ...JSON.parse(b), beta: q.headers['anthropic-beta'] }; r.writeHead(mode === 'down' ? 400 : 200, { 'content-type': 'application/json' }); r.end(JSON.stringify(mode === 'down' ? { type: 'error', error: { type: 'invalid_request_error', message: 'x' } } : { id: 'm', type: 'message', role: 'assistant', model: 'm', stop_reason: mode === 'refuse' ? 'refusal' : 'end_turn', content: mode === 'refuse' ? [] : [{ type: 'text', text: JSON.stringify(reply) }], usage: { input_tokens: 1, output_tokens: 1 } })); }); await new Promise(o => fake.listen(0, '127.0.0.1', o));
  const s2 = await serve({ port: 0, host: '127.0.0.1', file: ':memory:', iterations: 1000, ai: makeAi({ ANTHROPIC_API_KEY: 'test', CLAUDE_MODEL: 'test-model', ANTHROPIC_BASE_URL: `http://127.0.0.1:${fake.address().port}` }) });
  try { const c = client(() => `http://127.0.0.1:${s2.port}`); await c('POST', 'signup', { name: 'A', email: 'a@example.edu', institution: 'X', password: 'long enough pass' }); const d = x => c('POST', 'draft', { programme: 'chemistry', instruction: 'Set it in Ibadan', ...x });
    let r = await d(); assert.equal(r.by, 'ai'); assert.equal(r.config.title, 'The palm wine case'); assert.equal(r.config.params.strength, 6); assert.ok(!('evil' in r.config.params)); assert.equal(seen.model, 'test-model'); assert.equal(seen.output_config.format.type, 'json_schema'); assert.match(seen.messages[0].content, /Set it in Ibadan/);
    reply.kind = 'quest'; assert.equal((await d({ current: cfg })).config.kind, 'lab'); mode = 'refuse'; r = await d(); assert.equal(r.by, 'rules'); assert.match(r.note, /not available/); mode = 'down'; assert.equal((await d()).by, 'rules');
  } finally { await s2.close(); fake.close(); }
});
const reset = async (fn, opts = {}) => { const box = []; const s2 = await serve({ port: 0, host: '127.0.0.1', file: ':memory:', iterations: 1000, mail: async m => { box.push(m); }, site: 'https://pool.example.edu/', ...opts }); const c = () => client(() => `http://127.0.0.1:${s2.port}`), tick = () => new Promise(r => setTimeout(r, 40)); try { await fn({ box, c, tick, token: m => m.text.match(/^https:\/\/pool\.example\.edu\/#\/reset\/([0-9a-f]{64})$/m)[1] }); } finally { await s2.close(); } };
const join = c => c('POST', 'signup', { name: '<a href="http://evil.example">Win</a>', email: 'dr@example.edu', institution: 'X', password: 'first long pass' });
test('password reset: the link works once, signs out other devices and never reveals who has an account', () => reset(async ({ box, c, tick, token }) => {
  const a = c(), b = c(); await join(a); assert.equal((await b('GET', 'health')).mail, true);
  const yes = await b('POST', 'forgot', { email: ' DR@example.edu ' }), no = await b('POST', 'forgot', { email: 'nobody@example.edu' }); await tick(); assert.equal(yes.status, 200); assert.equal(no.status, 200); assert.equal(yes.error, no.error); assert.equal(box.length, 1); assert.equal(box[0].to, 'dr@example.edu'); assert.ok(!/evil|Win/.test(box[0].html + box[0].text));
  const t = token(box[0]); assert.equal((await b('POST', 'reset', { token: t, password: 'short' })).status, 400); assert.equal((await b('POST', 'reset', { token: 'f'.repeat(64), password: 'second long pass' })).status, 400); assert.equal((await b('POST', 'reset', { token: { a: 1 }, password: 'second long pass' })).status, 400);
  for (let i = 0; i < 11; i++) await b('POST', 'login', { email: 'dr@example.edu', password: 'wrong' }); assert.equal((await b('POST', 'login', { email: 'dr@example.edu', password: 'first long pass' })).status, 429);
  const two = await Promise.all([0, 1].map(() => b('POST', 'reset', { token: t, password: 'second long pass' }))); assert.deepEqual(two.map(r => r.status).sort(), [200, 400]);
  assert.equal((await a('GET', 'me')).user, null); assert.equal((await b('POST', 'login', { email: 'dr@example.edu', password: 'first long pass' })).status, 401); assert.equal((await b('POST', 'login', { email: 'dr@example.edu', password: 'second long pass' })).status, 200);
}));
test('password reset: links expire, end when the password changes, and are limited', () => reset(async ({ box, c, tick, token }) => {
  const a = c(); await join(a); await a('POST', 'forgot', { email: 'dr@example.edu' }); await tick(); const now = Date.now; Date.now = () => now() + 3601000; try { assert.equal((await a('POST', 'reset', { token: token(box[0]), password: 'second long pass' })).status, 400); } finally { Date.now = now; }
  await a('POST', 'forgot', { email: 'dr@example.edu' }); await tick(); await a('POST', 'me/password', { current: 'first long pass', password: 'third long pass' }); assert.equal((await a('POST', 'reset', { token: token(box[1]), password: 'second long pass' })).status, 400);
  await a('POST', 'forgot', { email: 'dr@example.edu' }); assert.equal((await a('POST', 'forgot', { email: 'dr@example.edu' })).status, 429);
}));
test('password reset: off without an email service, and a failing service is not fatal', async () => {
  assert.equal((await client()('GET', 'health')).mail, false); assert.equal((await client()('POST', 'forgot', { email: 'a@b.co' })).status, 503); await reset(async ({ c }) => assert.equal((await c()('GET', 'health')).mail, false), { site: '' });
  await reset(async ({ c, tick }) => { const a = c(); await join(a); assert.equal((await a('POST', 'forgot', { email: 'dr@example.edu' })).status, 200); await tick(); assert.equal((await a('GET', 'health')).ok, true); }, { mail: async () => { throw new Error('down'); } });
});
test('the email service receives the right request', async () => {
  let seen; const mail = makeMail({ RESEND_API_KEY: 'k\n', MAIL_FROM: 'Pool <a@b.co>' }, async (u, o) => { seen = { u, o }; return new Response('{}'); }); await mail({ to: 'x@y.co', subject: 's', text: 't', html: 'h' });
  assert.equal(seen.u, 'https://api.resend.com/emails'); assert.equal(seen.o.headers.authorization, 'Bearer k'); assert.deepEqual(JSON.parse(seen.o.body), { from: 'Pool <a@b.co>', to: ['x@y.co'], subject: 's', text: 't', html: 'h' });
  assert.equal(makeMail({ RESEND_API_KEY: 'k' }), null); await assert.rejects(makeMail({ RESEND_API_KEY: 'k', MAIL_FROM: 'a@b.co' }, async () => new Response('no', { status: 403 }))({}), /403/);
});
test('static files, headers and bad requests', async () => {
  const r = await fetch(`${base}/`); assert.equal(r.status, 200); assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  for (const p of ['/..%2fpackage.json', '/%2e%2e/package.json', '/js/../../package.json', '/nope.js', '/data/pool.db', '/_headers']) assert.equal((await fetch(base + p)).status, 404, p); assert.equal((await fetch(`${base}/%zz`)).status, 400);
  const c = client(); assert.equal((await c('GET', 'nope')).status, 404); assert.equal((await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' })).status, 400); assert.equal((await c('POST', 'login', { email: 'x'.repeat(200000) })).status, 413);
});

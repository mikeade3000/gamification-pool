import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAMMES, KINDS, CATEGORIES, template, defaults, normalise, items, act, newState, score, check, scenes, reading, parseNum, ending } from '../public/shared/core.js';
import { LABS, sir, mmc, titrationPH, ammoniaEq, leakTotal, term, stress } from '../public/shared/labs.js';
import { near, rng } from '../public/shared/util.js';
import { report } from '../public/shared/report.js';

const progs = Object.keys(PROGRAMMES), step = (c, s, st, a) => { const r = act(c, s, st, a); assert.ok(!r.error, r.error); return r; };
export const solve = (cfg, seed) => {
  let st = newState(cfg);
  if (cfg.kind === 'case') while (st.at !== 'end') st = step(cfg, seed, st, { type: 'choose', node: st.at, i: scenes(cfg)[st.at].c.findIndex(c => c.q === 2) }).state;
  else { if (cfg.kind === 'lab') for (let i = 0; i < LABS[cfg.programme].need; i++) st = step(cfg, seed, st, { type: 'record', controls: {} }).state;
    for (const { id } of items(cfg, seed, st)) { const it = items(cfg, seed, st).find(i => i.id === id), r = step(cfg, seed, st, { type: 'answer', id, value: it.t === 'o' ? it.seq.map((_, i) => i) : it.a }); assert.ok(r.result.ok, `${cfg.programme} ${id}`); st = r.state; } }
  return step(cfg, seed, st, { type: 'finish', text: 'A complete written answer for the lecturer.' });
};

test('ten programmes in two categories, each with a lab, a case and a quest', () => {
  assert.equal(progs.length, 10); assert.deepEqual(CATEGORIES.map(c => c.programmes.length), [5, 5]); assert.deepEqual(CATEGORIES.flatMap(c => c.programmes).sort(), [...progs].sort());
  let n = 0; for (const p of progs) for (const k of Object.keys(KINDS)) { const t = template(p, k); assert.ok(t.title && t.brief && t.written && t.outcomes.length >= 3, `${p} ${k}`); n++; } assert.equal(n, 30);
});
for (const p of progs) for (const k of Object.keys(KINDS)) test(`${p} ${k}: passes its checks and a perfect run scores 100%`, () => {
  const c = defaults(p, k); assert.deepEqual(normalise(c), c); for (const x of check(c)) assert.ok(x.ok, `${x.name}: ${x.text}`);
  for (let i = 0; i < 20; i++) { const { result, state } = solve(c, `s${i}`); assert.equal(result.pct, 100); assert.ok(result.outcomes.every(o => o === 1)); assert.ok(state.done); if (k === 'case') assert.ok(ending(c, result.end) && result.end === 'strong'); }
});

// Solve each lab from its instrument readings and stated constants only, never from the hidden parameters.
const see = (c, controls) => reading(c, controls).r;
const SOLVERS = {
  physics: c => { const T = see(c, { L: 1, angle: 5 }).t10 / 10; return { period: T, g: 4 * Math.PI ** 2 / T ** 2 }; },
  chemistry: c => { let V = 0; while (see(c, { V, ind: 'phenolphthalein' }).colour === 'Colourless') V = +(V + 0.05).toFixed(2); const n = c.params.naoh * V / 25; return { titre: V, conc: n, strength: n * 60.05 }; },
  'industrial-chemistry': c => { const P = c.params.pmax; let b = 300; for (let T = 300; T <= 600; T += 10) if (see(c, { T, P }).pass > see(c, { T: b, P }).pass) b = T; return { eq: +see(c, { T: 450, P }).eq.toFixed(1), best: b, output: +see(c, { T: b, P }).pass.toFixed(1) }; },
  astronomy: c => { let b = 150; for (let nm = 150; nm <= 1500; nm += 5) if (see(c, { nm }).I > see(c, { nm: b }).I) b = nm; const T = 2.898e-3 / (b * 1e-9); return { peak: b, temp: T, lum: c.params.R ** 2 * (T / 5772) ** 4 }; },
  'materials-science': c => { const A = 78.5, s = x => see(c, { x }).F * 1000 / A; let x = 0.01, y = 0, u = 0; const E = s(0.05) / (0.05 / 50) / 1000; while (see(c, { x }).state === 'Springs back') { y = s(x); x = +(x + 0.005).toFixed(3); } for (let q = 0; q <= 12; q += 0.01) u = Math.max(u, s(q)); return { E, yield: y, uts: u }; },
  mathematics: c => { const { r0, k, T } = c.params, A = r0 / k * (1 - Math.exp(-k * T)), e = N => +see(c, { N, method: 'Midpoint' }).est.toFixed(5) - A; let N = 1; while (Math.abs(see(c, { N, method: 'Trapezium' }).est / A - 1) >= 0.01) N++; return { exact: A, ratio: e(10) / e(20), least: N }; },
  'applied-mathematics': c => { const R = c.params.R0; let v = 0; while (+see(c, { v }).peak.toFixed(1) > c.params.beds) v++; return { herd: 100 * (1 - 1 / R), reff: R / 2, peak: +see(c, { v: 0 }).peak.toFixed(1), least: v }; },
  statistics: c => ({ se: c.params.sigma / 6, half: 4, size: Math.ceil((1.96 * c.params.sigma / c.params.E) ** 2) }),
  'actuarial-science': c => { const { x, t, i, S, load } = c.params, r = see(c, { x, t, i }), n = +r.P.toFixed(3) * S / 1000; return { surv: +r.p.toFixed(2), net: n, gross: n * (1 + load / 100) }; },
  'operations-research': c => { const { lam } = c.params; let s = 1; while (!Number.isFinite(see(c, { c: s, lam }).Lq)) s++; let b = s; for (let k = s; k <= 24; k++) if (see(c, { c: k, lam }).cost < see(c, { c: b, lam }).cost) b = k; return { min: s, wait: +see(c, { c: s, lam }).Wq.toFixed(2), best: b }; },
};
const solvable = (c, tag) => { const got = SOLVERS[c.programme](c), nums = items(c, 's', null).filter(i => i.t === 'n'); assert.deepEqual(Object.keys(got).sort(), nums.map(i => i.id).sort()); for (const i of nums) assert.ok(near(got[i.id], i.a, i), `${tag} ${i.id}: student gets ${got[i.id]}, expected ${i.a} ${JSON.stringify(c.params)}`); };
for (const p of progs) test(`${p} lab: every answer can be found from the readings`, () => {
  solvable(defaults(p, 'lab'), 'default'); const r = rng(p); let ok = 0;
  for (let k = 0; k < 400 && ok < 60; k++) { const c = normalise({ ...defaults(p, 'lab'), params: Object.fromEntries(LABS[p].params.map(q => [q.id, q.min + r() * (q.max - q.min)])) }); if (!check(c).every(x => x.ok)) continue; ok++; solvable(c, `random ${k}`); assert.equal(solve(c, `r${k}`).result.pct, 100); }
  assert.ok(ok >= 10, `only ${ok} random settings were valid`);
});

test('models agree with independent results', () => {
  assert.ok(near(sir(3, 5, 0).peak, 100 * (1 - (1 + Math.log(3)) / 3), { abs: 0.05 })); // analytic SIR peak
  const q = sir(3, 5, 0).total / 100; assert.ok(Math.abs(1 - q - Math.exp(-3 * q)) < 0.001); // final size equation
  assert.ok(near(mmc(2, 3, 1).Lq, 4 / 3, { rel: 1e-9 })); assert.ok(near(mmc(3, 2, 2).Lq, 1.928571, { rel: 1e-5 })); // textbook M/M/1, M/M/2
  assert.ok(near(titrationPH(0, { strength: 6.005, naoh: 0.1 }), 2.88, { abs: 0.02 })); assert.ok(near(titrationPH(12.5, { strength: 6.005, naoh: 0.1 }), 4.76, { abs: 0.01 })); // 0.1 M ethanoic acid; half-neutralised pH = pKa
  assert.ok(near(ammoniaEq(400, 200), 36.3, { rel: 0.08 }) && near(ammoniaEq(500, 200), 17.6, { rel: 0.08 })); // published yields for real gas; ideal model within 8%
  const p = defaults('mathematics', 'lab').params; let s = 0; for (let i = 0; i < 1e5; i++) s += p.r0 * Math.exp(-p.k * (i + 0.5) * p.T / 1e5) * p.T / 1e5; assert.ok(near(leakTotal(p), s, { rel: 1e-6 }));
  assert.ok(near(term(40, 1, 5).A, (1 - Math.exp(-0.0005 - 0.00004 / Math.log(1.1) * 1.1 ** 40 * 0.1)) / 1.05, { rel: 1e-9 }));
  assert.equal(stress(0.001, { E: 70, yield: 250, uts: 310, ef: 16 }), 70);
});
test('quest numbers: never ambiguous, always finite, common slips differ from the answer', () => {
  for (const p of progs) for (let k = 0; k < 400; k++) for (const i of items(defaults(p, 'quest'), `z${k}`, null).filter(i => i.t === 'n')) { assert.ok(Number.isFinite(i.a), i.q); assert.ok(!/undefined|NaN|Infinity|\[object/.test(i.q + i.why), i.q + i.why); assert.ok(near(Number(i.a.toPrecision(4)), i.a, i), `4 figures rejected: ${i.q} ${i.a}`); }
});
test('choices are shuffled so the right answer has no fixed place', () => { const at = new Set(); for (let k = 0; k < 40; k++) at.add(items(defaults('physics', 'quest'), `k${k}`, null)[0].order.indexOf(0)); assert.equal(at.size, 4); });
test('retries: new numbers, fewer points, then the answer', () => {
  const c = { ...defaults('physics', 'quest'), attempts: 2 }; let st = step(c, 'a', newState(c), { type: 'answer', id: 'q11', value: 0 }).state; const q1 = items(c, 'a', st)[1].q;
  let r = step(c, 'a', st, { type: 'answer', id: 'q12', value: '999999' }); assert.equal(r.result.ok, false); assert.equal(r.result.answer, ''); assert.notEqual(items(c, 'a', r.state)[1].q, q1);
  const it = items(c, 'a', r.state)[1], good = step(c, 'a', r.state, { type: 'answer', id: 'q12', value: it.a }); assert.equal(good.result.pts, 0.7); assert.equal(items(c, 'a', good.state)[1].a, it.a);
  const badr = step(c, 'a', r.state, { type: 'answer', id: 'q12', value: 1e9 }); assert.ok(badr.result.done && badr.result.answer);
});
test('common slips get specific feedback and reach the report', () => {
  const c = defaults('chemistry', 'lab'); let st = newState(c); for (let i = 0; i < 4; i++) st = step(c, 'a', st, { type: 'record', controls: { V: i } }).state;
  const r = step(c, 'a', st, { type: 'answer', id: 'strength', value: '0.44' }); assert.match(r.result.msg, /tenfold dilution/); st = r.state;
  for (const i of items(c, 'a', st)) st = step(c, 'a', st, { type: 'answer', id: i.id, value: i.a }).state; const f = step(c, 'a', st, { type: 'finish', text: 'The vinegar is weaker than stated.' });
  const rep = report(c, [{ state: f.state, score: f.result }]); assert.equal(rep.slips[0].n, 1); assert.equal(rep.finished, 1); assert.equal(rep.parts.find(p => p.id === 'strength').first, 0);
});
test('weak choices lead to recovery scenes and weaker endings', () => {
  for (const p of progs) { const c = defaults(p, 'case'), run = pick => { let st = newState(c); while (st.at !== 'end') st = step(c, 's', st, { type: 'choose', node: st.at, i: pick(scenes(c)[st.at].c) }).state; return [st, score(c, 's', st)]; };
    const [w, sw] = run(x => x.reduce((b, y, i) => y.q < x[b].q ? i : b, 0)); assert.equal(sw.end, 'weak', p); assert.deepEqual(w.path.map(x => x.n), ['d1', 'r1', 'd2', 'r2', 'd3'], p); }
});
test('rules cannot be bypassed', () => {
  const q = defaults('physics', 'quest'), l = defaults('physics', 'lab'), k = defaults('physics', 'case'), no = (c, s, a) => assert.ok(act(c, 'x', s, a).error, JSON.stringify(a));
  no(q, newState(q), { type: 'answer', id: 'q22', value: 1 }); no(q, newState(q), { type: 'finish', text: 'I would like to finish early please.' }); no(l, newState(l), { type: 'answer', id: 'g', value: 3.7 }); no(k, newState(k), { type: 'choose', node: 'd3', i: 0 }); no(k, newState(k), { type: 'choose', node: 'd1', i: 9 });
  no(q, newState(q), { type: 'answer', id: 'q11', value: '0' }); no(q, newState(q), null); no(q, newState(q), { type: 'zap' }); no(q, newState(q), { type: 'answer', id: '__proto__', value: 1 }); const d = solve(q, 'x').state; no(q, d, { type: 'answer', id: 'q11', value: 0 });
});
test('settings from outside are cleaned', () => {
  assert.equal(normalise({ programme: 'toString', kind: 'lab' }), null); assert.equal(normalise({ programme: 'physics', kind: '__proto__' }), null); assert.equal(normalise(null), null);
  const c = normalise({ programme: 'physics', kind: 'lab', title: 'x'.repeat(999), minutes: 1e9, attempts: -4, params: { g: 'abc', evil: 1 }, off: ['g', 'nope'], extra: [{ q: 'A?', opts: ['1'] }, { q: 'B?', opts: ['1', '2'], o: 99 }, 7], outcomes: 'x', edits: { d1: 'x' }, junk: 1 });
  assert.equal(c.title.length, 120); assert.equal(c.minutes, 180); assert.equal(c.attempts, 1); assert.deepEqual(c.params, { g: 3.71 }); assert.deepEqual(c.off, ['g']); assert.equal(c.extra.length, 1); assert.equal(c.extra[0].o, 2); assert.ok(!('junk' in c)); assert.deepEqual(c.edits, {});
});
test('numbers are read the way people type them', () => { for (const [s, v] of [['3.71', 3.71], ['18,5', 18.5], ['16,192', 16192], ['1,234,567.5', 1234567.5], ['1.2e-5', 1.2e-5], ['1.2 x 10^-5', 1.2e-5], ['1.2×10^3', 1200], ['−4', -4], ['66.7%', 66.7], [' 7 ', 7], ['.5', 0.5]]) assert.equal(parseNum(s), v, s); for (const s of ['', 'abc', '3 m', '1.2.3', null, undefined, 'Infinity']) assert.ok(Number.isNaN(parseNum(s)), String(s)); });
test('unclear settings are caught before publishing', () => { const bad = (p, params) => assert.ok(check(normalise({ ...defaults(p, 'lab'), params })).some(c => !c.ok), p); bad('materials-science', { uts: 120, yield: 500 }); bad('astronomy', { T: 5200 }); bad('statistics', { obs: 503.9 }); const c = defaults('physics', 'quest'); c.off = ['q11', 'q12']; assert.ok(check(c).some(x => !x.ok)); });
test('case endings never contradict the final decision', () => {
  for (const p of progs) { const c = defaults(p, 'case'), sc = scenes(c), seen = new Set(); const walk = (n, path) => { if (n !== 'end') return sc[n].c.forEach((x, i) => walk(x.next, [...path, { n, i, q: x.q }])); const e = score(c, 's', { ...newState(c), path, at: 'end' }).end, q = path.at(-1).q; seen.add(e); assert.equal(e === 'weak', q === 0, p); if (e === 'strong') assert.equal(q, 2, p); };
    walk('d1', []); assert.equal(seen.size, 3, p); }
});
test('the length of an option does not give the answer away', () => {
  const rank = { 2: [0, 0], 3: [0, 0, 0], 4: [0, 0, 0, 0] }, add = (o, a) => { if (rank[o.length]) rank[o.length][o.filter(x => x.length > o[a].length).length]++; };
  for (const p of progs) { const c = defaults(p, 'case'), sc = Object.values(scenes(c)); for (const s of sc) add(s.c.map(x => x.text), s.c.findIndex(x => x.q === 2));
    for (const pick of [Math.max, Math.min]) { let st = newState(c); while (st.at !== 'end') { const o = scenes(c)[st.at].c.map(x => x.text.length); st = step(c, 's', st, { type: 'choose', node: st.at, i: o.indexOf(pick(...o)) }).state; } assert.ok(score(c, 's', st).pct < 80, p); }
    for (const k of ['lab', 'quest']) for (const i of items(defaults(p, k), 's', null)) if (i.t === 'm' && i.opts.length === 4) add(i.opts, i.a); }
  for (const r of Object.values(rank)) { const n = r.reduce((a, b) => a + b); for (const x of r) assert.ok(x / n < 1.5 / r.length, JSON.stringify(rank)); }
});
test('whole-number answers are exact, and settings too close to call are caught', () => {
  for (const [p, id] of [['applied-mathematics', 'least'], ['statistics', 'size']]) { const i = items(defaults(p, 'lab'), 's', null).find(x => x.id === id); for (const d of [-1, 1]) assert.ok(!near(i.a + d, i.a, i), p); assert.ok(near(i.a, i.a, i)); }
  for (const [p, params] of [['physics', { g: 6.5 }], ['physics', { g: 2.6 }], ['physics', { g: 17 }], ['chemistry', { strength: 2.5, label: 2.6 }]]) assert.ok(check(normalise({ ...defaults(p, 'lab'), params: { ...defaults(p, 'lab').params, ...params } })).some(x => !x.ok), JSON.stringify(params));
});
test('the mathematics case claim is true', () => { const prime = n => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return n > 1; }; for (let n = 0; n < 2000; n++) { const v = n * n + n + 41; if (n < 40) assert.ok(prime(v)); if (n > 0 && (n % 41 === 0 || (n + 1) % 41 === 0)) assert.ok(!prime(v)); } });

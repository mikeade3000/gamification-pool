// The engine: builds an activity from a template and a lecturer's settings, marks answers and scores outcomes.
// It is pure and runs unchanged in the browser (preview, demo) and on the server (real attempts).
import { PROGRAMMES, KINDS, BLOOM, LEVELS } from './catalogue.js';
import { LABS } from './labs.js';
import { CASES, NODES } from './cases.js';
import { QUESTS } from './quests.js';
import { rng, shuffle, parseNum, near } from './util.js';
export * from './catalogue.js';
export { parseNum };

export const template = (programme, kind) => {
  const src = { lab: LABS, case: CASES, quest: QUESTS }[kind];
  return src && Object.hasOwn(src, programme) ? src[programme] : null;
};

export const defaults = (programme, kind) => {
  const t = template(programme, kind); if (!t) return null;
  return {
    v: 1, programme, kind, title: t.title, course: '', level: 'Year 1', minutes: kind === 'case' ? 20 : 30, brief: t.brief, written: t.written,
    hints: true, attempts: 3, params: Object.fromEntries((t.params || []).map(p => [p.id, p.val])), off: [], extra: [], edits: {},
    outcomes: t.outcomes.map(o => ({ text: o[0], bloom: o[1] })),
  };
};

const str = (x, max, fallback = '') => { const s = typeof x === 'string' ? x.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max) : ''; return s || fallback; };
const num = (x, lo, hi, fallback) => { x = Number(x); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback; };

// Turns anything (a form, an AI draft, an API call) into a valid configuration. Unknown fields are dropped.
export const normalise = raw => {
  const d = raw && defaults(raw.programme, raw.kind); if (!d) return null;
  const t = template(d.programme, d.kind), ids = baseIds(d.programme, d.kind), obj = x => x && typeof x === 'object' ? x : {};
  const c = { ...d, title: str(raw.title, 120, d.title), course: str(raw.course, 60), brief: str(raw.brief, 1500, d.brief), written: str(raw.written, 500, d.written),
    level: LEVELS.includes(raw.level) ? raw.level : d.level, minutes: Math.round(num(raw.minutes ?? d.minutes, 5, 180, d.minutes)), hints: raw.hints !== false, attempts: Math.round(num(raw.attempts ?? 3, 1, 5, 3)) };
  for (const p of t.params || []) { const v = num(obj(raw.params)[p.id] ?? p.val, p.min, p.max, p.val); c.params[p.id] = Number((Math.round((v - p.min) / p.step) * p.step + p.min).toFixed(6)); }
  c.off = Array.isArray(raw.off) ? [...new Set(raw.off.filter(i => ids.includes(i)))] : [];
  if (ids.length - c.off.length < 2) c.off = [];
  c.outcomes = d.outcomes.map((o, i) => { const r = obj(Array.isArray(raw.outcomes) ? raw.outcomes[i] : null); return { text: str(r.text, 200, o.text), bloom: BLOOM.includes(r.bloom) ? r.bloom : o.bloom }; });
  if (c.kind !== 'case') c.extra = (Array.isArray(raw.extra) ? raw.extra : []).slice(0, 10).map(e => { e = obj(e); return { q: str(e.q, 500), opts: (Array.isArray(e.opts) ? e.opts : []).map(o => str(o, 200)).filter(Boolean).slice(0, 5), why: str(e.why, 500), o: Math.round(num(e.o, 0, d.outcomes.length - 1, 0)) }; }).filter(e => e.q && e.opts.length >= 2 && new Set(e.opts).size === e.opts.length);
  else for (const [k, v] of Object.entries(obj(raw.edits))) if (sceneKeys(d.programme).includes(k) && str(v, 900)) c.edits[k] = str(v, 900);
  return c;
};

export const sceneKeys = programme => NODES.flatMap(n => [n, ...CASES[programme].nodes[n].c.flatMap((_, i) => [`${n}.${i}`, `${n}.${i}.w`])]);
export const scenes = cfg => {
  const src = CASES[cfg.programme].nodes, e = cfg.edits || {};
  return Object.fromEntries(NODES.map(n => [n, { id: n, o: src[n].o, x: e[n] || src[n].x, c: src[n].c.map(([text, q, next, why], i) => ({ text: e[`${n}.${i}`] || text, q, next, why: e[`${n}.${i}.w`] || why })) }]));
};
export const chapters = programme => QUESTS[programme].chapters.map(c => c[0]);
const baseIds = (programme, kind) => {
  if (kind === 'case') return NODES;
  if (kind === 'quest') return QUESTS[programme].chapters.flatMap((c, i) => c[1].map((_, j) => `q${i + 1}${j + 1}`));
  const l = LABS[programme]; return l.items(Object.fromEntries(l.params.map(p => [p.id, p.val]))).map(i => i.id);
};

export const newState = cfg => ({ a: {}, rows: [], at: cfg.kind === 'case' ? 'd1' : null, path: [], w: '', done: false });

// The questions one student sees. Quest numbers change with the seed and with every retry.
export const items = (cfg, seed, state, all = false) => {
  let list;
  if (cfg.kind === 'case') return [];
  if (cfg.kind === 'lab') list = LABS[cfg.programme].items(cfg.params);
  else list = QUESTS[cfg.programme].chapters.flatMap(([name, its], i) => its.map((it, j) => {
    const id = `q${i + 1}${j + 1}`, base = { id, o: i, ch: i, chapter: name, t: it.t, hint: it.hint };
    if (it.t !== 'n') return { ...base, q: it.q, opts: it.opts, seq: it.seq, why: it.why, a: 0 };
    const s = state?.a[id]; return { ...base, ...it.gen(rng(`${seed}|${id}|${s ? (s.done ? s.tries - 1 : s.tries) : 0}`)) };
  }));
  if (!all) list = list.filter(i => !cfg.off.includes(i.id));
  const last = cfg.kind === 'quest' ? QUESTS[cfg.programme].chapters.length - 1 : undefined;
  list = list.concat(cfg.extra.map((e, i) => ({ id: `x${i + 1}`, o: e.o, ch: last, chapter: last === undefined ? undefined : chapters(cfg.programme)[last], t: 'm', q: e.q, opts: e.opts, a: 0, why: e.why, hint: '' })));
  return list.map(i => { // order shown to the student: indexes into opts or seq
    const n = (i.opts || i.seq || []).length; if (!n) return i;
    let order = [...Array(n).keys()];
    if (!i.fixed) { order = shuffle(order, rng(`${seed}|${i.id}|o`)); if (i.seq && order.every((x, k) => x === k)) order.reverse(); }
    return { ...i, order };
  });
};

export const POINTS = [1, 0.7, 0.4, 0.2, 0.1];
export const reading = (cfg, controls) => {
  const l = LABS[cfg.programme], c = {};
  for (const k of l.controls) c[k.id] = k.options ? (k.options.includes(controls?.[k.id]) ? controls[k.id] : k.val) : Number((Math.round(num(controls?.[k.id], k.min, k.max, k.val) / k.step) * k.step).toFixed(6));
  return { c, r: l.model(c, cfg.params) };
};

const answerText = it => it.t === 'n' ? `${Number(it.a.toPrecision(4)).toLocaleString('en-GB', { maximumFractionDigits: 6 })}${it.unit ? ' ' + it.unit : ''}` : it.t === 'm' ? it.opts[it.a] : it.seq.join(' → ');
const bad = error => ({ error });

// One student action. Returns { state, result } or { error }. Never changes the state passed in.
export const act = (cfg, seed, prev, action) => {
  if (!action || typeof action !== 'object') return bad('Nothing was sent.');
  if (prev.done) return bad('This attempt is already finished.');
  const state = structuredClone(prev), list = items(cfg, seed, state);
  if (action.type === 'record') {
    if (cfg.kind !== 'lab') return bad('There is nothing to record here.');
    if (state.rows.length >= 60) return bad('Your table is full. Remove a reading first.');
    const row = reading(cfg, action.controls); state.rows.push({ c: row.c }); return { state, result: row };
  }
  if (action.type === 'unrecord') { if (!Number.isInteger(action.i) || !state.rows[action.i]) return bad('That reading does not exist.'); state.rows.splice(action.i, 1); return { state, result: {} }; }
  if (action.type === 'choose') {
    if (cfg.kind !== 'case' || state.at !== action.node || state.at === 'end') return bad('That decision has already been made.');
    const ch = scenes(cfg)[state.at].c[action.i]; if (!ch) return bad('Choose one of the options.');
    state.path.push({ n: state.at, i: action.i, q: ch.q }); state.at = ch.next; return { state, result: { q: ch.q, why: ch.why } };
  }
  if (action.type === 'answer') {
    const k = list.findIndex(i => i.id === action.id), it = list[k]; if (!it) return bad('That question is not part of this activity.');
    if (cfg.kind === 'quest' && k > 0 && !state.a[list[k - 1].id]?.done) return bad('Finish the challenge before this one first.');
    if (cfg.kind === 'lab' && state.rows.length < LABS[cfg.programme].need) return bad(`Record at least ${LABS[cfg.programme].need} readings first.`);
    const s = state.a[it.id] || { tries: 0, pts: 0, done: false, ok: false, slips: [], last: null }; if (s.done) return bad('You have already completed this question.');
    let ok, slip, value = action.value;
    if (it.t === 'n') { const v = parseNum(value); if (Number.isNaN(v)) return bad('Enter a number, such as 3.71 or 1.2e-5.'); ok = near(v, it.a, it); if (!ok) slip = (it.slips || []).find(([x]) => near(v, x, { rel: 0.03 }))?.[1]; value = v; }
    else if (it.t === 'm') { if (!Number.isInteger(value) || !it.opts[value]) return bad('Choose one of the options.'); ok = value === it.a; }
    else { if (!Array.isArray(value) || value.length !== it.seq.length || new Set(value).size !== value.length || !value.every(x => Number.isInteger(x) && it.seq[x] !== undefined)) return bad('Put every step in order.'); ok = value.every((x, i) => x === i); }
    s.tries++; s.last = value; s.ok = ok; if (slip) s.slips.push(slip);
    if (ok) { s.done = true; s.pts = POINTS[s.tries - 1]; } else if (s.tries >= cfg.attempts) s.done = true;
    state.a[it.id] = s;
    return { state, result: { ok, done: s.done, pts: s.pts, left: cfg.attempts - s.tries, msg: ok ? '' : slip || '', right: it.t === 'o' && !ok ? value.filter((x, i) => x === i).length : undefined, why: s.done ? it.why : '', answer: s.done && !ok ? answerText(it) : '' } };
  }
  if (action.type === 'finish') {
    const w = str(action.text, 3000); if (w.length < 20) return bad('Write at least a sentence or two (20 characters) before you finish.');
    if (cfg.kind === 'case' ? state.at !== 'end' : !list.every(i => state.a[i.id]?.done)) return bad('Some parts are not finished yet.');
    state.w = w; state.done = true; return { state, result: score(cfg, seed, state) };
  }
  return bad('Unknown action.');
};

export const MET = 0.7;
export const NODE_NAMES = { d1: 'First decision', r1: 'First recovery', d2: 'Second decision', r2: 'Second recovery', d3: 'Final decision' };
// The ending never contradicts the final decision: a poor one ends badly, and only the best one can end best.
const endOf = (pct, last) => last === 0 ? 'weak' : last === 2 && pct >= 80 ? 'strong' : 'fair';
export const score = (cfg, seed, state) => {
  const out = cfg.outcomes.map(() => [0, 0]); // points, maximum
  if (cfg.kind === 'case') { const sc = scenes(cfg); for (const p of state.path) { out[sc[p.n].o][0] += p.q / 2; out[sc[p.n].o][1]++; } }
  else for (const i of items(cfg, seed, state)) { out[i.o][0] += state.a[i.id]?.pts || 0; out[i.o][1]++; }
  const p = out.reduce((a, b) => a + b[0], 0), mx = out.reduce((a, b) => a + b[1], 0), pct = mx ? Math.round(100 * p / mx) : 0;
  return { pct, outcomes: out.map(([a, b]) => b ? Number((a / b).toFixed(3)) : null), end: cfg.kind === 'case' && state.at === 'end' ? endOf(pct, state.path.at(-1).q) : null };
};
export const ending = (cfg, end) => CASES[cfg.programme].ends[end];

// Labels for results: which part a student was working on.
export const itemLabel = (cfg, id) => cfg.kind === 'case' ? scenes(cfg)[id].x : (items(cfg, 'label', null, true).find(i => i.id === id)?.q || id);

// Checks run before an activity can be published. Each: { name, ok, text }.
export const check = cfg => {
  const out = [], add = (name, ok, text) => out.push({ name, ok, text });
  if (cfg.kind === 'case') {
    const sc = scenes(cfg), paths = []; const walk = (n, p) => { if (n === 'end') return paths.push(p); if (!sc[n] || p.length > 8) return paths.push(null); sc[n].c.forEach((c, i) => walk(c.next, [...p, { n, i, q: c.q }])); };
    walk('d1', []); const good = paths.every(Boolean);
    add('Every route reaches an ending', good, good ? `${paths.length} different routes, all complete` : 'A route does not finish');
    const ends = new Set(paths.filter(Boolean).map(p => score(cfg, 's', { a: {}, path: p, at: 'end' }).end));
    add('Decisions change the outcome', ends.size === 3, `${ends.size} different endings can be reached`);
    add('Each decision has a best answer', Object.values(sc).every(n => n.c.filter(c => c.q === 2).length === 1), 'One choice in each scene scores full marks');
    add('Every outcome is assessed', paths.filter(Boolean).every(p => cfg.outcomes.every((_, o) => p.some(x => sc[x.n].o === o))), 'All outcomes are met on every route');
    return out;
  }
  const seeds = cfg.kind === 'quest' ? Array.from({ length: 25 }, (_, i) => `check${i}`) : ['check'];
  const sets = seeds.map(s => items(cfg, s, null)), flat = sets.flat(), nums = flat.filter(i => i.t === 'n');
  add('Every question has a valid answer', nums.every(i => Number.isFinite(i.a)) && flat.filter(i => i.t === 'm').every(i => i.opts[i.a]), cfg.kind === 'quest' ? `${flat.length} generated questions tested` : `${flat.length} questions calculated from your settings`);
  if (cfg.kind === 'lab') {
    const l = LABS[cfg.programme], errs = l.valid?.(cfg.params) || [];
    add('Your settings work together', !errs.length, errs.join(' ') || 'The answers can be found with the controls students have');
    let fine = true; for (const k of l.controls) for (const v of k.options || [k.min, k.max, k.val]) { const { r } = reading(cfg, { [k.id]: v }); if (Object.values(r).some(x => typeof x === 'number' && Number.isNaN(x))) fine = false; }
    add('The simulation runs across its full range', fine, fine ? 'Tested at the limits of every control' : 'Some readings cannot be calculated');
  } else add('Retries give new numbers', cfg.off.length > 3 || nums.length === 0 || new Set(nums.map(i => i.q)).size > nums.length / 4, 'Number questions change on each attempt');
  const missing = cfg.outcomes.filter((_, o) => !sets[0].some(i => i.o === o));
  add('Every outcome is assessed', !missing.length, missing.length ? `Not assessed: ${missing.map(m => m.text).join('; ')}. Turn a question back on.` : 'Each outcome has at least one question');
  return out;
};

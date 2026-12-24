// Class results, worked out from stored attempts.
import { MET, scenes, items, itemLabel, NODE_NAMES } from './core.js';
export const report = (cfg, attempts) => {
  const done = attempts.filter(a => a.state.done), n = done.length;
  const outcomes = cfg.outcomes.map((o, i) => { const v = done.map(a => a.score.outcomes[i]).filter(x => x !== null && x !== undefined); return { ...o, met: v.filter(x => x >= MET).length, of: v.length }; });
  const tally = {}; let parts = [];
  if (cfg.kind === 'case') {
    const sc = scenes(cfg);
    parts = Object.keys(sc).map(id => { const c = sc[id].c.map(x => ({ text: x.text, best: x.q === 2, n: 0 })); let seen = 0; for (const a of done) for (const p of a.state.path) if (p.n === id) { c[p.i].n++; seen++; } return { id, name: NODE_NAMES[id], q: sc[id].x, seen, choices: c }; });
  } else {
    parts = items(cfg, 'label', null).map(it => { let first = 0, right = 0, seen = 0; const slips = {}; for (const a of done) { const s = a.state.a[it.id]; if (!s) continue; seen++; if (s.ok) right++; if (s.ok && s.tries === 1) first++; for (const m of new Set(s.slips)) { slips[m] = (slips[m] || 0) + 1; (tally[m] ||= { text: m, n: 0, id: it.id }).n++; } } return { id: it.id, q: cfg.kind === 'quest' && it.t === 'n' ? it.hint : it.q, generated: cfg.kind === 'quest' && it.t === 'n', seen, first, right, slips: Object.entries(slips).map(([text, k]) => ({ text, n: k })).sort((a, b) => b.n - a.n) }; });
  }
  const pcts = done.map(a => a.score.pct).sort((a, b) => a - b);
  return { started: attempts.length, finished: n, median: n ? (pcts[Math.floor((n - 1) / 2)] + pcts[Math.ceil((n - 1) / 2)]) / 2 : null, outcomes, parts, slips: Object.values(tally).sort((a, b) => b.n - a.n).slice(0, 5).map(s => ({ ...s, q: itemLabel(cfg, s.id) })) };
};

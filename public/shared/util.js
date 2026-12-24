// Small helpers shared by the browser and the server.
export const rng = seed => { let h = 1779033703 ^ String(seed).length; for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; } let a = h >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Accepts 1,234.5   18,5   1.2e-5   1.2 x 10^-5   -3   and a trailing % sign. Returns NaN for anything else.
export const parseNum = s => {
  if (typeof s === 'number') return Number.isFinite(s) ? s : NaN;
  s = String(s ?? '').trim().replace(/[\s\u00a0]/g, '').replace(/[−–]/g, '-').replace(/%$/, '').replace(/[x×*]10\^?\(?([+-]?\d+)\)?$/i, 'e$1');
  if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?(e[+-]?\d+)?$/i.test(s)) s = s.replace(/,/g, '');
  else if (/^[+-]?\d*,\d+(e[+-]?\d+)?$/i.test(s)) s = s.replace(',', '.');
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN;
};
export const near = (v, a, { rel = 0, abs = 0 }) => Math.abs(v - a) <= Math.max(abs, rel * Math.abs(a)) + 1e-9;

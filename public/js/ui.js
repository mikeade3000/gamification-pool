// Safe templating, API calls and small helpers.
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(s);
export const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const put = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(put).join('') : v === null || v === undefined || v === false || v === true ? '' : esc(v);
export const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + put(v[i - 1]) + x));
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const set = (el, h) => { el.innerHTML = put(h); return el; };
export const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private browsing: carry on without saving */ } } };
export const api = async (method, path, body, headers = {}) => {
  let r; try { r = await fetch(`api/${path}`, { method, headers: { ...(method === 'GET' ? {} : { 'content-type': 'application/json' }), ...headers }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) }); } catch { throw Object.assign(new Error('You seem to be offline. Check your connection and try again.'), { status: 0 }); }
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw Object.assign(new Error(d?.error || 'The server did not respond properly. Try again.'), { status: r.status }); return d;
};
// Click and submit handlers by data-act. Returns a function that removes them.
export const actions = (el, map) => {
  const ac = new AbortController(), o = { signal: ac.signal };
  el.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (!t || !el.contains(t) || t.tagName === 'FORM' || !map[t.dataset.act]) return; e.stopPropagation(); if (t.tagName === 'A') e.preventDefault(); map[t.dataset.act](t.dataset, t, e); }, o);
  el.addEventListener('submit', e => { const t = e.target; if (!map[t.dataset.act]) return; e.preventDefault(); e.stopPropagation(); map[t.dataset.act](t.dataset, t, e); }, o);
  return () => ac.abort();
};
export const busy = async (btn, fn) => { if (btn?.disabled) return; if (btn) btn.disabled = true; try { return await fn(); } finally { if (btn?.isConnected) btn.disabled = false; } };
export const num = (v, dp) => typeof v === 'string' ? v : !Number.isFinite(v) ? 'No limit' : v.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const when = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

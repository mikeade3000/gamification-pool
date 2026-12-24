// Turns a lecturer's instruction into a configuration. With an API key, Claude drafts it. Without one, simple rules
// pick out the settings they recognise. Either way the result goes through normalise(), so it can only contain valid settings.
import { template, defaults, normalise, items, scenes, sceneKeys, BLOOM, LEVELS, PROGRAMMES, KINDS } from '../public/shared/core.js';

const has = (s, ...w) => w.some(x => new RegExp(`\\b(${x})`, 'i').test(s));
export const pickKind = s => has(s, 'branching', 'case stud', 'case\\b', 'scenario', 'dilemma', 'decision') ? 'case' : has(s, 'quest', 'game', 'points', 'badge', 'quiz', 'revision', 'practice') ? 'quest' : has(s, 'lab', 'simulat', 'experiment', 'measure', 'practical', 'virtual') ? 'lab' : null;

export const rulesDraft = ({ programme, kind, instruction, current }) => {
  const picked = current?.kind || kind || pickKind(instruction) || 'lab', cfg = current ? structuredClone(current) : defaults(programme, picked), did = [];
  if (!current && !kind) did.push(`chose the ${KINDS[picked].name.toLowerCase()}`);
  let m = instruction.match(/(\d{1,3})\s*-?\s*min/i); if (m) { cfg.minutes = Number(m[1]); did.push(`set the time to ${m[1]} minutes`); }
  m = instruction.match(/\b(?:allow|give|only)?\s*(one|two|three|four|five|[1-5])\s+(?:attempts?|tries|try|chances?)\b/i); if (m) { cfg.attempts = { one: 1, two: 2, three: 3, four: 4, five: 5 }[m[1].toLowerCase()] || Number(m[1]); did.push(`set attempts to ${cfg.attempts}`); }
  if (/\b(no|without|remove|turn off|hide) (the )?hints?\b/i.test(instruction)) { cfg.hints = false; did.push('turned hints off'); } else if (/\b(with|add|show|turn on) (the )?hints?\b/i.test(instruction)) { cfg.hints = true; did.push('turned hints on'); }
  const year = instruction.match(/\b(?:year|level)\s*(?:one|two|three|four|five|[1-5])\b|\b(first|second|third|fourth|final|fifth)[- ]year\b|\b([1-5])00[- ]level\b/i);
  if (year) { const y = year[0].toLowerCase(), k = /1|one|first/.test(y) ? 1 : /2|two|second/.test(y) ? 2 : /3|three|third/.test(y) ? 3 : 4; cfg.level = LEVELS[k]; did.push(`set the level to ${LEVELS[k]}`); }
  else if (has(instruction, 'postgrad', 'master', 'msc', 'phd')) { cfg.level = 'Postgraduate'; did.push('set the level to Postgraduate'); }
  m = instruction.match(/\b([A-Z]{2,4}\s?\d{3})\b/); if (m) { cfg.course = m[1]; did.push(`set the course to ${m[1]}`); }
  return { config: normalise(cfg), by: 'rules', note: did.length ? `I ${did.join(', ')}. Edit the story and values below to fit your class.` : current ? 'I could not match that to a setting. Use the fields below to make the change.' : 'I opened the standard version. Edit the story and values below to fit your class.' };
};

const S = (props, extra = {}) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false, ...extra });
const text = { type: 'string' }, arr = items => ({ type: 'array', items });
const SCHEMA = S({
  kind: { type: 'string', enum: Object.keys(KINDS) }, title: text, course: text, brief: text, written: text, level: { type: 'string', enum: LEVELS }, minutes: { type: 'integer' }, attempts: { type: 'integer' }, hints: { type: 'boolean' },
  params: arr(S({ id: text, value: { type: 'number' } })), off: arr(text), outcomes: arr(S({ text, bloom: { type: 'string', enum: BLOOM } })),
  extra: arr(S({ q: text, opts: arr(text), why: text, o: { type: 'integer' } })), edits: arr(S({ key: text, text })), note: text,
});
const describe = (programme, kind) => {
  const t = template(programme, kind), d = defaults(programme, kind);
  return { kind, title: t.title, brief: t.brief, written: t.written, outcomes: d.outcomes, params: (t.params || []).map(({ id, label, min, max, step, val, unit }) => ({ id, label, min, max, step, default: val, unit })), questions: items(d, 'd', null).map(i => ({ id: i.id, outcome: i.o, q: i.q })), scenes: kind === 'case' ? Object.fromEntries(Object.values(scenes(d)).flatMap(s => [[s.id, s.x], ...s.c.flatMap((c, i) => [[`${s.id}.${i}`, c.text], [`${s.id}.${i}.w`, c.why]])])) : {} };
};
const SYSTEM = `You help university lecturers adapt tested teaching activities. You receive one programme's templates and a lecturer's instruction. Choose the template that fits (or keep the requested one) and return its settings, adapted to the instruction.

How the settings work:
- brief is the story students read first; written is the closing question they answer in prose. Write both in plain, warm English for students, and use the lecturer's context (place, course, names) where given.
- params are the only values that change the science. Use the listed ids, stay within min and max, and make sure the story agrees with the values. All question answers are recalculated from params, so never state an answer in the brief.
- off lists question ids to leave out. Keep at least two questions, and at least one for every outcome you keep relevant.
- outcomes must keep the same number and order as the template, because questions are tied to them by position. You may reword them.
- extra holds up to 3 extra multiple-choice questions, and only when the lecturer asks for content the template lacks. The first option must be the correct one; o is the outcome index. Leave it empty for cases.
- edits applies to branching cases only: key is a scene key, text is the replacement. Keep each choice's meaning and quality the same, because the scoring does not change. Edit only what the instruction needs.
- course is a short course code, or an empty string.
- note is two or three sentences to the lecturer: what you adapted, what they should check, and anything they asked for that the template cannot do. Be direct about limits.

When current settings are supplied, the instruction is a change request: keep everything else as it is.`;

export const aiDraft = async ({ programme, kind, instruction, current }, { client, model }) => {
  const kinds = current ? [current.kind] : kind ? [kind] : Object.keys(KINDS);
  const res = await client.beta.messages.create({
    model, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } }, system: SYSTEM,
    messages: [{ role: 'user', content: `Programme: ${PROGRAMMES[programme]}\n\nTemplates:\n${JSON.stringify(kinds.map(k => describe(programme, k)))}\n\n${current ? `Current settings:\n${JSON.stringify(current)}\n\n` : ''}Lecturer's instruction:\n${instruction}` }],
  });
  if (res.stop_reason !== 'end_turn') throw new Error(`draft stopped: ${res.stop_reason}`);
  const o = JSON.parse(res.content.filter(b => b.type === 'text').map(b => b.text).join(''));
  const config = normalise({ ...o, programme, kind: kinds.includes(o.kind) ? o.kind : kinds[0], params: { ...(current?.params || {}), ...Object.fromEntries(o.params.map(p => [p.id, p.value])) }, edits: { ...(current?.edits || {}), ...Object.fromEntries(o.edits.filter(e => sceneKeys(programme).includes(e.key)).map(e => [e.key, e.text])) } });
  return { config, by: 'ai', note: String(o.note).slice(0, 900) };
};

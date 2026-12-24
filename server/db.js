// The database is SQLite on a Node server and D1 on Cloudflare. Both speak the same SQL.
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, institution TEXT NOT NULL, pass TEXT NOT NULL, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user)`,
  `CREATE TABLE IF NOT EXISTS resets (id TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS resets_user ON resets (user)`,
  `CREATE TABLE IF NOT EXISTS activities (id TEXT PRIMARY KEY, user TEXT NOT NULL, config TEXT NOT NULL, status TEXT NOT NULL, code TEXT UNIQUE, created INTEGER NOT NULL, updated INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS activities_user ON activities (user, updated)`,
  `CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, activity TEXT NOT NULL, token TEXT NOT NULL, name TEXT NOT NULL, ref TEXT NOT NULL, state TEXT NOT NULL, score TEXT, mark INTEGER, rev INTEGER NOT NULL, started INTEGER NOT NULL, finished INTEGER)`,
  `CREATE INDEX IF NOT EXISTS attempts_activity ON attempts (activity, started)`,
  `CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL)`,
];
export const d1 = D => {
  let ready;
  return {
    init: () => ready ||= D.batch(SCHEMA.map(s => D.prepare(s))).catch(e => { ready = null; throw e; }),
    all: async (sql, ...a) => (await D.prepare(sql).bind(...a).all()).results,
    run: async (sql, ...a) => (await D.prepare(sql).bind(...a).run()).meta.changes,
    batch: list => D.batch(list.map(([sql, ...a]) => D.prepare(sql).bind(...a))),
  };
};
export const sqlite = db => {
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;'); for (const s of SCHEMA) db.exec(s);
  const cache = new Map(), prep = s => { if (!cache.has(s)) cache.set(s, db.prepare(s)); return cache.get(s); };
  return {
    init: async () => {},
    all: async (sql, ...a) => prep(sql).all(...a),
    run: async (sql, ...a) => Number(prep(sql).run(...a).changes),
    batch: async list => { db.exec('BEGIN'); try { for (const [sql, ...a] of list) prep(sql).run(...a); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } },
  };
};

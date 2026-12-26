// SQLite storage. Reference data (people, plots, history) lives in data.js and is read-only.
// Everything that changes is stored per "world": each visitor gets an isolated pilot.
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const file = process.env.DATABASE_PATH || path.join(__dirname, '..', 'data', 'rails.db');
fs.mkdirSync(path.dirname(file), { recursive: true });
const db = new Database(file);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS worlds (id TEXT PRIMARY KEY, created INTEGER, clock INTEGER, blocked INTEGER DEFAULT 0, tier0 INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS licensees (world TEXT, id TEXT, status TEXT, quota INTEGER, violations INTEGER DEFAULT 0, certified TEXT,
  PRIMARY KEY (world, id), FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS api_keys (key TEXT PRIMARY KEY, world TEXT, licensee TEXT, created INTEGER,
  FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS consents (id TEXT PRIMARY KEY, world TEXT, licensee TEXT, purpose TEXT, parcel TEXT, holder TEXT, fields TEXT,
  hours INTEGER, status TEXT, created INTEGER, decided INTEGER, channel TEXT, artefact TEXT, signature TEXT, first_fetch INTEGER,
  fetches INTEGER DEFAULT 0, withdrawn INTEGER, delete_by INTEGER, FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS consents_w ON consents(world);
CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, world TEXT, at INTEGER, holder TEXT, kind TEXT, text TEXT, en TEXT, consent TEXT,
  FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS audit (world TEXT, seq INTEGER, at TEXT, actor TEXT, action TEXT, target TEXT, purpose TEXT, result TEXT, prev TEXT, hash TEXT,
  PRIMARY KEY (world, seq), FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS alerts (id TEXT PRIMARY KEY, world TEXT, at INTEGER, licensee TEXT, kind TEXT, detail TEXT, severity TEXT, status TEXT, sanction TEXT,
  FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, world TEXT, at INTEGER, parcel TEXT, requester TEXT, basis TEXT, status TEXT, decided INTEGER,
  FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS grievances (id TEXT PRIMARY KEY, world TEXT, at INTEGER, holder TEXT, text TEXT, status TEXT, due INTEGER,
  FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS served (world TEXT, at INTEGER, holder TEXT, licensee TEXT, purpose TEXT,
  FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS pending_apps (id TEXT PRIMARY KEY, world TEXT, parcel TEXT, type TEXT, by TEXT, filed TEXT, ref TEXT,
  FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS api_log (id TEXT PRIMARY KEY, world TEXT, at INTEGER, actor TEXT, method TEXT, path TEXT, req TEXT, status INTEGER, res TEXT,
  FOREIGN KEY (world) REFERENCES worlds(id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS api_log_w ON api_log(world, at);
`);

const meta = {
  get: k => db.prepare('SELECT v FROM meta WHERE k = ?').get(k)?.v,
  set: (k, v) => db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, v)
};

module.exports = { db, meta, file };

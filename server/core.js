// Business rules of the Land Record Access Licence. Every function takes a world id.
const D = require('./data');
const { db } = require('./db');
const { canon, sha, sign, verify, rid, token } = require('./crypto');

const START = Date.parse('2027-07-12T09:30:00+05:30');
const pad = n => String(n).padStart(2, '0');
const iso = t => { const d = new Date(t + 5.5 * 3600e3); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}+05:30`; };
const nice = t => { const d = new Date(t + 5.5 * 3600e3); return `${d.getUTCDate()} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };

// ---------- land maths ----------
const toLessa = ([b, k, l]) => b * 100 + k * 20 + l;
const fmtArea = a => `${a[0]}B-${a[1]}K-${a[2]}L`;
const sqft = a => toLessa(a) * 144;
const ha = a => toLessa(a) / 100 / D.UNITS.bighaPerHa;
const parcel = q => D.PARCELS.find(p => p.ulpin === q || p.id === q);
const holder = id => D.HOLDERS.find(h => h.id === id);
const holderHa = id => D.PARCELS.filter(p => !p.decoy && p.holders.some(h => h.id === id))
  .reduce((s, p) => { const h = p.holders.find(x => x.id === id); const [n, d] = h.share.split('/').map(Number); return s + ha(p.area) * n / d; }, 0);
const smallMarginal = id => holderHa(id) < 2;

// ---------- worlds ----------
function createWorld() {
  const id = token(12);
  const tx = db.transaction(() => {
    db.prepare('INSERT INTO worlds (id, created, clock) VALUES (?, ?, ?)').run(id, Date.now(), START);
    for (const l of D.LICENSEES) {
      db.prepare('INSERT INTO licensees (world, id, status, quota, certified) VALUES (?, ?, ?, ?, ?)').run(id, l.id, l.status, l.quota, l.certified);
      db.prepare('INSERT INTO api_keys (key, world, licensee, created) VALUES (?, ?, ?, ?)').run(`lrr_test_${l.id.toLowerCase()}_${token(18)}`, id, l.id, Date.now());
    }
    for (const p of D.PARCELS) for (const a of p.pending || [])
      db.prepare('INSERT INTO pending_apps (id, world, parcel, type, by, filed, ref) VALUES (?, ?, ?, ?, ?, ?, ?)').run(rid('PA'), id, p.id, a.type, a.by, a.filed, a.ref);
  });
  tx();
  audit(id, { actor: 'SYSTEM', action: 'pilot start', result: 'licence terms in force; signing key published at /.well-known/jwks.json' });
  return id;
}
function worldExists(id) { return !!(id && db.prepare('SELECT 1 FROM worlds WHERE id = ?').get(id)); }
function resetWorld(id) { db.prepare('DELETE FROM worlds WHERE id = ?').run(id); }
function pruneWorlds(maxAgeMs = 48 * 3600e3) { return db.prepare('DELETE FROM worlds WHERE created < ?').run(Date.now() - maxAgeMs).changes; }

const now = w => db.prepare('SELECT clock FROM worlds WHERE id = ?').get(w).clock;
const advance = (w, ms) => db.prepare('UPDATE worlds SET clock = clock + ? WHERE id = ?').run(ms, w);
const bump = (w, col) => db.prepare(`UPDATE worlds SET ${col} = ${col} + 1 WHERE id = ?`).run(w);

// ---------- licensees ----------
function lic(w, id) {
  const base = D.LICENSEES.find(l => l.id === id); if (!base) return null;
  const st = db.prepare('SELECT * FROM licensees WHERE world = ? AND id = ?').get(w, id);
  return { ...base, ...st };
}
const licensees = w => D.LICENSEES.map(l => lic(w, l.id));
const keyFor = (w, id) => db.prepare('SELECT key FROM api_keys WHERE world = ? AND licensee = ?').get(w, id)?.key;
const byKey = key => db.prepare('SELECT world, licensee FROM api_keys WHERE key = ?').get(key);

// ---------- audit: SHA-256 hash chain ----------
function audit(w, e) {
  const last = db.prepare('SELECT seq, hash FROM audit WHERE world = ? ORDER BY seq DESC LIMIT 1').get(w);
  const entry = { seq: (last?.seq || 0) + 1, at: iso(now(w)), actor: e.actor || '', action: e.action || '', target: e.target || '', purpose: e.purpose || '', result: e.result || '', prev: last?.hash || '0'.repeat(64) };
  entry.hash = sha(canon(entry));
  db.prepare('INSERT INTO audit (world, seq, at, actor, action, target, purpose, result, prev, hash) VALUES (@w, @seq, @at, @actor, @action, @target, @purpose, @result, @prev, @hash)').run({ w, ...entry });
}
function verifyChain(w) {
  let prev = '0'.repeat(64), n = 0;
  for (const r of db.prepare('SELECT seq, at, actor, action, target, purpose, result, prev, hash FROM audit WHERE world = ? ORDER BY seq').all(w)) {
    const { hash, ...rest } = r;
    if (rest.prev !== prev || sha(canon(rest)) !== hash) return { ok: false, at: r.seq };
    prev = hash; n++;
  }
  return { ok: true, n };
}
function tamper(w) { db.prepare("UPDATE audit SET result = result || ' (edited)' WHERE world = ? AND seq = 2").run(w); }

// ---------- notices ----------
const T = {
  en: (o, p, until) => `${o} wants to check your land for a ${p.name.toLowerCase()}. It will see: ${p.fieldsText}. Valid until ${until}. Open the app or visit the Circle Office to allow or refuse. You can withdraw at any time.`,
  as: (o, p, until) => `${o}-এ ${p.as}ৰ বাবে আপোনাৰ মাটিৰ তথ্য চাব বিচাৰিছে। ${until} লৈকে বৈধ। আপুনি যিকোনো সময়তে অনুমতি উঠাই ল'ব পাৰে।`,
  bn: (o, p, until) => `${o} ${p.bn}-এর জন্য আপনার জমির তথ্য দেখতে চায়। ${until} পর্যন্ত বৈধ। আপনি যেকোনো সময় অনুমতি প্রত্যাহার করতে পারেন।`
};
function notify(w, holderId, kind, text, extra = {}) {
  db.prepare('INSERT INTO outbox (id, world, at, holder, kind, text, en, consent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(rid('SMS'), w, now(w), holderId, kind, text, extra.en || null, extra.consent || null);
}

// ---------- sanctions ladder ----------
function violation(w, licId, kind, detail, severity) {
  const l = lic(w, licId); if (!l) return;
  const v = l.violations + 1; let status = l.status, quota = l.quota;
  if (severity === 'severe' || v >= 3) status = 'Suspended';
  else if (v === 2) { status = 'Throttled'; quota = Math.floor(quota / 2); }
  else if (status === 'Active') status = 'Warned';
  db.prepare('UPDATE licensees SET violations = ?, status = ?, quota = ? WHERE world = ? AND id = ?').run(v, status, quota, w, licId);
  db.prepare('INSERT INTO alerts (id, world, at, licensee, kind, detail, severity, status, sanction) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(rid('AL'), w, now(w), licId, kind, detail, severity, 'Open', status !== l.status ? `${l.status} → ${status}` : status);
  audit(w, { actor: licId, action: 'sanction', target: licId, result: `${kind}: ${l.status} → ${status}` });
}
function reinstate(w, licId) {
  const base = D.LICENSEES.find(l => l.id === licId);
  db.prepare("UPDATE licensees SET status = 'Active', violations = 0, quota = ? WHERE world = ? AND id = ?").run(base.quota, w, licId);
  db.prepare("UPDATE alerts SET status = 'Resolved' WHERE world = ? AND licensee = ?").run(w, licId);
  audit(w, { actor: 'BOARD', action: 'reinstate', target: licId, result: 'Active' });
}

// ---------- consents ----------
const rowToConsent = r => r && ({ ...r, fields: JSON.parse(r.fields), artefact: r.artefact ? JSON.parse(r.artefact) : null });
const consent = (w, id) => rowToConsent(db.prepare('SELECT * FROM consents WHERE world = ? AND id = ?').get(w, id));
const consentByArtefact = (w, aid) => rowToConsent(db.prepare("SELECT * FROM consents WHERE world = ? AND json_extract(artefact, '$.artefact_id') = ?").get(w, aid));
const consents = (w, where = '', ...args) => db.prepare(`SELECT * FROM consents WHERE world = ? ${where} ORDER BY created DESC, rowid DESC`).all(w, ...args).map(rowToConsent);
function expireSweep(w) {
  const t = now(w);
  for (const c of consents(w, "AND status = 'Active'")) if (Date.parse(c.artefact.expires_at) <= t)
    db.prepare("UPDATE consents SET status = 'Expired' WHERE id = ?").run(c.id);
}
const pending = (w, pid) => db.prepare('SELECT type, by, filed, ref FROM pending_apps WHERE world = ? AND parcel = ? ORDER BY filed').all(w, pid);

// ---------- data minimisation ----------
function answer(w, p, fields, holderId) {
  const h = p.holders.find(x => x.id === holderId), out = {}, pend = pending(w, p.id);
  for (const f of fields) {
    if (f === 'ulpin') out.ulpin = p.ulpin;
    if (f === 'location') out.location = `${p.district} · ${p.circle} circle · ${p.village} · dag ${p.dag}`;
    if (f === 'area') out.area = { recorded: fmtArea(p.area), sq_ft: sqft(p.area), hectare: +ha(p.area).toFixed(3) };
    if (f === 'land_class') out.land_class = D.LAND_CLASS[p.cls];
    if (f === 'is_recorded_holder') out.is_recorded_holder = !!h;
    if (f === 'share') out.share = h ? h.share : null;
    if (f === 'holder_name') out.holders = p.holders.map(x => x.id === holderId ? x.name : 'Co-holder (no consent: details withheld)');
    if (f === 'patta_type') out.patta_type = D.PATTA[p.pattaType];
    if (f === 'charges') out.charges = p.charges.length ? p.charges.map(c => ({ type: c.type, lender: c.with, since: c.since })) : 'none recorded';
    if (f === 'pending') out.pending_applications = pend.length ? pend.map(x => ({ type: x.type, filed: x.filed })) : 'none';
    if (f === 'chapter_x') out.tribal_belt_or_block = p.chapterX ? 'Yes: Chapter X transfer limits apply' : 'No';
    if (f === 'within_limit') out.holding_under_2ha = holderHa(holderId) < 2;
  }
  return out;
}

// ---------- Time Machine ----------
const gradeRank = { A: 0, B: 1, C: 2, D: 3 };
function reconstruct(pid, asOf) {
  const H = D.HISTORY[pid]; if (!H) return null;
  const t = Date.parse(asOf);
  const nodes = H.nodes.filter(n => Date.parse(n.from) <= t && (!n.to || t < Date.parse(n.to)));
  const evs = H.events.filter(e => Date.parse(e.effective) <= t);
  const rows = nodes.map(n => {
    let st = null, by = null;
    for (const e of evs) { if (e.node === n.id && e.state) { st = e.state; by = e; } if (e.also && e.also.node === n.id) { st = e.also.state; by = e; } }
    return { node: n, state: st, by: by && { id: by.id, grade: by.grade, type: by.type } };
  });
  return { asOf, rows, grade: evs.reduce((g, e) => gradeRank[e.grade] > gradeRank[g] ? e.grade : g, 'A'), gaps: evs.filter(e => e.gap), flags: evs.filter(e => e.flag), before1996: t < Date.parse('1996-01-01') };
}

// ---------- KPIs ----------
function kpis(w) {
  const served = db.prepare('SELECT * FROM served WHERE world = ?').all(w);
  const holders = [...new Set(served.map(s => s.holder))];
  const share = holders.length ? holders.filter(smallMarginal).length / holders.length : null;
  const loans = consents(w, "AND purpose IN ('P01','P02') AND first_fetch IS NOT NULL");
  const mins = loans.map(c => (c.first_fetch - c.created) / 60e3).sort((a, b) => a - b);
  const wr = db.prepare('SELECT blocked, tier0 FROM worlds WHERE id = ?').get(w);
  const count = (sql, ...a) => db.prepare(sql).get(w, ...a).n;
  return {
    personalServed: served.length, consentIntegrity: served.length ? 1 : null, blocked: wr.blocked, tier0: wr.tier0,
    holdersServed: holders.length, inclusionShare: share, inclusionRatio: share === null ? null : share / 0.856,
    medianMinutes: mins.length ? mins[Math.floor((mins.length - 1) / 2)] : null, loans: loans.length,
    activeConsents: count("SELECT COUNT(*) n FROM consents WHERE world = ? AND status = 'Active'"),
    openAlerts: count("SELECT COUNT(*) n FROM alerts WHERE world = ? AND status = 'Open'"),
    waitingReviews: count("SELECT COUNT(*) n FROM reviews WHERE world = ? AND status = 'Waiting'"),
    grievances: count("SELECT COUNT(*) n FROM grievances WHERE world = ? AND status = 'Open'")
  };
}

module.exports = {
  D, START, iso, nice, fmtArea, sqft, ha, parcel, holder, holderHa, smallMarginal,
  createWorld, worldExists, resetWorld, pruneWorlds, now, advance, bump, lic, licensees, keyFor, byKey,
  audit, verifyChain, tamper, notify, T, violation, reinstate, consent, consentByArtefact, consents, expireSweep, pending,
  answer, reconstruct, kpis, sign, verify, rid
};

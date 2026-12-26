// First-party app API: /api/app. Cookie session; demo sign-in for each role.
const express = require('express');
const S = require('../service');
const C = require('../core');
const { db } = require('../db');
const { kid } = require('../crypto');
const D = C.D;

const r = express.Router();
const DEMO_OTP = '482913';

const persona = role => {
  if (!role) return null;
  if (role === 'officer') return { type: 'officer', id: 'OFFICER', name: 'Circle Officer, North Lakhimpur' };
  const [type, id] = role.split(':');
  if (type === 'holder') return { type, id, name: C.holder(id)?.name };
  if (type === 'builder') return { type, id, name: D.LICENSEES.find(l => l.id === id)?.name };
  return null;
};
const need = type => (req, res, next) => {
  const p = persona(req.sess.role);
  if (!p || p.type !== type) return res.status(401).json({ error: 'sign_in', message: `Sign in as ${type === 'officer' ? 'a Department officer' : type === 'holder' ? 'a landholder' : 'a bank or startup'} to see this.` });
  req.p = p; next();
};
const logApp = (req, actor, method, path, body, out) => db.prepare('INSERT INTO api_log (id, world, at, actor, method, path, req, status, res) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  .run(C.rid('REQ'), req.w, Date.now(), actor, method, path, JSON.stringify({ body }), out.status, JSON.stringify(out.body));
const send = (res, out) => res.status(out.status).json(out.body);

// ---------- session ----------
r.get('/session', (req, res) => { const t = C.now(req.w); res.json({ persona: persona(req.sess.role), clock: t, clockText: C.nice(t), kid }); });

r.get('/reference', (req, res) => res.json({
  holders: D.HOLDERS.map(({ id, name, village, district, lang, mobile }) => ({ id, name, village, district, lang, mobile })),
  licensees: D.LICENSEES.map(({ id, name, kind, purposes }) => ({ id, name, kind, purposes })),
  purposes: D.PURPOSES, fields: D.FIELDS, landClass: D.LAND_CLASS, patta: D.PATTA, geo: D.GEO,
  parcels: D.PARCELS.filter(p => !p.decoy).map(p => ({ id: p.id, ulpin: p.ulpin, district: p.district, circle: p.circle, village: p.village, dag: p.dag, stale: !!p.stale, history: !!D.HISTORY[p.id], chapterX: p.chapterX, illustrativeBelt: !!p.illustrativeBelt, holderIds: p.holders.map(h => h.id).filter(Boolean) })),
  histories: Object.entries(D.HISTORY).map(([id, h]) => ({ id, ulpin: C.parcel(id).ulpin, title: h.title }))
}));

r.post('/otp', (req, res) => {
  const h = C.holder(req.body?.holder); if (!h) return res.status(404).json({ error: 'not_found', message: 'Unknown landholder.' });
  res.json({ sent_to: h.mobile, demo_otp: DEMO_OTP, note: 'In the pilot this code goes by SMS. Here it is shown so you can sign in.' });
});
r.post('/login', (req, res) => {
  const { role, id, otp } = req.body || {};
  if (role === 'holder') {
    if (!C.holder(id)) return res.status(404).json({ error: 'not_found', message: 'Unknown landholder.' });
    if (otp !== DEMO_OTP) return res.status(401).json({ error: 'bad_otp', message: 'That code is not right. The demo code is shown on screen.' });
    req.setRole('holder:' + id);
  } else if (role === 'builder') {
    if (!D.LICENSEES.find(l => l.id === id)) return res.status(404).json({ error: 'not_found', message: 'Unknown organisation.' });
    req.setRole('builder:' + id);
  } else if (role === 'officer') req.setRole('officer');
  else return res.status(400).json({ error: 'bad_role', message: 'Role is holder, builder or officer.' });
  res.json({ persona: persona(req.sess.role) });
});
r.post('/logout', (req, res) => { req.setRole(null); res.json({ ok: true }); });

// ---------- landholder ----------
r.get('/holder', need('holder'), (req, res) => {
  const w = req.w, h = C.holder(req.p.id);
  C.expireSweep(w);
  const plots = D.PARCELS.filter(p => !p.decoy && p.holders.some(x => x.id === h.id)).map(p => ({
    id: p.id, ulpin: p.ulpin, village: p.village, circle: p.circle, district: p.district, dag: p.dag, patta: p.patta, pattaType: D.PATTA[p.pattaType],
    area: C.fmtArea(p.area), hectare: +C.ha(p.area).toFixed(2), landClass: D.LAND_CLASS[p.cls], share: p.holders.find(x => x.id === h.id).share,
    chapterX: p.chapterX, illustrativeBelt: !!p.illustrativeBelt, charges: p.charges, pending: C.pending(w, p.id), history: !!D.HISTORY[p.id]
  }));
  const inbox = db.prepare('SELECT * FROM outbox WHERE world = ? AND holder = ? ORDER BY at DESC, rowid DESC').all(w, h.id);
  const list = C.consents(w, 'AND holder = ?', h.id).map(c => {
    const L = C.lic(w, c.licensee), p = C.parcel(c.parcel), msg = inbox.find(m => m.consent === c.id);
    return { id: c.id, status: c.status, org: L.name, purpose: D.PURPOSES[c.purpose].name, fields: c.fields.map(f => D.FIELDS[f].label), plot: `dag ${p.dag}, ${p.village}`, hours: c.hours,
      notice: msg?.text, noticeEn: msg?.en, expires: c.artefact?.expires_at, channel: c.channel, deleteBy: c.delete_by && C.nice(c.delete_by), fetches: c.fetches };
  });
  const heirOf = D.PARCELS.filter(p => C.pending(w, p.id).some(a => a.by === h.name && /inheritance/i.test(a.type)))
    .map(p => ({ id: p.id, ulpin: p.ulpin, dag: p.dag, village: p.village, ref: C.pending(w, p.id).find(a => a.by === h.name).ref, recordedHolder: p.holders[0].name }));
  res.json({ holder: { ...h, smallMarginal: C.smallMarginal(h.id), hectare: +C.holderHa(h.id).toFixed(2) }, plots, requests: list, inbox: inbox.map(m => ({ ...m, atText: C.nice(m.at) })), heirOf });
});
r.post('/holder/consents/:id/:decision', need('holder'), (req, res) => {
  const c = C.consent(req.w, req.params.id);
  if (!c || c.holder !== req.p.id) return res.status(404).json({ error: 'not_found', message: 'No such request for you.' });
  const counter = req.body?.channel === 'counter';
  if (req.params.decision === 'approve' && !counter && req.body?.otp !== DEMO_OTP) return res.status(401).json({ error: 'bad_otp', message: 'Enter the 6-digit code sent to your phone.' });
  const out = S.decide(req.w, counter ? 'COUNTER' : req.p.id, c.id, req.params.decision);
  logApp(req, counter ? 'COUNTER' : req.p.id, 'POST', `/v1/consent/${c.id}/${req.params.decision}`, req.body || {}, out);
  send(res, out);
});
r.post('/holder/grievance', need('holder'), (req, res) => send(res, S.grievance(req.w, req.p.id, req.body?.text || 'Complaint')));

// ---------- builder ----------
r.get('/builder', need('builder'), (req, res) => {
  const w = req.w; C.expireSweep(w);
  const L = C.lic(w, req.p.id);
  const reqs = C.consents(w, 'AND licensee = ?', L.id).map(c => ({ id: c.id, status: c.status, purpose: c.purpose, purposeName: D.PURPOSES[c.purpose].name, holder: C.holder(c.holder).name, ulpin: C.parcel(c.parcel).ulpin, plot: `dag ${C.parcel(c.parcel).dag}, ${C.parcel(c.parcel).village}`, artefactId: c.artefact?.artefact_id, fetches: c.fetches, expires: c.artefact?.expires_at }));
  const served = db.prepare('SELECT COUNT(*) n FROM served WHERE world = ? AND licensee = ?').get(w, L.id).n;
  res.json({ licence: { ...L, fee: L.smallHolderService ? 'Waived: small-holder service' : 'Rs 15 per verified answer (indicative)', served }, apiKey: C.keyFor(w, L.id), requests: reqs });
});

// ---------- department ----------
r.get('/dept', need('officer'), (req, res) => {
  const w = req.w; C.expireSweep(w);
  const served = db.prepare('SELECT licensee, COUNT(*) n FROM served WHERE world = ? GROUP BY licensee').all(w);
  res.json({
    kpis: C.kpis(w),
    register: C.licensees(w).map(l => ({ ...l, served: served.find(s => s.licensee === l.id)?.n || 0 })),
    alerts: db.prepare('SELECT * FROM alerts WHERE world = ? ORDER BY at DESC, rowid DESC').all(w).map(a => ({ ...a, atText: C.nice(a.at), org: C.lic(w, a.licensee).name })),
    reviews: db.prepare('SELECT * FROM reviews WHERE world = ? ORDER BY at DESC, rowid DESC').all(w).map(v => ({ ...v, atText: C.nice(v.at), title: D.HISTORY[v.parcel].title, ulpin: C.parcel(v.parcel).ulpin,
      requesterName: C.lic(w, v.requester)?.name || C.holder(v.requester)?.name || v.requester, flags: D.HISTORY[v.parcel].events.filter(e => e.flag).map(e => ({ date: e.effective, flag: e.flag })) })),
    grievances: db.prepare('SELECT * FROM grievances WHERE world = ? ORDER BY at DESC').all(w).map(g => ({ ...g, atText: C.nice(g.at), dueText: C.nice(g.due), holderName: C.holder(g.holder).name })),
    audit: db.prepare('SELECT * FROM audit WHERE world = ? ORDER BY seq DESC LIMIT 80').all(w), kid
  });
});
r.post('/dept/reviews/:id', need('officer'), (req, res) => send(res, S.review(req.w, req.params.id, req.body?.decision)));
r.post('/dept/licensees/:id/reinstate', need('officer'), (req, res) => { C.reinstate(req.w, req.params.id); res.json({ ok: true }); });
r.post('/dept/audit/verify', need('officer'), (req, res) => res.json(C.verifyChain(req.w)));
r.post('/dept/audit/tamper', need('officer'), (req, res) => { C.tamper(req.w); res.json({ ok: true }); });
r.post('/dept/simulate-application', need('officer'), (req, res) => send(res, S.fileApplication(req.w, 'P7', 'Unknown applicant')));

// ---------- Time Machine for signed-in officers and holders ----------
r.get('/history/:ulpin', (req, res) => {
  const p = persona(req.sess.role);
  if (!p || p.type === 'builder') return res.status(401).json({ error: 'sign_in', message: p ? 'Builders call GET /api/v1/history/{ulpin} with their API key and a P05 consent.' : 'Sign in first.' });
  const actor = p.type === 'officer' ? 'OFFICER' : p.id;
  const ref = p.type === 'holder' ? C.pending(req.w, C.parcel(req.params.ulpin)?.id || '').find(a => a.by === p.name && /inheritance/i.test(a.type))?.ref : null;
  const out = S.history(req.w, actor, req.params.ulpin, req.query.asOf, ref ? 'inheritance application ' + ref : null);
  logApp(req, actor, 'GET', `/v1/history/${req.params.ulpin}`, { asOf: req.query.asOf }, out);
  send(res, out);
});

// ---------- demo controls & stats ----------
r.get('/stats', (req, res) => res.json({ ...C.kpis(req.w), clockText: C.nice(C.now(req.w)) }));
r.get('/log', (req, res) => res.json(db.prepare('SELECT * FROM api_log WHERE world = ? ORDER BY at DESC, rowid DESC LIMIT 80').all(req.w)
  .map(x => ({ ...x, req: JSON.parse(x.req), res: JSON.parse(x.res), actorName: C.lic(req.w, x.actor)?.name || C.holder(x.actor)?.name || (x.actor === 'OFFICER' ? 'Circle Officer' : x.actor === 'COUNTER' ? 'Assisted counter' : x.actor) }))));
r.post('/demo/reset', (req, res) => { const old = req.w; req.newWorld(); C.resetWorld(old); res.json({ ok: true }); });
r.post('/demo/clock', (req, res) => { const d = Math.max(0, Math.min(30, +req.body?.days || 0)); C.advance(req.w, d * 86400e3); C.expireSweep(req.w); res.json({ clockText: C.nice(C.now(req.w)) }); });

module.exports = r;

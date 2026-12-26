// Gateway operations. Each returns { status, body } and writes the audit log.
const C = require('./core');
const { db } = require('./db');
const D = C.D;

const err = (status, error, message, extra = {}) => ({ status, body: { error, message, ...extra } });
const rates = new Map(); // `${world}:${licensee}` -> timestamps (real time)
function rateOk(w, l) {
  const k = w + ':' + l, t = Date.now();
  const a = (rates.get(k) || []).filter(x => t - x < 60000); a.push(t); rates.set(k, a);
  return a.length <= 20;
}

// Licence gate: who may call live endpoints
function gate(w, licId) {
  const L = C.lic(w, licId);
  if (!L) return err(401, 'unauthenticated', 'Unknown API key.');
  if (L.status === 'Sandbox') return err(403, 'not_certified', 'This licence is still in the sandbox. Pass the certification tests before making live requests.');
  if (L.status === 'Suspended') { C.audit(w, { actor: licId, action: 'call', result: 'refused: licence suspended' }); return err(403, 'licence_suspended', 'Licence suspended. Contact the Land Data Rails Unit.'); }
  return null;
}

function facts(w, licId, ulpin) {
  const g = licId && gate(w, licId); if (g) return g;
  if (licId && !rateOk(w, licId)) {
    C.bump(w, 'blocked'); C.audit(w, { actor: licId, action: 'facts', target: ulpin, result: 'refused: rate limit' });
    C.violation(w, licId, 'Bulk extraction', 'More than 20 calls in a minute', 'severe');
    return err(429, 'rate_limited', 'More than 20 calls a minute. Scraping is prohibited.');
  }
  const p = C.parcel(ulpin); if (!p) return err(404, 'not_found', 'No parcel with that ULPIN.');
  if (p.decoy && licId) {
    C.bump(w, 'blocked'); C.audit(w, { actor: licId, action: 'facts', target: p.ulpin, result: 'decoy record touched' });
    C.violation(w, licId, 'Decoy record accessed', `Decoy ${p.ulpin} is never shown to real users; touching it means scraping`, 'severe');
  }
  C.bump(w, 'tier0'); C.audit(w, { actor: licId || 'PUBLIC', action: 'facts', target: p.ulpin, purpose: 'tier 0', result: 'served' });
  return { status: 200, body: { ulpin: p.ulpin, location: `${p.district} · ${p.circle} circle · ${p.village} · dag ${p.dag}`, area: C.fmtArea(p.area), land_class: D.LAND_CLASS[p.cls], tier: 0, note: 'Tier 0 carries no names.' } };
}

function searchByName(w, licId, name) {
  C.bump(w, 'blocked'); C.audit(w, { actor: licId, action: 'search by name', target: name || '?', result: 'refused: prohibited use' });
  if (licId && C.lic(w, licId)) C.violation(w, licId, 'Search by person name', `Tried to list land held by “${name}”`, 'normal');
  return err(403, 'prohibited_use', 'Searching land by a person’s name is not allowed. Start from a parcel or a consenting holder.');
}

function villageList(w, licId, village) {
  const g = gate(w, licId); if (g) return g;
  const inBelt = D.PARCELS.some(p => p.village === village && p.chapterX);
  C.bump(w, 'blocked');
  if (inBelt) {
    C.audit(w, { actor: licId, action: 'area query', target: village, result: 'refused: protected area' });
    C.violation(w, licId, 'Area-wide query in a protected belt', `Listed all parcels of ${village}`, 'normal');
    return err(403, 'protected_area', 'Area-wide and holder-list queries are not allowed in notified tribal belts and blocks.');
  }
  C.audit(w, { actor: licId, action: 'area query', target: village, result: 'refused: bulk listing' });
  return err(403, 'bulk_not_allowed', 'Listing a whole village is bulk extraction. Request parcels one by one.');
}

function requestConsent(w, licId, b) {
  const g = gate(w, licId); if (g) return g;
  const L = C.lic(w, licId), P = D.PURPOSES[b.purpose];
  if (!P || !L.purposes.includes(b.purpose)) { C.audit(w, { actor: licId, action: 'consent request', result: 'refused: purpose not licensed' }); return err(403, 'purpose_not_licensed', `Your licence does not cover purpose ${b.purpose}.`); }
  const fields = Array.isArray(b.fields) && b.fields.length ? b.fields : P.fields;
  const extra = fields.filter(f => !P.fields.includes(f));
  if (extra.length) { C.audit(w, { actor: licId, action: 'consent request', result: 'refused: fields beyond purpose' }); return err(422, 'fields_beyond_purpose', `Purpose ${b.purpose} cannot receive: ${extra.map(f => D.FIELDS[f]?.label || f).join(', ')}.`); }
  const hours = Math.max(1, Math.min(+b.hours || P.maxHours, P.maxHours));
  const p = C.parcel(b.ulpin); if (!p || p.decoy) return err(404, 'not_found', 'No parcel with that ULPIN.');
  const h = D.HOLDERS.find(x => x.mobile === b.holder_mobile && p.holders.some(y => y.id === x.id));
  if (!h) { C.audit(w, { actor: licId, action: 'consent request', target: p.ulpin, result: 'refused: mobile not a recorded holder' }); return err(422, 'not_a_recorded_holder', 'That mobile number does not belong to a recorded holder of this plot. If the holder has died, heirs apply for mutation first.'); }
  const id = C.rid('CR'), t = C.now(w);
  db.prepare('INSERT INTO consents (id, world, licensee, purpose, parcel, holder, fields, hours, status, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, w, licId, b.purpose, p.id, h.id, JSON.stringify(fields), hours, 'Pending', t);
  const fieldsText = fields.map(f => D.FIELDS[f].label.replace(/ \(.*\)/, '').toLowerCase()).join(', ');
  const until = C.nice(t + hours * 3600e3);
  C.notify(w, h.id, 'request', C.T[h.lang](L.name, { ...P, fieldsText }, until), { consent: id, en: C.T.en(L.name, { ...P, fieldsText }, until) });
  C.audit(w, { actor: licId, action: 'consent request', target: p.ulpin, purpose: b.purpose, result: 'sent to holder ' + h.id });
  return { status: 201, body: { request_id: id, status: 'pending_holder', notice_language: { as: 'Assamese', bn: 'Bengali' }[h.lang], valid_for_hours: hours } };
}

function consentStatus(w, licId, id) {
  const c = C.consent(w, id); if (!c || c.licensee !== licId) return err(404, 'not_found', 'No such request for this key.');
  return { status: 200, body: { request_id: c.id, status: c.status.toLowerCase(), artefact: c.artefact, signature: c.signature, alg: c.signature ? 'ES256' : undefined } };
}

function decide(w, actor, id, decision) {
  C.expireSweep(w);
  const c = C.consent(w, id); if (!c) return err(404, 'not_found', 'No such request.');
  const counter = actor === 'COUNTER';
  if (!counter && actor !== c.holder) return err(403, 'not_data_principal', 'Only the holder, or the assisted counter on their behalf, can decide.');
  const L = C.lic(w, c.licensee), P = D.PURPOSES[c.purpose], p = C.parcel(c.parcel);
  if (decision === 'deny') {
    if (c.status !== 'Pending') return err(409, 'not_pending', 'Already decided.');
    db.prepare("UPDATE consents SET status = 'Refused', decided = ? WHERE id = ?").run(C.now(w), id);
    C.audit(w, { actor, action: 'consent refused', target: p.ulpin, purpose: c.purpose, result: id });
    return { status: 200, body: { request_id: id, status: 'refused' } };
  }
  if (decision === 'approve') {
    if (c.status !== 'Pending') return err(409, 'not_pending', 'Already decided.');
    C.advance(w, 6 * 60e3);
    const t = C.now(w);
    const art = {
      artefact_id: C.rid('CA'), version: '1.0', issuer: 'Revenue & DM Department, Assam (prototype)',
      data_principal: { ref: c.holder, mobile: C.holder(c.holder).mobile },
      requester: { licence: L.id, name: L.name }, purpose: { code: c.purpose, name: P.name }, fields: c.fields, parcels: [p.ulpin],
      frequency: P.kind === 'monitoring' ? 'up to 1 call a day' : P.kind === 'alerts' ? 'on change' : 'single use',
      issued_at: C.iso(t), expires_at: C.iso(t + c.hours * 3600e3),
      withdraw: `Reply STOP ${id.slice(3)} by SMS, tap Withdraw in the app, or visit the Circle Office`,
      channel: counter ? 'assisted counter' : 'holder phone (OTP)'
    };
    const sig = C.sign(art);
    db.prepare("UPDATE consents SET status = 'Active', decided = ?, channel = ?, artefact = ?, signature = ? WHERE id = ?").run(t, art.channel, JSON.stringify(art), sig, id);
    C.audit(w, { actor, action: 'consent granted', target: p.ulpin, purpose: c.purpose, result: art.artefact_id });
    return { status: 200, body: { artefact: art, signature: sig, alg: 'ES256' } };
  }
  if (decision === 'withdraw') {
    if (c.status !== 'Active') return err(409, 'not_active', 'Only an active consent can be withdrawn.');
    const t = C.now(w), by = t + 24 * 3600e3;
    db.prepare("UPDATE consents SET status = 'Withdrawn', withdrawn = ?, delete_by = ? WHERE id = ?").run(t, by, id);
    C.notify(w, c.holder, 'withdrawn', `You withdrew ${L.name}’s access. They must delete your data by ${C.nice(by)} unless a law requires them to keep it.`);
    C.audit(w, { actor, action: 'consent withdrawn', target: p.ulpin, purpose: c.purpose, result: c.artefact.artefact_id });
    return { status: 200, body: { artefact_id: c.artefact.artefact_id, status: 'withdrawn', builder_must_delete_by: C.iso(by) } };
  }
  return err(400, 'bad_decision', 'Use approve, deny or withdraw.');
}

function fetchRecord(w, licId, ulpin, artefactId) {
  C.expireSweep(w);
  const g = gate(w, licId); if (g) return g;
  if (!rateOk(w, licId)) { C.bump(w, 'blocked'); C.violation(w, licId, 'Bulk extraction', 'More than 20 calls in a minute', 'severe'); return err(429, 'rate_limited', 'Rate limit exceeded.'); }
  const p = C.parcel(ulpin); if (!p) return err(404, 'not_found', 'No parcel with that ULPIN.');
  const refuse = (why, code = 'consent_invalid') => { C.bump(w, 'blocked'); C.audit(w, { actor: licId, action: 'fetch record', target: p.ulpin, result: 'refused: ' + why }); return err(403, code, why); };
  const c = artefactId && C.consentByArtefact(w, artefactId);
  if (!c) return refuse('No valid consent artefact was cited. Personal data needs the holder’s consent.', 'consent_required');
  if (c.licensee !== licId) return refuse('This consent was given to another builder.');
  if (c.status === 'Withdrawn') return refuse('The holder withdrew this consent.', 'consent_withdrawn');
  if (c.status === 'Expired') return refuse('This consent has expired.', 'consent_expired');
  if (c.status !== 'Active') return refuse('Consent is not active.');
  if (!c.artefact.parcels.includes(p.ulpin)) return refuse('This consent does not cover that parcel.');
  if (!C.verify(c.artefact, c.signature)) return refuse('Consent signature failed verification.');
  if (D.PURPOSES[c.purpose].kind === 'one-time' && c.first_fetch) return refuse('Single-use consent already used.', 'consent_used');
  if (c.purpose === 'P05') return refuse('A title-history consent is used through the Time Machine, not for a record fetch.', 'wrong_endpoint');
  C.advance(w, 60e3);
  const t = C.now(w);
  const resp = {
    response_id: C.rid('RS'), consent: c.artefact.artefact_id, purpose: c.purpose, as_recorded_at: C.iso(t),
    record_version: require('./crypto').sha(p.ulpin + JSON.stringify(p) + JSON.stringify(C.pending(w, p.id))).slice(0, 16),
    data: C.answer(w, p, c.fields, c.holder),
    notice: 'Faithful copy of the Department’s record at the time stamped. Not a guarantee of title.'
  };
  const signature = C.sign(resp);
  db.prepare('UPDATE consents SET first_fetch = COALESCE(first_fetch, ?), fetches = fetches + 1 WHERE id = ?').run(t, c.id);
  db.prepare('INSERT INTO served (world, at, holder, licensee, purpose) VALUES (?, ?, ?, ?, ?)').run(w, t, c.holder, licId, c.purpose);
  C.notify(w, c.holder, 'receipt', `${C.lic(w, licId).name} viewed your land (dag ${p.dag}, ${p.village}) for a ${D.PURPOSES[c.purpose].name.toLowerCase()} at ${C.nice(t)}.`);
  C.audit(w, { actor: licId, action: 'fetch record', target: p.ulpin, purpose: c.purpose, result: 'served ' + resp.response_id });
  return { status: 200, body: { ...resp, signature, alg: 'ES256', kid: require('./crypto').kid } };
}

// actor: 'OFFICER' | holder id | licensee id
function history(w, actor, ulpin, asOf, legalInterest) {
  C.expireSweep(w);
  const p = C.parcel(ulpin); if (!p || !D.HISTORY[p.id]) return err(404, 'no_history', 'No reconstructed history for this parcel yet. Villages are indexed one at a time.');
  const isOfficer = actor === 'OFFICER', isHolder = !!C.holder(actor), isLic = !!C.lic(w, actor);
  let basis;
  if (isOfficer) basis = 'statutory: Circle Officer';
  else if (isHolder) {
    if (p.holders.some(h => h.id === actor)) basis = 'own land';
    else if (legalInterest && C.pending(w, p.id).some(a => /inheritance/i.test(a.type) && a.by === C.holder(actor).name)) basis = 'legal interest: ' + legalInterest;
    else return err(403, 'no_entitlement', 'Show your legal interest (for example, a pending inheritance application) to see an ancestor’s land.');
  } else if (isLic) {
    const g = gate(w, actor); if (g) return g;
    const c = C.consents(w, "AND licensee = ? AND status = 'Active' AND purpose = 'P05' AND parcel = ?", actor, p.id)[0];
    if (!c) return err(403, 'consent_required', 'Title history needs the current holder’s consent for purpose P05.');
    basis = 'consent ' + c.artefact.artefact_id;
  } else return err(401, 'unauthenticated', 'Sign in first.');
  if (p.chapterX && !isOfficer) {
    const rel = db.prepare("SELECT status FROM reviews WHERE world = ? AND parcel = ? AND requester = ? ORDER BY at DESC LIMIT 1").get(w, p.id, actor);
    if (!rel || rel.status !== 'Released') {
      if (!rel || rel.status === 'Refused') {
        db.prepare('INSERT INTO reviews (id, world, at, parcel, requester, basis, status) VALUES (?, ?, ?, ?, ?, ?, ?)').run(C.rid('RV'), w, C.now(w), p.id, actor, basis, 'Waiting');
        C.audit(w, { actor, action: 'history query', target: p.ulpin, result: 'held for officer review (protected area)' });
      }
      return { status: 202, body: { status: 'held_for_review', message: 'This plot is in a notified tribal belt or block. An officer reviews history requests before release.' } };
    }
  }
  const day = (asOf || '2027-07-12').slice(0, 10);
  const r = C.reconstruct(p.id, day), H = D.HISTORY[p.id];
  C.audit(w, { actor, action: 'history query', target: p.ulpin, purpose: 'tier 3', result: `served as of ${day}, grade ${r.grade}` });
  return { status: 200, body: {
    ulpin: p.ulpin, title: H.title, as_of: day, basis, grade: r.grade,
    label: 'NOT A CERTIFIED RECORD. Reconstruction for reference. Certified copies from the Circle Office.',
    positions: r.rows.map(x => ({ dag: x.node.dag, ...(x.state ? { holders: x.state.holders, area: C.fmtArea(x.state.area), land_class: D.LAND_CLASS[x.state.cls], patta: x.state.patta, from_event: x.by.id, event_grade: x.by.grade } : { holders: 'no entry found' }) })),
    gaps: r.gaps.map(g => ({ from: g.effective, to: g.until, note: g.src })), flags: r.flags.map(f => ({ date: f.effective, flag: f.flag })),
    ledger: H.events.map(e => ({ id: e.id, type: e.type, effective: e.effective, until: e.until, ordered: e.order, entered: e.entered, source: e.src, source_text: e.srcText, readers: e.readers, grade: e.grade, flag: e.flag, note: e.note, node: e.node, gap: !!e.gap, state: e.state && { ...e.state, area_text: C.fmtArea(e.state.area), hectare: +C.ha(e.state.area).toFixed(2), land_class: D.LAND_CLASS[e.state.cls] }, also: e.also && { node: e.also.node, state: { ...e.also.state, area_text: C.fmtArea(e.also.state.area), hectare: +C.ha(e.also.state.area).toFixed(2), land_class: D.LAND_CLASS[e.also.state.cls] } } })),
    lineage: { nodes: H.nodes, edges: H.edges }, script: H.script, unrecorded: H.unrecorded
  } };
}

function certify(w, licId) {
  const L = C.lic(w, licId); if (!L) return err(401, 'unauthenticated', 'Unknown API key.');
  if (L.status !== 'Sandbox') return { status: 200, body: { result: 'already certified', status: L.status } };
  const tests = ['Calls without consent are refused', 'Requests stay inside the purpose’s field list', 'Consent screen tested in Assamese and Bengali', 'NOT CERTIFIED label shown on derived views', 'Deletion on withdrawal within 24 hours', 'Security audit by a CERT-In empanelled auditor uploaded', 'Grievance officer named'];
  db.prepare("UPDATE licensees SET status = 'Active', quota = 100, certified = ? WHERE world = ? AND id = ?").run(C.iso(C.now(w)).slice(0, 10), w, licId);
  C.audit(w, { actor: licId, action: 'certification', target: licId, result: 'passed: starter quota 100/day' });
  return { status: 200, body: { result: 'certified', starter_quota_per_day: 100, tests: tests.map(t => ({ test: t, pass: true })) } };
}

function review(w, id, decision) {
  const r = db.prepare('SELECT * FROM reviews WHERE world = ? AND id = ?').get(w, id); if (!r) return err(404, 'not_found', 'No such review.');
  const status = decision === 'release' ? 'Released' : 'Refused';
  db.prepare('UPDATE reviews SET status = ?, decided = ? WHERE id = ?').run(status, C.now(w), id);
  C.audit(w, { actor: 'OFFICER', action: 'history review', target: C.parcel(r.parcel).ulpin, result: status });
  return { status: 200, body: { review: id, status } };
}

function fileApplication(w, pid, by) {
  const p = C.parcel(pid);
  db.prepare('INSERT INTO pending_apps (id, world, parcel, type, by, filed, ref) VALUES (?, ?, ?, ?, ?, ?, ?)').run(C.rid('PA'), w, p.id, 'Partition application', by, C.iso(C.now(w)).slice(0, 10), C.rid('MB4'));
  for (const h of p.holders) if (h.id) C.notify(w, h.id, 'alert', `A partition application was filed on your plot (dag ${p.dag}, ${p.village}) today by “${by}”. If you did not ask for this, tap Report or visit the Circle Office.`);
  C.audit(w, { actor: 'BASUNDHARA', action: 'application filed', target: p.ulpin, result: 'holder alerted free of charge' });
  return { status: 200, body: { ok: true } };
}

function grievance(w, holderId, text) {
  db.prepare('INSERT INTO grievances (id, world, at, holder, text, status, due) VALUES (?, ?, ?, ?, ?, ?, ?)').run(C.rid('GR'), w, C.now(w), holderId, String(text).slice(0, 500), 'Open', C.now(w) + 7 * 86400e3);
  C.audit(w, { actor: holderId, action: 'grievance', result: 'logged' });
  return { status: 201, body: { ok: true } };
}

module.exports = { facts, searchByName, villageList, requestConsent, consentStatus, decide, fetchRecord, history, certify, review, fileApplication, grievance, err };

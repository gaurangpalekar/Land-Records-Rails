import { esc, app, v1, http, store, toast, statusTag, gradeTag, signInPanel } from '../lib.js';

const st = { ulpin: 'AS08NL3104G318', who: 'H1', purpose: null, fields: null, hours: 72, verify: '' };

export async function render() {
  const p = store.session.persona;
  if (!p || p.type !== 'builder') return `<section class="wrap pad">${signInPanel('builder', 'The builder portal', 'Sign in as a bank, startup or government app to ask landholders for consent and receive signed answers from the Department.')}</section>`;
  const ref = store.ref, d = (await app.get('/builder')).body, L = d.licence;
  store.key = d.apiKey;
  if (!st.purpose || !L.purposes.includes(st.purpose)) { st.purpose = L.purposes[0]; st.fields = null; st.hours = Math.min(72, ref.purposes[st.purpose].maxHours); }
  const P = ref.purposes[st.purpose], chosen = st.fields || P.fields;
  const r = store.lastResp;
  const hoursOpts = [24, 72, 168, 720, 8760].filter(x => x <= P.maxHours);
  const holderOpts = ref.holders;
  return `<section class="wrap pad">
  <div class="apphead"><div><p class="lbl">Builder portal · ${esc(L.kind)}</p><h1>${esc(L.name)}</h1></div><div class="row">${statusTag(L.status)}<span class="tag">${L.served} answer${L.served === 1 ? "" : "s"} served</span></div></div>
  <div class="side2l">
    <aside style="display:grid;gap:18px">
      <div class="card"><h3>Licence</h3><table><tbody>
        <tr><td class="mute">Purposes</td><td>${L.purposes.map(x => esc(x + ' · ' + ref.purposes[x].name)).join('<br>')}</td></tr>
        <tr><td class="mute">Quota</td><td>${L.quota} calls a day</td></tr><tr><td class="mute">Certified</td><td>${esc(L.certified || 'Not yet')}</td></tr>
        <tr><td class="mute">Fee</td><td>${esc(L.fee)}</td></tr><tr><td class="mute">Violations</td><td>${L.violations}</td></tr></tbody></table>
        ${L.status === 'Sandbox' ? `<p class="note" style="margin-top:12px">You are in the sandbox. Live calls are refused until you pass certification.</p><button class="pri" data-act="certify">Run certification tests</button>` : ''}
        ${L.status === 'Suspended' ? `<p class="note bad" style="margin-top:12px">Licence suspended. The Department’s Access Review Board can reinstate it.</p>` : ''}</div>
      <div class="card"><h3>Connection</h3><p class="small" style="margin:0"><span class="tag ok">Connected</span> to the Department’s land-record gateway with your licence credentials. Every request below is a live, logged call.</p></div>
      <div class="card"><h3>Try to break the rules</h3><p class="tiny mute">Each attempt is a real request to the gateway. The Department console shows what happens.</p>
        <div style="display:grid;gap:8px">
          <button data-act="misName">Search land by a person’s name</button>
          <button data-act="misScrape">Pull 25 plots in a loop</button>
          <button data-act="misArea">List every plot in Ajaraguri*</button>
          <button data-act="misNoConsent">Fetch Rupa’s record without consent</button>
          <button data-act="misFields">Ask for holder names on a crop-loan check</button>
        </div><p class="tiny mute" style="margin-top:10px">* A protected belt in this demo, for illustration.</p></div>
    </aside>
    <div style="display:grid;gap:18px">
      ${r ? result(r) : ''}
      <div class="card"><h2 style="font-size:26px">Ask a landholder for consent</h2>
        <p class="mute">The applicant gives you their plot and mobile number. The purpose you pick decides which fields you may ask for and the longest access allowed.</p>
        <div class="grid2" style="gap:14px">
          <label class="f" style="grid-column:1/-1">Plot (ULPIN)<select data-bind="ulpin" id="fPlot">${ref.parcels.map(x => `<option value="${x.ulpin}" ${x.ulpin === st.ulpin ? 'selected' : ''}>${esc(x.village)} · dag ${esc(x.dag)} · ${x.ulpin}${x.stale ? ' (recorded holder has died)' : ''}</option>`).join('')}</select></label>
          <label class="f">Applicant’s mobile<select data-bind="who" id="fWho">${holderOpts.map(x => `<option value="${x.id}" ${x.id === st.who ? 'selected' : ''}>${esc(x.mobile)} · ${esc(x.name)}</option>`).join('')}</select></label>
          <label class="f">Purpose<select data-bind="purpose" id="fPurpose">${L.purposes.map(x => `<option value="${x}" ${x === st.purpose ? 'selected' : ''}>${x} · ${esc(ref.purposes[x].name)}</option>`).join('')}</select></label>
          <div style="grid-column:1/-1"><p class="lbl">Fields (untick what you do not need)</p><div class="fl">${Object.entries(ref.fields).map(([f, def]) => { const ok = P.fields.includes(f); return `<label class="${ok ? '' : 'no'}"><input type="checkbox" data-act="field" data-v="${f}" ${ok && chosen.includes(f) ? 'checked' : ''} ${ok ? '' : 'disabled'}> ${esc(def.label)}</label>`; }).join('')}</div></div>
          <label class="f">Valid for<select data-bind="hours" id="fHours">${hoursOpts.map(x => `<option value="${x}" ${+st.hours === x ? 'selected' : ''}>${x < 48 ? x + ' hours' : x < 720 ? x / 24 + ' days' : x < 8760 ? '30 days' : '12 months'}</option>`).join('')}</select></label>
          <div style="display:flex;align-items:end"><button class="pri" data-act="send" ${['Sandbox', 'Suspended'].includes(L.status) ? 'disabled' : ''}>Send consent request</button></div>
        </div></div>
      <div class="card"><h3>Your requests</h3>${d.requests.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Request</th><th>Holder</th><th>Purpose</th><th>Status</th><th></th></tr></thead><tbody>
        ${d.requests.map(c => `<tr><td class="mono">${c.id}</td><td>${esc(c.holder)}<br><span class="tiny mute">${esc(c.plot)}</span></td><td>${esc(c.purposeName)}</td><td>${statusTag(c.status)}${c.fetches ? ` <span class="tiny mute">${c.fetches} fetch</span>` : ''}</td>
          <td><div class="row">${c.artefactId ? (c.purpose === 'P05' ? `<button data-act="fetchHist" data-v="${c.ulpin}">Fetch title history</button>` : `<button data-act="fetch" data-v="${c.ulpin}" data-a="${c.artefactId}">Fetch record</button>`) : ''}<button class="link" data-act="status" data-v="${c.id}">Status</button></div></td></tr>`).join('')}</tbody></table></div>` : '<p class="mute">No requests yet.</p>'}</div>
    </div></div></section>`;
}

const show = (label, res) => { store.lastResp = { label, ...res }; st.verify = ''; toast(`${label}: ${outcome(res.status).text}${res.body.message ? '. ' + res.body.message : ''}`); window.scrollTo({ top: 0, behavior: 'smooth' }); };

export const actions = {
  field: d => { const f = st.fields || [...store.ref.purposes[st.purpose].fields]; st.fields = f.includes(d.v) ? f.filter(x => x !== d.v) : [...f, d.v]; },
  send: async () => {
    const h = store.ref.holders.find(x => x.id === st.who);
    const body = { purpose: st.purpose, ulpin: st.ulpin, holder_mobile: h.mobile, fields: st.fields || store.ref.purposes[st.purpose].fields, hours: +st.hours };
    show('Consent request', await v1(store.key, 'POST', '/consent/requests', body));
  },
  status: async d => show('Consent status', await v1(store.key, 'GET', `/consent/requests/${d.v}`)),
  fetch: async d => show('Signed record', await v1(store.key, 'GET', `/records/${d.v}?consent=${d.a}`)),
  fetchHist: async d => show('Title history', await v1(store.key, 'GET', `/history/${d.v}?asOf=2027-07-12`)),
  certify: async () => show('Certification', await v1(store.key, 'POST', '/sandbox/certify')),
  verify: async () => { const { signature, alg, kid, ...payload } = store.lastResp.body; const r = await http('POST', '/api/v1/verify', { payload, signature }); st.verify = r.body.valid ? 'Valid: signed with the Department’s published key' : 'Invalid signature'; },
  verifyTamper: async () => { const { signature, alg, kid, ...payload } = structuredClone(store.lastResp.body); if (payload.data) payload.data[Object.keys(payload.data)[0]] = 'EDITED'; else payload.as_recorded_at = 'EDITED'; const r = await http('POST', '/api/v1/verify', { payload, signature }); st.verify = r.body.valid ? 'Valid (unexpected)' : 'Invalid: a value changed after signing, so the check fails'; },
  misName: async () => show('Name search', await v1(store.key, 'GET', '/search?name=Rupa%20Gogoi')),
  misScrape: async () => { let last; for (let i = 0; i < 25; i++) { const pl = ['AS08NL3104G318', 'AS08NL3107C091', 'AS08NL3107C204', 'AS08NL3101A056', 'AS08NL3108M012', 'AS22HK2104B133', 'AS22HK2106C057', 'AS22HK2103J020', 'AS22HK2102G301', 'AS08NL3199Z999'][i % 10]; last = await v1(store.key, 'GET', `/parcels/${pl}/facts`); if (last.body.error === 'licence_suspended') break; } show('Loop of 25 plots', last); },
  misArea: async () => show('Village listing', await v1(store.key, 'GET', '/villages/Ajaraguri/parcels')),
  misNoConsent: async () => show('Fetch without consent', await v1(store.key, 'GET', '/records/AS08NL3104G318')),
  misFields: async () => { const body = { purpose: 'P01', ulpin: 'AS08NL3104G318', holder_mobile: '98XXXXX214', fields: ['ulpin', 'holder_name'], hours: 72 }; show('Extra fields', await v1(store.key, 'POST', '/consent/requests', body)); }
};
export function onChange(el) {
  const k = el.dataset.bind; st[k] = el.value;
  if (k === 'purpose') { st.fields = null; st.hours = Math.min(72, store.ref.purposes[el.value].maxHours); }
  if (k === 'ulpin') { const pl = store.ref.parcels.find(x => x.ulpin === el.value); if (pl.holderIds[0]) st.who = pl.holderIds[0]; }
}

// ---------- plain-language result card ----------
const OUT = { 200: ['Done', 'ok'], 201: ['Sent', 'ok'], 202: ['Held for review', 'warn'], 400: ['Not valid', 'bad'], 401: ['Not signed in', 'bad'], 403: ['Refused', 'bad'], 404: ['Not found', 'bad'], 409: ['Not allowed now', 'bad'], 422: ['Rejected', 'bad'], 429: ['Too many requests', 'bad'] };
function outcome(s) { const o = OUT[s] || (s < 300 ? ['Done', 'ok'] : ['Refused', 'bad']); return { text: o[0], cls: o[1] }; }
const LABELS = { ulpin: 'Plot ID (ULPIN)', location: 'Location', area: 'Area', land_class: 'Land class', is_recorded_holder: 'Applicant is a recorded holder', share: 'Applicant’s share', holders: 'Recorded holders', patta_type: 'Patta type', charges: 'Recorded charges', pending_applications: 'Pending applications', tribal_belt_or_block: 'In a tribal belt or block', holding_under_2ha: 'Holding under 2 hectares' };
const STATUS = { pending_holder: 'Waiting for the holder', pending: 'Waiting for the holder', active: 'Allowed by the holder', refused: 'Refused by the holder', withdrawn: 'Withdrawn by the holder', expired: 'Expired', used: 'Used' };
const cap = t => typeof t === 'string' && t ? t[0].toUpperCase() + t.slice(1) : t;
const bkl = t => { const m = /^(\d+)B-(\d+)K-(\d+)L$/.exec(t || ''); return m ? `${m[1]} bigha ${m[2]} katha ${m[3]} lessa` : t; };
function val(v) {
  if (v === true) return 'Yes'; if (v === false) return 'No'; if (v == null || v === '') return '–';
  if (Array.isArray(v)) return v.map(x => typeof x === 'object' ? Object.values(x).filter(Boolean).map(esc).join(' · ') : esc(x)).join('<br>');
  if (typeof v === 'object') return v.recorded ? `${esc(bkl(v.recorded))} <span class="mute">(${v.hectare} ha · ${Number(v.sq_ft).toLocaleString('en-IN')} sq ft)</span>` : Object.values(v).map(esc).join(' · ');
  return esc(cap(bkl(v)));
}
const kv = rows => `<table class="kvt"><tbody>${rows.filter(([, v]) => v !== undefined).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
function result(r) {
  const b = r.body, o = outcome(r.status), ref = store.ref;
  let main = '';
  if (r.status >= 300 && r.status !== 202) main = `<p style="margin:0">${esc(b.message || 'The gateway refused this request.')}</p>`;
  else if (b.data) main = `${kv(Object.entries(b.data).map(([k, v]) => [LABELS[k] || k, val(v)]))}
      <p class="tiny mute" style="margin:12px 0 0">Reference ${esc(b.response_id)} · ${esc(ref.purposes[b.purpose]?.name || '')} · as recorded at ${esc((b.as_recorded_at || '').replace('T', ' ').slice(0, 16))} · record version ${esc(b.record_version)}</p>
      <p class="note small" style="margin-top:10px">${esc(b.notice)}</p>`;
  else if (b.positions) main = `<div class="row" style="margin-bottom:8px">${gradeTag(b.grade)}<span class="small">${esc(b.title)} · as of ${esc(b.as_of)}</span></div>
      ${kv(b.positions.map(x => ['Dag ' + x.dag, `${val(x.holders)}${x.area ? ` · ${val(x.area)} · ${val(x.land_class)}` : ''}`]))}
      <p class="note small" style="margin-top:10px">${esc(b.label)}</p><a class="btn" style="margin-top:10px" href="/time-machine" data-link>Open the full history in the Time Machine</a>`;
  else if (b.status === 'held_for_review') main = `<p style="margin:0">${esc(b.message)}</p>`;
  else if (b.tests) main = `<p style="margin:0 0 8px">Certified. Starter quota: ${b.starter_quota_per_day} requests a day.</p><ul class="small" style="margin:0">${b.tests.map(t => `<li>${esc(t.test)}: passed</li>`).join('')}</ul>`;
  else if (b.result) main = `<p style="margin:0">Already certified.</p>`;
  else if (b.request_id && r.status === 201) main = kv([['Reference', `<span class="mono">${esc(b.request_id)}</span>`], ['Status', esc(STATUS[b.status] || b.status)], ['Holder is notified in', esc(b.notice_language)], ['Valid for, once allowed', b.valid_for_hours < 48 ? b.valid_for_hours + ' hours' : Math.round(b.valid_for_hours / 24) + ' days']]);
  else if (b.request_id) main = kv([['Reference', `<span class="mono">${esc(b.request_id)}</span>`], ['Status', esc(STATUS[b.status] || b.status)], ...(b.artefact ? [['Consent', `<span class="mono">${esc(b.artefact.artefact_id)}</span>, signed by the Department`], ['Purpose', esc(b.artefact.purpose?.name)], ['Fields', b.artefact.fields.map(f => esc(ref.fields[f]?.label || f)).join(', ')]] : [])]);
  else if (b.location) main = `${kv([['Plot ID (ULPIN)', esc(b.ulpin)], ['Location', esc(b.location)], ['Area', esc(bkl(b.area))], ['Land class', esc(b.land_class)]])}<p class="tiny mute" style="margin:10px 0 0">${esc(b.note || '')}</p>`;
  else main = `<p style="margin:0">${esc(b.message || 'Done.')}</p>`;
  const signed = b.signature && b.data;
  return `<div class="card"><div class="row between" style="margin-bottom:12px"><h3 style="margin:0">${esc(r.label)}</h3><span class="tag ${o.cls}">${o.text}</span></div>${main}
    ${signed ? `<div class="sig"><p class="small" style="margin:0"><b>Signed by the Department</b> <span class="mute">· key ${esc(b.kid || '')}</span></p><div class="row" style="margin-top:10px"><button data-act="verify">Verify signature</button><button data-act="verifyTamper">Change one value, then verify</button>${st.verify ? `<span class="tag ${st.verify.startsWith('Valid') ? 'ok' : 'bad'}">${esc(st.verify)}</span>` : ''}</div></div>` : ''}</div>`;
}

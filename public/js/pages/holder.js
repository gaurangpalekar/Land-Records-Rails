import { esc, app, store, qs, toast, statusTag, signInPanel } from '../lib.js';

const LANG = { as: { allow: 'অনুমতি দিয়ক', refuse: 'নাকচ কৰক', name: 'Assamese' }, bn: { allow: 'অনুমতি দিন', refuse: 'প্রত্যাখ্যান করুন', name: 'Bengali' } };
const st = { otpFor: null, showEn: {} };

export async function render() {
  const p = store.session.persona;
  if (!p || p.type !== 'holder') return `<section class="wrap pad">${signInPanel('holder', 'The landholder app', 'Sign in as a landholder to see your plots, approve or refuse requests, and see who viewed your land.')}</section>`;
  const d = (await app.get('/holder')).body, h = d.holder, L = LANG[h.lang];
  const tab = qs().tab || (d.requests.some(r => r.status === 'Pending') ? 'requests' : 'land');
  const pending = d.requests.filter(r => r.status === 'Pending');
  const tabs = [['land', 'My land'], ['requests', `Requests${pending.length ? ' (' + pending.length + ')' : ''}`], ['viewed', 'Who viewed'], ['permissions', 'Permissions'], ['messages', 'Messages'], ['history', 'History']];
  let body = '';
  if (tab === 'land') {
    const alerts = d.inbox.filter(m => m.kind === 'alert');
    body = `${alerts.map(a => `<div class="note bad" style="margin-bottom:14px"><b>Alert</b> · ${esc(a.atText)}<p style="margin:4px 0 8px">${esc(a.text)}</p><button data-act="report">Report a problem</button></div>`).join('')}
      ${d.heirOf.map(x => `<div class="note" style="margin-bottom:14px">Dag ${esc(x.dag)} in ${esc(x.village)} is still recorded in the name of ${esc(x.recordedHolder)}. Your inheritance application ${esc(x.ref)} is pending. <a href="/time-machine?plot=${x.id}" data-link>See the chain to 1996</a></div>`).join('')}
      <div class="grid2">${d.plots.map(pl => `<div class="plot"><div class="row between"><b style="font-size:18px">Dag ${esc(pl.dag)} · ${esc(pl.village)}</b>${pl.chapterX ? '<span class="tag acc">Tribal belt*</span>' : ''}</div>
        <div class="kv"><span>Area</span><b>${esc(pl.area)} (${pl.hectare} ha)</b><span>Land class</span><b>${esc(pl.landClass)}</b><span>Patta</span><b>No. ${esc(pl.patta)}, ${esc(pl.pattaType)}</b><span>Your share</span><b>${esc(pl.share)}</b>
        <span>Charges</span><b>${pl.charges.length ? pl.charges.map(c => esc(c.type + ' · ' + c.with)).join('<br>') : 'None recorded'}</b><span>Pending</span><b>${pl.pending.length ? pl.pending.map(x => esc(x.type)).join('<br>') : 'None'}</b></div>
        <span class="mono tiny mute">ULPIN ${esc(pl.ulpin)} · ${esc(pl.circle)} circle</span></div>`).join('') || '<p class="mute">No plot is recorded in your name.</p>'}</div>
      ${d.plots.some(x => x.illustrativeBelt) ? '<p class="tiny mute">* Belt status of this plot is illustrative in the pilot demo.</p>' : ''}`;
  } else if (tab === 'requests') {
    body = pending.length ? pending.map(r => `<div class="card" style="margin-bottom:16px"><p class="lbl">${esc(r.org)} · for ${esc(r.plot)}</p><h3>${esc(r.purpose)}</h3>
      <p class="native">${esc(r.notice)}</p>
      <button class="link" data-act="en" data-v="${r.id}">${st.showEn[r.id] ? 'Hide' : 'Show'} English</button>${st.showEn[r.id] ? `<p class="small" style="margin-top:8px">${esc(r.noticeEn)}</p>` : ''}
      <p class="lbl" style="margin-top:14px">They will see only</p><ul class="small" style="margin-top:0">${r.fields.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <p class="small mute">Valid ${r.hours <= 72 ? r.hours + ' hours, single use' : Math.round(r.hours / 24) + ' days'}. You can withdraw at any time.</p>
      ${st.otpFor === r.id ? `<div class="note ok"><b>Confirm it’s you.</b> Code sent to ${esc(h.mobile)}.<div class="digits" style="justify-content:flex-start">${'482913'.split('').map((x, i) => `<input type="text" maxlength="1" inputmode="numeric" value="${x}" id="c${i}" aria-label="Digit ${i + 1}">`).join('')}</div><span class="tiny">Demo code filled in.</span>
        <div class="row" style="margin-top:10px"><button class="pri" data-act="approve" data-v="${r.id}">Confirm and allow</button><button data-act="cancel">Cancel</button></div></div>`
      : `<div class="decide"><button class="pri" data-act="otp" data-v="${r.id}">${L.allow}<small>Allow</small></button><button data-act="deny" data-v="${r.id}">${L.refuse}<small>Refuse</small></button></div>
        <button class="link tiny" style="margin-top:10px" data-act="counter" data-v="${r.id}">Record an approval made at the Circle Office counter</button>`}</div>`).join('')
      : '<div class="card"><h3>No requests waiting</h3><p class="mute">When a bank or app asks to see your land, it appears here and arrives by SMS.</p></div>';
  } else if (tab === 'viewed') {
    const rec = d.inbox.filter(m => m.kind === 'receipt');
    body = `<div class="card"><h3>Who viewed my land</h3>${rec.length ? `<table class="stack"><thead><tr><th>When</th><th>What happened</th></tr></thead><tbody>${rec.map(m => `<tr><td>${esc(m.atText)}</td><td>${esc(m.text)}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">Nobody has viewed your land data yet.</p>'}
      <p class="tiny mute" style="margin-top:10px">This log is free for every holder.</p></div>`;
  } else if (tab === 'permissions') {
    const list = d.requests.filter(r => r.status !== 'Pending');
    body = list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Organisation</th><th>Purpose</th><th>Status</th><th>Until</th><th></th></tr></thead><tbody>${list.map(r => `<tr><td><b>${esc(r.org)}</b><br><span class="tiny mute">${esc(r.plot)} · ${esc(r.channel || '')}</span></td><td>${esc(r.purpose)}</td><td>${statusTag(r.status)}</td><td>${esc((r.expires || '').replace('T', ' ').slice(0, 16))}${r.deleteBy ? `<br><span class="tiny mute">Delete by ${esc(r.deleteBy)}</span>` : ''}</td><td>${r.status === 'Active' ? `<button data-act="withdraw" data-v="${r.id}">Withdraw</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="card"><p class="mute">You have not given any permissions yet.</p></div>';
  } else if (tab === 'messages') {
    body = `<div class="card"><h3>SMS and app messages</h3>${d.inbox.length ? d.inbox.map(m => `<div class="sms k-${m.kind}"><span class="tiny mute">${esc(m.atText)} · ${esc(m.kind)}</span><p>${esc(m.text)}</p></div>`).join('') : '<p class="mute">No messages yet.</p>'}</div>`;
  } else if (tab === 'history') {
    const own = d.plots.filter(x => x.history), heir = d.heirOf;
    body = `<div class="card"><h3>Your land’s history</h3><p class="mute">See how the record changed since 1996, with every source and every gap shown. For reference only; certified copies come from the Circle Office.</p>
      ${[...heir.map(x => `<a class="btn pri" href="/time-machine?plot=${x.id}" data-link>Dag ${esc(x.dag)}, ${esc(x.village)} (as heir)</a>`), ...own.map(x => `<a class="btn" href="/time-machine?plot=${x.id}" data-link>Dag ${esc(x.dag)}, ${esc(x.village)}</a>`)].join(' ') || '<p class="mute">Your village has not been indexed yet. Villages are added one at a time.</p>'}</div>`;
  }
  return `<section class="wrap pad">
    <div class="apphead"><div><p class="lbl">Landholder app · ${esc(L.name)} and English</p><h1>${esc(h.name)}</h1><p class="mute" style="margin:4px 0 0">${esc(h.rel)} · ${esc(h.village)}, ${esc(h.district)} · ${esc(h.mobile)}</p></div>
      <span class="tag ${h.smallMarginal ? 'ok' : ''}">${h.smallMarginal ? 'Small or marginal holder' : 'Holding over 2 ha'} · ${h.hectare} ha</span></div>
    <nav class="tabs" aria-label="Sections">${tabs.map(([k, t]) => `<a href="/landholder?tab=${k}" data-link aria-current="${tab === k ? 'page' : 'false'}">${esc(t)}</a>`).join('')}</nav>
    ${body}</section>`;
}

export const actions = {
  en: d => { st.showEn[d.v] = !st.showEn[d.v]; },
  otp: d => { st.otpFor = d.v; },
  cancel: () => { st.otpFor = null; },
  approve: async d => {
    const otp = [...Array(6)].map((_, i) => document.getElementById('c' + i)?.value || '').join('');
    const r = await app.post(`/holder/consents/${d.v}/approve`, { otp });
    st.otpFor = null; toast(r.status === 200 ? 'Allowed. A signed consent was issued.' : r.body.message);
    if (r.status === 200) { window.__nav('/landholder?tab=permissions', { replace: true }); return false; }
  },
  counter: async d => { const r = await app.post(`/holder/consents/${d.v}/approve`, { channel: 'counter' }); toast(r.status === 200 ? 'Approval recorded at the counter; printed receipt handed over.' : r.body.message); },
  deny: async d => { await app.post(`/holder/consents/${d.v}/deny`); toast('Refused. The requester is told no.'); },
  withdraw: async d => { const r = await app.post(`/holder/consents/${d.v}/withdraw`); toast(r.status === 200 ? 'Withdrawn. They must delete your data within 24 hours.' : r.body.message); },
  report: async () => { await app.post('/holder/grievance', { text: 'I did not file the partition application on my plot.' }); toast('Complaint sent to the Department. Reply due within 7 days.'); }
};
export function onInput(el) { if (/^c\d$/.test(el.id) && el.value && el.nextElementSibling) el.nextElementSibling.focus(); }

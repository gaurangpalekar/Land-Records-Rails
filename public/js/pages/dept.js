import { esc, app, store, qs, pct, toast, statusTag, signInPanel } from '../lib.js';

const st = { chain: null };

export async function render() {
  const p = store.session.persona;
  if (!p || p.type !== 'officer') return `<section class="wrap pad">${signInPanel('officer', 'The Department console', 'Sign in as an officer of the Land Data Rails Unit to see the register, alerts, reviews and the audit log.')}</section>`;
  const d = (await app.get('/dept')).body, k = d.kpis;
  const tab = qs().tab || 'kpi';
  const tabs = [['kpi', 'KPIs'], ['register', 'Licensee register'], ['alerts', `Alerts (${k.openAlerts})`], ['reviews', `Officer reviews (${k.waitingReviews})`], ['audit', 'Audit log'], ['grievances', `Grievances (${k.grievances})`]];
  let body = '';
  if (tab === 'kpi') {
    const big = [
      ['Lender land-check time', k.medianMinutes == null ? '–' : Math.round(k.medianMinutes) + ' min', `Median from consent request to signed answer over ${k.loans} loan check${k.loans === 1 ? '' : 's'}. Target: half the month-0 manual baseline.`],
      ['Small-holder reach', k.inclusionRatio == null ? '–' : k.inclusionRatio.toFixed(2), `Holders served who hold under 2 ha (${pct(k.inclusionShare)} of ${k.holdersServed}) divided by their 85.6% share of holdings. Target 0.80.`],
      ['Consent integrity', k.personalServed ? pct(k.consentIntegrity) : '–', `${k.personalServed} personal-data answer${k.personalServed === 1 ? '' : 's'} served, each citing a valid consent. ${k.blocked} attempt${k.blocked === 1 ? '' : 's'} refused.`]
    ];
    body = `<div class="kp">${big.map(([t, v, x]) => `<div class="card"><p class="lbl">${t}</p><b>${esc(v)}</b><p class="small mute" style="margin:0">${esc(x)}</p></div>`).join('')}</div>
      <div class="kp2">${[[k.activeConsents, 'active consents'], [k.tier0, 'free tier-0 lookups'], [k.openAlerts, 'open alerts'], [k.waitingReviews, 'history requests awaiting review'], [k.grievances, 'open grievances']].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>
      <div class="card" style="margin-top:20px"><h3>Simulate the pilot day</h3><p class="small mute">Events the Department would see in the field.</p>
        <div class="row"><button data-act="fileApp">A partition application is filed on Abdul Karim Laskar’s plot</button><button data-act="clock3">Move the clock three days</button></div></div>`;
  } else if (tab === 'register') {
    body = `<p class="mute">The public register: every licensee, its purposes and its volume, on identical terms.</p><div class="scroll"><table class="stack"><thead><tr><th>Licensee</th><th>Type</th><th>Purposes</th><th>Status</th><th>Answers served</th><th>Fee</th><th></th></tr></thead><tbody>
      ${d.register.map(l => `<tr><td><b>${esc(l.name)}</b></td><td>${esc(l.kind)}</td><td>${l.purposes.join(', ')}</td><td>${statusTag(l.status)}</td><td>${l.served}</td><td>${l.smallHolderService ? 'Waived' : 'Standard'}</td><td>${['Warned', 'Throttled', 'Suspended'].includes(l.status) ? `<button data-act="reinstate" data-v="${l.id}">Reinstate</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  } else if (tab === 'alerts') {
    body = d.alerts.length ? `<div class="scroll"><table class="stack"><thead><tr><th>When</th><th>Licensee</th><th>What happened</th><th>Sanction</th><th>Status</th></tr></thead><tbody>
      ${d.alerts.map(a => `<tr><td>${esc(a.atText)}</td><td>${esc(a.org)}</td><td><b>${esc(a.kind)}</b><br><span class="tiny mute">${esc(a.detail)}</span></td><td>${esc(a.sanction)}</td><td>${statusTag(a.status)}</td></tr>`).join('')}</tbody></table></div>
      <p class="tiny mute" style="margin-top:10px">Ladder: warning, then throttling, then suspension. Scraping, decoy hits and resale suspend at once. DPDP breaches go to the Data Protection Board.</p>`
      : '<div class="card"><p class="mute">No alerts. Try the misuse buttons in the builder portal.</p></div>';
  } else if (tab === 'reviews') {
    body = d.reviews.length ? d.reviews.map(v => `<div class="card" style="margin-bottom:14px"><div class="row between"><h3 style="margin:0">${esc(v.title)}</h3>${statusTag(v.status)}</div>
      <p class="small">Requested by <b>${esc(v.requesterName)}</b> on ${esc(v.atText)} · basis: ${esc(v.basis)}</p>
      ${v.flags.map(f => `<p class="note small">Ledger flag (${esc(f.date)}): ${esc(f.flag)}</p>`).join('')}
      ${v.status === 'Waiting' ? `<div class="row" style="margin-top:10px"><button class="pri" data-act="release" data-v="${v.id}">Release to requester</button><button data-act="refuse" data-v="${v.id}">Refuse</button><a class="btn" href="/time-machine?plot=${v.parcel}" data-link>Open in the Time Machine</a></div>` : ''}</div>`).join('')
      : '<div class="card"><p class="mute">Nothing waiting. History requests on plots in notified tribal belts or blocks land here before release.</p></div>';
  } else if (tab === 'audit') {
    const ch = st.chain;
    body = `<div class="row" style="margin-bottom:14px"><button class="pri" data-act="verifyChain">Verify the hash chain</button><button data-act="tamper">Quietly edit entry 2</button>
      ${ch ? (ch.ok ? `<span class="tag ok">Intact: ${ch.n} entries</span>` : `<span class="tag bad">Broken at entry ${ch.at}: the log was changed</span>`) : ''}</div>
      <div class="scroll"><table class="stack"><thead><tr><th>#</th><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Result</th><th>Hash</th></tr></thead><tbody>
      ${d.audit.map(a => `<tr><td>${a.seq}</td><td>${esc(a.at.slice(11, 16))}</td><td>${esc(a.actor)}</td><td>${esc(a.action)}</td><td class="mono">${esc(a.target)}</td><td>${esc(a.result)}</td><td class="mono">${a.hash.slice(0, 10)}…</td></tr>`).join('')}</tbody></table></div>`;
  } else if (tab === 'grievances') {
    body = d.grievances.length ? `<table class="stack"><thead><tr><th>When</th><th>Holder</th><th>Complaint</th><th>Reply due</th><th>Status</th></tr></thead><tbody>${d.grievances.map(g => `<tr><td>${esc(g.atText)}</td><td>${esc(g.holderName)}</td><td>${esc(g.text)}</td><td>${esc(g.dueText)}</td><td>${statusTag(g.status)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="card"><p class="mute">No grievances. A holder who taps “Report a problem” on an alert lands here.</p></div>';
  }
  return `<section class="wrap pad">
    <div class="apphead"><div><p class="lbl">Department console · signing key <span class="mono">${esc(d.kid)}</span></p><h1>Land Data Rails Unit</h1><p class="mute" style="margin:4px 0 0">Directorate of Land Records &amp; Surveys · pilot circles North Lakhimpur and Hailakandi</p></div></div>
    <nav class="tabs">${tabs.map(([x, t]) => `<a href="/department?tab=${x}" data-link aria-current="${tab === x ? 'page' : 'false'}">${esc(t)}</a>`).join('')}</nav>${body}</section>`;
}
export const actions = {
  fileApp: async () => { await app.post('/dept/simulate-application'); toast('Abdul Karim Laskar was alerted by SMS, free of charge.'); },
  reinstate: async d => { await app.post(`/dept/licensees/${d.v}/reinstate`); toast('Reinstated by the Access Review Board.'); },
  release: async d => { await app.post(`/dept/reviews/${d.v}`, { decision: 'release' }); toast('Released to the requester.'); },
  refuse: async d => { await app.post(`/dept/reviews/${d.v}`, { decision: 'refuse' }); toast('Refused.'); },
  verifyChain: async () => { st.chain = (await app.post('/dept/audit/verify')).body; },
  tamper: async () => { await app.post('/dept/audit/tamper'); st.chain = null; toast('Entry 2 was edited without updating the chain. Now verify.'); }
};

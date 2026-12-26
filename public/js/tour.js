// Guided tour: eleven steps that play the whole loop with live requests.
import { $, esc, app, v1, http, store, signIn, builderKey, toast } from './lib.js';

const SS = { get: k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const done = () => SS.get('tourDone') || {};
const mark = k => SS.set('tourDone', { ...done(), [k]: true });
export function resetDone() { SS.set('tourDone', {}); }
const nav = u => window.__nav(u);
const as = async (role, id) => { const p = store.session?.persona; if (!p || (role === 'officer' ? p.type !== 'officer' : p.type !== role || p.id !== id)) await signIn(role, id); };

async function rupaPending() { await as('holder', 'H1'); return (await app.get('/holder')).body.requests.find(r => r.status === 'Pending' && /Brahmaputra/.test(r.org)); }

const STEPS = [
  { t: 'A bank asks for consent', x: 'Brahmaputra Rural Bank (demo) wants to check Rupa Gogoi’s plot for a crop loan. It sends a consent request through the gateway. Only the fields the crop-loan purpose allows can be asked for.',
    run: async () => {
      const k = await builderKey('L1');
      if (!done().req) { const r = await v1(store.key, 'POST', '/consent/requests', { purpose: 'P01', ulpin: 'AS08NL3104G318', holder_mobile: '98XXXXX214', fields: ['ulpin', 'location', 'area', 'land_class', 'is_recorded_holder', 'charges', 'pending'], hours: 72 }); store.lastResp = { label: 'Consent request', ...r }; mark('req'); }
      await nav('/builder');
    } },
  { t: 'Rupa gets the notice in Assamese', x: 'An SMS and an app notice reach the mobile number on the record, in Assamese with English on tap. It names the bank, the purpose, the exact fields and the expiry.',
    run: async () => { await as('holder', 'H1'); await nav('/landholder?tab=requests'); } },
  { t: 'Rupa allows it with a one-time code', x: 'She confirms with the code sent to her phone. The Department issues a consent artefact signed with its key. Someone without a smartphone can do the same at the Circle Office counter.',
    run: async () => {
      if (!done().approve) { const c = await rupaPending(); if (c) await app.post(`/holder/consents/${c.id}/approve`, { otp: '482913' }); mark('approve'); }
      await as('holder', 'H1'); await nav('/landholder?tab=permissions');
    } },
  { t: 'The bank fetches a signed answer', x: 'The Department returns only the allowed fields, stamped with the record version and digitally signed. It says “is the applicant the recorded holder: yes” without revealing anyone else’s name. The consent is single use.',
    run: async () => {
      const d = await builderKey('L1');
      const c = d.requests.find(r => r.artefactId && r.ulpin === 'AS08NL3104G318');
      if (!done().fetch && c) { const r = await v1(store.key, 'GET', `/records/${c.ulpin}?consent=${c.artefactId}`); store.lastResp = { label: 'Signed record', ...r }; mark('fetch'); }
      await nav('/builder');
    } },
  { t: 'Anyone can check the signature', x: 'The Department publishes its public key, so anyone can check an answer. Press “Verify signature”, then “Change one value, then verify”: one edited character and the check fails. A forged land record cannot pass.',
    run: async () => { await builderKey('L1'); await nav('/builder'); } },
  { t: 'Rupa sees who looked', x: 'Every answer served about her land leaves a free receipt in her app: who, when, for what. She can withdraw a standing permission with one tap.',
    run: async () => { await as('holder', 'H1'); await nav('/landholder?tab=viewed'); } },
  { t: 'A fintech tries to search by name', x: 'KhetiCredit (demo fintech) tries to search land by a person’s name. The gateway has no such search: it refuses, and the licence moves up the ladder from Active to Warned.',
    run: async () => {
      await builderKey('L3');
      if (!done().mis) { const r = await v1(store.key, 'GET', '/search?name=Rupa%20Gogoi'); store.lastResp = { label: 'Name search', ...r }; mark('mis'); }
      await nav('/builder');
    } },
  { t: 'The Department sees it at once', x: 'The officer console shows the alert, the sanction and the live KPIs: median minutes to a lender’s answer, the small-holder reach ratio and consent integrity.',
    run: async () => { await as('officer'); await nav('/department?tab=alerts'); } },
  { t: 'The audit log cannot be quietly edited', x: 'Each entry carries the hash of the one before. Verify it, press “Quietly edit entry 2”, and verify again: the chain breaks at entry 2. Auditors and the public grievance officer can run this check.',
    run: async () => { await as('officer'); await nav('/department?tab=audit'); } },
  { t: 'The Time Machine, for an heir', x: 'Rupa’s father died in 2021 and the record still names him. With her inheritance application pending she can see dag 245 back to 1996: the split of old dag 112, a bridged gap, and three dates for every change. Drag the slider.',
    run: async () => { await as('holder', 'H1'); await nav('/time-machine?plot=P1'); } },
  { t: 'Free alerts against fraud', x: 'A partition application is filed on Abdul Karim Laskar’s plot. He gets a free SMS alert the same minute and can report it if he did not file it. Try any role yourself from here; Reset starts a fresh sandbox.',
    run: async () => {
      if (!done().app) { await as('officer'); await app.post('/dept/simulate-application'); mark('app'); }
      await as('holder', 'H6'); await nav('/landholder?tab=land');
    } }
];

const state = () => SS.get('tour');
async function go(i) {
  SS.set('tour', { i, min: false }); paint();
  try { await STEPS[i].run(); } catch (e) { console.error(e); toast('That step hit an error: ' + e.message); }
  paint();
}

export function paint() {
  const el = $('#tour'), s = state();
  document.body.classList.toggle('touring', !!s && !s.min);
  if (!s) { el.innerHTML = ''; el.className = ''; return; }
  const st = STEPS[s.i];
  el.className = s.min ? 'min' : '';
  el.innerHTML = s.min ? `<button class="pri fab" data-act="tourMin">Tour · step ${s.i + 1} of ${STEPS.length}</button>`
    : `<div class="panel"><div class="wrap in"><div class="txt"><span class="step">Step ${s.i + 1} of ${STEPS.length}</span><b style="display:block;font-size:18px;margin-top:2px">${esc(st.t)}</b><p class="small" style="margin:4px 0 0">${esc(st.x)}</p>
      <div class="dots">${STEPS.map((_, j) => `<i class="${j <= s.i ? 'on' : ''}"></i>`).join('')}</div></div>
      <div class="row"><button data-act="tourPrev" ${s.i === 0 ? 'disabled' : ''}>Back</button>${s.i < STEPS.length - 1 ? '<button class="pri" data-act="tourNext">Next</button>' : '<button class="pri" data-act="tourEnd">Finish</button>'}<button class="link" data-act="tourMin">Hide</button><button class="link" data-act="tourEnd">End tour</button></div></div></div>`;
}

export const actions = {
  tourStart: async () => { resetDone(); await go(0); return false; },
  tourNext: async () => { const s = state(); if (s && s.i < STEPS.length - 1) await go(s.i + 1); return false; },
  tourPrev: async () => { const s = state(); if (s && s.i > 0) await go(s.i - 1); return false; },
  tourEnd: () => { SS.set('tour', null); paint(); return false; },
  tourMin: () => { const s = state(); if (s) { SS.set('tour', { ...s, min: !s.min }); paint(); } return false; }
};

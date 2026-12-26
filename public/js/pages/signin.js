import { esc, app, store, qs, toast } from '../lib.js';

const st = { as: null, id: null, step: 'pick', otp: '', sentTo: '' };

export async function render() {
  const q = qs();
  if (q.as && q.as !== st.as) { st.as = q.as; st.step = 'pick'; }
  if (q.id && st.as === 'holder' && st.id !== q.id && st.step === 'pick') { st.id = q.id; await sendOtp(); }
  st.as = st.as || 'holder';
  const ref = store.ref;
  const tab = (k, t) => `<button data-act="as" data-v="${k}" aria-current="${st.as === k ? 'page' : 'false'}">${t}</button>`;
  let body = '';
  if (st.as === 'holder') {
    body = st.step === 'otp'
      ? `<h3>Enter the code</h3><p class="mute">We sent a 6-digit code to <b>${esc(st.sentTo)}</b>.</p>
         <div class="digits">${'482913'.split('').map((d, i) => `<input type="text" inputmode="numeric" maxlength="1" value="${d}" aria-label="Digit ${i + 1}" id="otp${i}">`).join('')}</div>
         <p class="tiny mute" style="text-align:center">Demo: the code is filled in for you. In the pilot it arrives by SMS.</p>
         <div class="row"><button class="pri" data-act="verify">Sign in</button><button data-act="back">Use another number</button></div>`
      : `<h3>Which landholder are you?</h3><p class="mute">In the pilot you type your mobile number. Here, pick a sample landholder.</p>
         <div class="pick">${ref.holders.map(h => `<button data-act="pickHolder" data-v="${h.id}"><span><b>${esc(h.name)}</b><br><span class="tiny mute">${esc(h.village)}, ${esc(h.district)} · ${esc(h.mobile)}</span></span><span aria-hidden="true">→</span></button>`).join('')}</div>`;
  } else if (st.as === 'builder') {
    body = `<h3>Which organisation?</h3><p class="mute">In the pilot this is the organisation’s console login. Each is connected to the gateway inside your sandbox.</p>
      <div class="pick">${ref.licensees.map(l => `<button data-act="pickBuilder" data-v="${l.id}"><span><b>${esc(l.name)}</b><br><span class="tiny mute">${esc(l.kind)} · ${l.purposes.map(p => esc(ref.purposes[p].name)).join(', ')}</span></span><span aria-hidden="true">→</span></button>`).join('')}</div>`;
  } else {
    body = `<h3>Department sign-in</h3><p class="mute">Officers of the Land Data Rails Unit and Circle Offices. In the pilot this uses government single sign-on.</p>
      <div class="pick"><button data-act="pickOfficer"><span><b>Circle Officer, North Lakhimpur</b><br><span class="tiny mute">Revenue &amp; Disaster Management Department</span></span><span aria-hidden="true">→</span></button></div>`;
  }
  return `<section class="wrap pad"><div class="signin">
    <h1 style="font-size:clamp(30px,4vw,42px)">Sign in</h1><p class="mute">Choose who you are. You can switch roles at any time from the top-right menu.</p>
    <div class="tabs">${tab('holder', 'Landholder')}${tab('builder', 'Bank or startup')}${tab('officer', 'Department')}</div>
    <div class="card">${body}</div></div></section>`;
}
async function sendOtp() { const r = await app.post('/otp', { holder: st.id }); st.sentTo = r.body.sent_to; st.step = 'otp'; }
const next = d => qs().next || d;

export const actions = {
  as: d => { st.as = d.v; st.step = 'pick'; history.replaceState(null, '', '/sign-in?as=' + d.v); },
  pickHolder: async d => { st.id = d.v; await sendOtp(); },
  back: () => { st.step = 'pick'; },
  verify: async () => {
    const otp = [...Array(6)].map((_, i) => document.getElementById('otp' + i).value).join('');
    const r = await app.post('/login', { role: 'holder', id: st.id, otp });
    if (r.status !== 200) { toast(r.body.message); return; }
    st.step = 'pick'; st.id = null; toast('Signed in as ' + r.body.persona.name); window.__nav(next('/landholder')); return false;
  },
  pickBuilder: async d => { await app.post('/login', { role: 'builder', id: d.v }); toast('Signed in.'); window.__nav(next('/builder')); return false; },
  pickOfficer: async () => { await app.post('/login', { role: 'officer' }); toast('Signed in as Circle Officer.'); window.__nav(next('/department')); return false; }
};
export function onInput(el) { if (/^otp\d$/.test(el.id) && el.value && el.nextElementSibling) el.nextElementSibling.focus(); }

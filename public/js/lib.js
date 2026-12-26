// Shared helpers for the site.
export const $ = s => document.querySelector(s);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const J = o => esc(JSON.stringify(o, null, 2));
export const pct = x => x == null ? '–' : Math.round(x * 100) + '%';

export async function http(method, url, body, headers = {}) {
  const res = await fetch(url, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  let data = null; try { data = await res.json(); } catch {}
  return { status: res.status, body: data || {} };
}
export const app = {
  get: u => http('GET', '/api/app' + u),
  post: (u, b = {}) => http('POST', '/api/app' + u, b)
};
export const v1 = (key, method, path, body) => http(method, '/api/v1' + path, body, { Authorization: 'Bearer ' + key });

export const store = { ref: null, session: null, key: null, lastResp: null };
export async function loadRef() { if (!store.ref) store.ref = (await app.get('/reference')).body; return store.ref; }
export async function loadSession() { store.session = (await app.get('/session')).body; return store.session; }

export async function signIn(role, id) {
  if (role === 'holder') { await app.post('/otp', { holder: id }); return app.post('/login', { role, id, otp: '482913' }); }
  return app.post('/login', { role, id });
}
export async function builderKey(id) {
  if (store.session?.persona?.type !== 'builder' || store.session.persona.id !== id) { await signIn('builder', id); await loadSession(); }
  const r = await app.get('/builder'); store.key = r.body.apiKey; return r.body;
}

export function toast(msg, ms = 3200) {
  const box = $('#toast'), d = document.createElement('div');
  d.textContent = msg; box.prepend(d);
  while (box.children.length > 3) box.lastChild.remove();
  setTimeout(() => d.remove(), ms);
}

export const statusTag = s => `<span class="tag ${{ Active: 'ok', Pending: 'warn', Warned: 'warn', Throttled: 'warn', Sandbox: '', Suspended: 'bad', Refused: 'bad', Withdrawn: 'bad', Expired: '', Released: 'ok', Waiting: 'warn', Open: 'warn', Resolved: 'ok' }[s] ?? ''}">${esc(s)}</span>`;
export const httpTag = s => `<span class="tag ${s < 300 ? 'ok' : s === 202 ? 'warn' : 'bad'}">HTTP ${s}</span>`;
export const gradeTag = g => `<span class="tag ${{ A: 'ok', B: 'ok', C: 'warn', D: 'bad' }[g]}">Grade ${g}</span>`;
export const GRADE = { A: 'Every event matched to an official source and checked by two readers', B: 'Sources found; one link bridged by a documented crosswalk', C: 'Partial: gaps marked, not filled', D: 'Contradiction: sent to an officer' };
export const qs = () => Object.fromEntries(new URLSearchParams(location.search));

// A panel that asks the visitor to sign in as the right role, inline.
export function signInPanel(type, title, text) {
  const ref = store.ref;
  const opts = type === 'holder' ? ref.holders.map(h => [h.id, `${h.name}`, `${h.village}, ${h.district} · ${h.mobile}`])
    : type === 'builder' ? ref.licensees.map(l => [l.id, l.name, l.kind])
    : [['OFFICER', 'Circle Officer, North Lakhimpur', 'Department of Revenue & DM']];
  return `<div class="signin card"><h2>${esc(title)}</h2><p class="mute">${esc(text)}</p>
    <div class="pick">${opts.map(([id, n, d]) => `<button data-act="quickSignIn" data-role="${type === 'officer' ? 'officer' : type}" data-v="${id}"><span><b>${esc(n)}</b><br><span class="mute tiny">${esc(d)}</span></span><span aria-hidden="true">→</span></button>`).join('')}</div>
    ${type === 'holder' ? '<p class="tiny mute" style="margin-top:12px">Landholders sign in with a one-time code sent to the mobile number on their record. In this demo the code is filled in for you.</p>' : ''}</div>`;
}

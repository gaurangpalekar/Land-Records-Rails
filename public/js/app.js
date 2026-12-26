// Router, header, global actions.
import { $, esc, app, store, loadRef, loadSession, signIn, toast } from './lib.js';
import * as home from './pages/home.js';
import * as signin from './pages/signin.js';
import * as holder from './pages/holder.js';
import * as builder from './pages/builder.js';
import * as dept from './pages/dept.js';
import * as tm from './pages/tm.js';
import * as about from './pages/about.js';
import * as tour from './tour.js';

const routes = { '/': home, '/sign-in': signin, '/landholder': holder, '/builder': builder, '/department': dept, '/time-machine': tm, '/about': about };
const titles = { '/': 'Land Record Rails · Assam', '/sign-in': 'Sign in', '/landholder': 'Landholder app', '/builder': 'Builder portal', '/department': 'Department console', '/time-machine': 'Time Machine', '/about': 'About this pilot' };
let current = home;
const notFound = { render: async () => `<section class="wrap pad"><p class="lbl">404</p><h1>That page does not exist</h1><p class="mute">The link may be mistyped or out of date.</p><div class="row" style="margin-top:16px"><a class="btn pri" href="/" data-link>Go to the home page</a><a class="btn" href="/time-machine" data-link>Time Machine</a></div></section>` };

export async function navigate(url, { replace = false, keepScroll = false } = {}) {
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  await render(keepScroll);
}
window.__nav = navigate;

export async function render(keepScroll = true) {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  current = routes[path] || notFound;
  document.title = titles[path] || titles['/'];
  await loadSession();
  header();
  let html;
  try { html = await current.render(); } catch (e) { console.error(e); html = `<div class="wrap pad"><h2>Something went wrong</h2><p class="mute">${esc(e.message)}</p></div>`; }
  $('#app').innerHTML = html;
  labelTables();
  current.after?.();
  document.querySelectorAll('nav.main a').forEach(a => { if (a.getAttribute('href') === path) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (!keepScroll) window.scrollTo({ top: 0 });
  tour.paint();
}

// Give stacked mobile tables their column labels.
export function labelTables(root = document) {
  root.querySelectorAll('table.stack').forEach(t => {
    const heads = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
    t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (heads[i] && !td.hasAttribute('data-l') && td.colSpan === 1) td.setAttribute('data-l', heads[i]); }));
  });
}
window.__label = labelTables;

function themeLabel() {
  const root = document.documentElement, b = document.getElementById('themeBtn'); if (!b) return;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  b.classList.toggle('is-dark', dark);
  const l = dark ? 'Switch to light theme' : 'Switch to dark theme'; b.setAttribute('aria-label', l); b.title = l;
}
themeLabel();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', themeLabel);

function header() {
  const s = store.session;
  $('#clock').textContent = s.clockText;
  const p = s.persona;
  const initials = p ? p.name.split(/\s+/).filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join('') : '';
  $('#who').innerHTML = p
    ? `<button class="chip" data-act="whoMenu" aria-haspopup="true"><span class="av">${esc(initials)}</span><span class="nm">${esc(p.name)}</span></button>
       <div class="dd" role="menu"><p>Signed in as ${esc(p.type === 'holder' ? 'landholder' : p.type === 'builder' ? 'bank or startup' : 'officer')}</p>
       <button data-act="go" data-v="${p.type === 'holder' ? '/landholder' : p.type === 'builder' ? '/builder' : '/department'}">Open my workspace</button>
       <button data-act="go" data-v="/sign-in">Switch role</button><button data-act="signOut">Sign out</button></div>`
    : `<a class="btn" href="/sign-in" data-link>Sign in</a>`;
}

// ---- global events
const globalActions = {
  go: d => navigate(d.v),
  whoMenu: () => $('#who').classList.toggle('open'),
  signOut: async () => { await app.post('/logout'); toast('Signed out.'); navigate('/'); },
  theme: () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    themeLabel(); return false;
  },
  reset: async () => { await app.post('/demo/reset'); store.lastResp = null; store.key = null; tour.resetDone(); toast('New sandbox started: a fresh pilot day.'); render(); },
  clock3: async () => { const r = await app.post('/demo/clock', { days: 3 }); toast('Three days later: ' + r.body.clockText + '. Short consents have expired.'); render(); },
  quickSignIn: async d => {
    const next = location.pathname;
    if (d.role === 'holder') return navigate(`/sign-in?as=holder&id=${d.v}&next=${encodeURIComponent(next)}`);
    await signIn(d.role, d.v); toast('Signed in.'); render();
  }
};

document.addEventListener('click', async e => {
  const a = e.target.closest('a[data-link]');
  if (a && !e.metaKey && !e.ctrlKey && a.origin === location.origin) { e.preventDefault(); $('#mainnav').classList.remove('open'); $('#who').classList.remove('open'); navigate(a.pathname + a.search + a.hash); return; }
  if (!e.target.closest('#who')) $('#who').classList.remove('open');
  const el = e.target.closest('[data-act]'); if (!el) return;
  if (el.tagName === 'A') e.preventDefault();
  const name = el.dataset.act;
  const fn = current.actions?.[name] || tour.actions[name] || globalActions[name];
  if (!fn) return;
  if (el.tagName === 'INPUT' && el.type === 'checkbox' && !current.actions?.[name]) return;
  el.disabled = el.tagName === 'BUTTON' ? true : el.disabled;
  try { const again = await fn(el.dataset, el); if (again !== false && name !== 'go' && name !== 'quickSignIn' && !['reset', 'clock3', 'signOut', 'whoMenu'].includes(name)) await render(); }
  finally { if (el.isConnected && el.tagName === 'BUTTON') el.disabled = false; }
});
document.addEventListener('change', async e => { if (e.target.dataset.bind && current.onChange) { const again = await current.onChange(e.target); if (again !== false) render(); } });
document.addEventListener('input', e => current.onInput?.(e.target));
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-act]')) e.target.click(); if (e.key === 'Escape') $('#who').classList.remove('open'); });
$('#menuBtn').addEventListener('click', () => { const n = $('#mainnav'); n.classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', n.classList.contains('open')); });
window.addEventListener('popstate', () => render(false));

await loadRef();
await render(false);

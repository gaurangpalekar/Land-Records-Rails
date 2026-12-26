import { esc, app, v1, store, qs, gradeTag, GRADE } from '../lib.js';

const relabel = () => window.__label?.(document.getElementById('tmBody'));
const st = { plot: null, asOf: '2027-07-12', data: null, res: null, ev: null, loadedFor: null };
const DAY0 = Date.parse('1996-01-01'), END = '2027-07-12';
const dayIdx = d => Math.round((Date.parse(d) - DAY0) / 864e5);
const idxDay = i => new Date(DAY0 + i * 864e5).toISOString().slice(0, 10);
const rank = { A: 0, B: 1, C: 2, D: 3 };

async function load() {
  const p = store.session.persona, ref = store.ref, h = ref.histories.find(x => x.id === st.plot);
  const key = (p ? p.type + p.id : 'anon') + st.plot;
  if (st.loadedFor !== key) st.ev = null;
  st.loadedFor = key; st.data = null; st.res = null;
  if (!p) return;
  const r = p.type === 'builder' ? await v1(store.key || (await app.get('/builder')).body.apiKey, 'GET', `/history/${h.ulpin}?asOf=${END}`) : await app.get(`/history/${h.ulpin}?asOf=${END}`);
  st.res = r; if (r.status === 200) st.data = r.body;
}
function reconstruct(D, asOf) {
  const t = Date.parse(asOf);
  const nodes = D.lineage.nodes.filter(n => Date.parse(n.from) <= t && (!n.to || t < Date.parse(n.to)));
  const evs = D.ledger.filter(e => Date.parse(e.effective) <= t);
  const rows = nodes.map(n => { let s = null, by = null; for (const e of evs) { if (e.node === n.id && e.state) { s = e.state; by = e; } if (e.also && e.also.node === n.id) { s = e.also.state; by = e; } } return { n, s, by }; });
  return { rows, evs, grade: evs.reduce((g, e) => rank[e.grade] > rank[g] ? e.grade : g, 'A'), gaps: evs.filter(e => e.gap) };
}

export async function render() {
  const ref = store.ref, p = store.session.persona;
  st.plot = qs().plot || st.plot || 'P1';
  await load();
  const who = !p ? 'not signed in' : p.type === 'officer' ? 'Circle Officer (statutory access)' : p.type === 'holder' ? p.name : p.name + ' (needs a P05 consent)';
  let main = '';
  if (!p) main = `<div class="card"><h3>Who is looking?</h3><p class="mute">History is personal data. Officers see it by law; holders see their own land; heirs see an ancestor’s land with a pending inheritance application; builders need the holder’s consent.</p>
      <div class="row"><button class="pri" data-act="quickSignIn" data-role="officer" data-v="OFFICER">Look as a Circle Officer</button><a class="btn" href="/sign-in?as=holder&id=H1&next=/time-machine%3Fplot%3DP1" data-link>Look as Rupa Gogoi, an heir</a></div></div>`;
  else if (st.res && st.res.status !== 200) main = `<div class="note ${st.res.status === 202 ? '' : 'bad'}"><b>${st.res.status === 202 ? 'Held for review' : 'Not allowed'}</b><p style="margin:4px 0 0">${esc(st.res.body.message || st.res.body.error)}</p></div>
      ${st.res.status === 403 ? `<p class="small" style="margin-top:12px">Try <button class="link" data-act="quickSignIn" data-role="officer" data-v="OFFICER">looking as a Circle Officer</button>.</p>` : ''}`;
  else if (st.data) main = `<div class="card"><label class="f" for="tmRange">Record as of <b id="tmDate" style="color:var(--ink);font-size:17px">${esc(st.asOf)}</b></label>
      <input type="range" id="tmRange" min="0" max="${dayIdx(END)}" value="${dayIdx(st.asOf)}">
      <div class="row between tiny mute"><span>1996</span><span>2004</span><span>2012</span><span>2020</span><span>2027</span></div>
      <div id="tmBody" style="margin-top:16px">${body()}</div></div>
      <div class="grid4" style="margin-top:16px;gap:10px">${Object.entries(GRADE).map(([g, x]) => `<div class="card small" style="padding:12px">${gradeTag(g)}<br>${esc(x)}</div>`).join('')}</div>`;
  return `<section class="wrap pad">
    <div class="apphead"><div><p class="lbl">Tier 3 · runs under the same licence</p><h1>Land Record Time Machine</h1><p class="mute" style="margin:6px 0 0;max-width:72ch">Rebuild what the record said on any date since 1996. Each change is a dated event with its source. Gaps and contradictions are shown, never filled.</p></div></div>
    <div class="row" style="margin-bottom:18px;align-items:end"><label class="f" style="min-width:min(100%,380px)">Plot<select data-bind="plot" id="tmPlot">${ref.histories.map(h => `<option value="${h.id}" ${h.id === st.plot ? 'selected' : ''}>${esc(h.title)}</option>`).join('')}</select></label>
      <span class="tag">Viewing as ${esc(who)}</span></div>
    ${main}</section>`;
}

function body() {
  const Dd = st.data, r = reconstruct(Dd, st.asOf), N = Dd.lineage.nodes;
  const W = 760, x0 = DAY0, x1 = Date.parse('2027-12-31'), X = d => 104 + (Date.parse(d) - x0) / (x1 - x0) * (W - 124);
  const Y = {}; N.forEach((n, i) => Y[n.id] = 34 + i * 36); const H = 34 + N.length * 36 + 8;
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="min-width:620px" role="img" aria-label="Dag lineage over time">
    <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="var(--warn)" opacity=".55"/></pattern></defs>
    ${[1996, 2000, 2004, 2008, 2012, 2016, 2020, 2024].map(y => `<line x1="${X(y + '-01-01')}" x2="${X(y + '-01-01')}" y1="16" y2="${H - 6}" stroke="var(--rule)"/><text x="${X(y + '-01-01')}" y="12" font-size="11" text-anchor="middle" fill="var(--mute)">${y}</text>`).join('')}
    ${N.map(n => `<rect x="${X(n.from)}" y="${Y[n.id] - 9}" width="${X(n.to || '2027-12-31') - X(n.from)}" height="18" rx="4" fill="var(--soft)" stroke="var(--rule)"/><text x="94" y="${Y[n.id] + 4}" font-size="12.5" text-anchor="end" fill="var(--ink)" font-weight="600">dag ${esc(n.dag)}</text>`).join('')}
    ${Dd.lineage.edges.map(e => { const a = N.find(n => n.id === e.from), b = N.find(n => n.id === e.to); return `<path d="M${X(a.to)} ${Y[a.id]} V${Y[b.id]}" stroke="var(--ink)" stroke-dasharray="3 3" fill="none"/>`; }).join('')}
    ${Dd.ledger.filter(e => e.gap).map(g => `<rect x="${X(g.effective)}" y="${Y[g.node] - 9}" width="${X(g.until) - X(g.effective)}" height="18" fill="url(#hatch)"/>`).join('')}
    ${Dd.ledger.filter(e => !e.gap).map(e => `<circle cx="${X(e.effective)}" cy="${Y[e.node]}" r="5.5" fill="${e.grade === 'D' ? 'var(--bad)' : e.flag ? 'var(--warn)' : 'var(--acc)'}" stroke="var(--card)" stroke-width="1.5"/>`).join('')}
    <line x1="${X(st.asOf)}" x2="${X(st.asOf)}" y1="16" y2="${H - 4}" stroke="var(--acc)" stroke-width="2"/></svg>`;
  const sel = Dd.ledger.find(e => e.id === st.ev) || r.evs[r.evs.length - 1] || Dd.ledger[0];
  return `<div class="row" style="margin-bottom:8px"><h3 style="margin:0">${esc(Dd.title)}</h3>${gradeTag(r.grade)}<span class="tiny mute">${esc(GRADE[r.grade])}</span><span class="stamp" style="margin-left:auto">NOT A CERTIFIED RECORD</span></div>
    <div class="scroll">${svg}</div>
    <p class="lbl" style="margin-top:14px">Position on ${esc(st.asOf)}</p>
    <div class="scroll"><table class="stack" style="font-family:var(--serif)"><thead><tr><th>Dag</th><th>Holder(s)</th><th>Area</th><th>Class</th><th>Patta</th><th>From</th></tr></thead><tbody>
      ${r.rows.map(x => x.s ? `<tr><td>${esc(x.n.dag)}</td><td>${esc(x.s.holders)}</td><td>${esc(x.s.area_text)} <span class="tiny mute">(${x.s.hectare} ha)</span></td><td>${esc(x.s.land_class)}</td><td>${esc(x.s.patta)}</td><td>${esc(x.by.id)} ${gradeTag(x.by.grade)}</td></tr>` : `<tr><td>${esc(x.n.dag)}</td><td colspan="5" class="mute">No entry found for this date</td></tr>`).join('') || '<tr><td colspan="6" class="mute">The indexed chain starts in 1996.</td></tr>'}</tbody></table></div>
    ${r.gaps.map(g => `<p class="note small" style="margin-top:10px">Gap ${esc(g.effective.slice(0, 4))}–${esc(g.until.slice(0, 4))}: ${esc(g.source)}.</p>`).join('')}
    ${Dd.unrecorded && st.asOf >= '2021-01-01' ? `<p class="note small" style="margin-top:10px">${esc(Dd.unrecorded)}</p>` : ''}
    <p class="lbl" style="margin-top:18px">Every event, with its three dates</p>
    <div class="scroll"><table class="ev stack"><thead><tr><th>Event</th><th>Effective</th><th>Ordered</th><th>Entered</th><th>Source</th><th>Readers</th><th>Grade</th></tr></thead><tbody>
      ${Dd.ledger.map(e => `<tr data-act="ev" data-v="${e.id}" tabindex="0" aria-selected="${sel && sel.id === e.id}"><td><b>${esc(e.type)}</b>${e.flag ? `<br><span class="tiny" style="color:var(--warn)">${esc(e.flag)}</span>` : ''}</td><td>${esc(e.effective)}${e.until ? ' to ' + esc(e.until) : ''}</td><td>${esc(e.ordered || '')}</td><td>${esc(e.entered || '')}</td><td>${esc(e.source)}</td><td>${e.readers ? e.readers + ' of 2' : ''}</td><td>${gradeTag(e.grade)}</td></tr>`).join('')}</tbody></table></div>
    ${sel?.source_text ? `<p class="lbl" style="margin-top:18px">Source extract · ${esc(sel.source)} · ${esc(Dd.script)} script, transcribed by two readers</p><div class="src">${esc(sel.source_text)}</div>` : ''}
    ${sel?.note ? `<p class="small mute" style="margin-top:8px">${esc(sel.note)}</p>` : ''}
    <p class="tiny mute" style="margin-top:14px">Access basis: ${esc(Dd.basis)}. This view was logged in the Department’s audit trail.</p>`;
}

export const actions = { ev: d => { st.ev = d.v; document.getElementById('tmBody').innerHTML = body(); relabel(); return false; } };
export function onChange(el) { if (el.dataset.bind === 'plot') { st.plot = el.value; history.replaceState(null, '', '/time-machine?plot=' + el.value); } }
export function onInput(el) {
  if (el.id !== 'tmRange') return;
  st.asOf = idxDay(+el.value); st.ev = null;
  document.getElementById('tmDate').textContent = st.asOf; document.getElementById('tmBody').innerHTML = body(); relabel();
}

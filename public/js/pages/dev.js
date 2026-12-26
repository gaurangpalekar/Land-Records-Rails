import { esc, J, app, store, httpTag, toast } from '../lib.js';

const st = { open: null };
const EP = [
  ['GET', '/parcels/{ulpin}/facts', 'Tier 0. Public parcel facts with no names: location, area, land class, whether a charge or application is pending. Free; 20 calls a minute.', 'curl "$BASE/parcels/AS08NL3104G318/facts" -H "Authorization: Bearer $LRR_KEY"'],
  ['POST', '/consent/requests', 'Ask the holder for consent. Body: purpose, ulpin, holder_mobile, fields (must sit inside the purpose’s list), hours (up to the purpose’s maximum). The holder is notified in their language.', `curl -X POST "$BASE/consent/requests" -H "Authorization: Bearer $LRR_KEY" -H "Content-Type: application/json" \\\n  -d '{"purpose":"P01","ulpin":"AS08NL3104G318","holder_mobile":"98XXXXX214","fields":["ulpin","area","is_recorded_holder","charges"],"hours":72}'`],
  ['GET', '/consent/requests/{id}', 'Status of a request: Pending, Active (with the signed artefact), Refused, Withdrawn or Expired.', 'curl "$BASE/consent/requests/CR-XXXX" -H "Authorization: Bearer $LRR_KEY"'],
  ['GET', '/records/{ulpin}?consent={artefact_id}', 'Tier 1. The consented fields, with record version and timestamp, signed ES256. One-time purposes are single use.', 'curl "$BASE/records/AS08NL3104G318?consent=CA-XXXX" -H "Authorization: Bearer $LRR_KEY"'],
  ['GET', '/history/{ulpin}?asOf=YYYY-MM-DD', 'Tier 3. The Time Machine ledger and the position on a date. Needs an Active P05 consent. Plots in notified tribal belts or blocks return 202 until an officer releases them.', 'curl "$BASE/history/AS08NL3104G245?asOf=2005-01-01" -H "Authorization: Bearer $LRR_KEY"'],
  ['POST', '/verify', 'No key needed. Send {payload, signature}; returns whether the Department’s key signed it. You can also verify locally with the JWKS.', `curl -X POST "$BASE/verify" -H "Content-Type: application/json" -d '{"payload":{...},"signature":"..."}'`],
  ['GET', '/me', 'Your licence: purposes, quota, status and violations.', 'curl "$BASE/me" -H "Authorization: Bearer $LRR_KEY"'],
  ['POST', '/sandbox/certify', 'Run the certification checks for a sandbox licensee. Passing gives a starter quota of 100 calls a day.', 'curl -X POST "$BASE/sandbox/certify" -H "Authorization: Bearer $LRR_KEY"']
];

export async function render() {
  const p = store.session.persona, ref = store.ref;
  let key = null; if (p?.type === 'builder') key = store.key || (await app.get('/builder')).body.apiKey;
  const log = (await app.get('/log')).body;
  const base = location.origin + '/api/v1';
  return `<section class="wrap pad">
  <div class="apphead"><div><p class="lbl">REST · JSON · ES256 signatures</p><h1>Developers</h1><p class="mute" style="margin:6px 0 0;max-width:70ch">One API on identical terms for every licensee. Calls from the builder portal, the tour and your own terminal all hit these endpoints, and appear in the log below.</p></div></div>
  <div class="side2">
    <div style="display:grid;gap:18px">
      <div class="card"><h3>Start</h3>
        ${key ? `<pre>export BASE="${esc(base)}"\nexport LRR_KEY="${esc(key)}"</pre><p class="tiny mute">This key is for ${esc(p.name)} in your sandbox. It stops working if you press Reset.</p>`
          : `<pre>export BASE="${esc(base)}"</pre><p class="small">Sign in as a builder to get a key: <button class="link" data-act="quickSignIn" data-role="builder" data-v="L1">Brahmaputra Rural Bank (demo)</button> or <button class="link" data-act="quickSignIn" data-role="builder" data-v="L4">DagCheck Legal (demo)</button>.</p>`}
        <p class="small" style="margin-top:10px">Errors come back as <code>{"error": code, "message": text}</code> with a matching HTTP status: 401 bad key, 403 not allowed, 404 not found, 409 consent already used or no longer active, 422 a request outside the purpose’s rules, 429 rate limit.</p></div>
      ${EP.map(([m, path, d, c], i) => `<div class="card"><button class="row between" style="width:100%;border:0;padding:0;min-height:auto;background:none;text-align:left" data-act="toggle" data-v="${i}" aria-expanded="${st.open === i}"><span><span class="tag ${m === 'POST' ? 'acc' : 'ok'}">${m}</span> <code style="font-size:15px">${esc(path)}</code></span><span aria-hidden="true">${st.open === i ? '−' : '+'}</span></button>
        <p class="small" style="margin:10px 0 0">${esc(d)}</p>${st.open === i ? `<pre style="margin-top:10px">${esc(c)}</pre>` : ''}</div>`).join('')}
      <div class="card"><h3>Purposes</h3><div class="scroll"><table class="stack"><thead><tr><th>Code</th><th>Purpose</th><th>Fields allowed</th><th>Longest access</th></tr></thead><tbody>
        ${Object.entries(ref.purposes).map(([k, v]) => `<tr><td class="mono">${k}</td><td>${esc(v.name)}</td><td class="tiny">${v.fields.map(f => esc(ref.fields[f].label)).join(', ')}</td><td>${v.maxHours < 168 ? v.maxHours + ' hours' : v.maxHours < 720 ? v.maxHours / 24 + ' days' : '12 months'}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h3>Verifying a signature yourself</h3><p class="small">Fetch <a href="/.well-known/jwks.json">/.well-known/jwks.json</a>. Remove <code>signature</code>, <code>alg</code> and <code>kid</code> from the response, serialise the rest with keys sorted at every level and no spaces, and check the base64url signature (raw r‖s, P-256, SHA-256).</p>
<pre>const key = await crypto.subtle.importKey('jwk', jwks.keys[0], { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64url(signature), utf8(canonical(payload)));</pre></div>
    </div>
    <aside><div class="card" style="position:sticky;top:120px"><div class="row between"><h3 style="margin:0">Live call log</h3><button data-act="refresh">Refresh</button></div><p class="tiny mute">Your sandbox, newest first.</p>
      <div class="calls">${log.length ? log.slice(0, 40).map(x => `<details><summary><span class="mono tiny">${esc(x.method)} ${esc(x.path.length > 44 ? x.path.slice(0, 44) + '…' : x.path)}</span><br><span class="tiny mute">${esc(x.actorName)}</span> ${httpTag(x.status)}</summary><pre class="tiny">${J(x.res)}</pre></details>`).join('') : '<p class="mute small">No calls yet. Send one from the builder portal or your terminal.</p>'}</div></div></aside>
  </div></section>`;
}
export const actions = { toggle: d => { st.open = st.open === +d.v ? null : +d.v; }, refresh: () => toast('Log refreshed.') };

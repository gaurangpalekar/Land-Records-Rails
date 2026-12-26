import { esc, app, pct } from '../lib.js';

export const flowSVG = () => `
<svg viewBox="0 0 640 380" width="100%" role="img" aria-label="How a request moves between a bank, the Department and the landholder">
 <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--acc)"/></marker></defs>
 <rect x="236" y="40" width="168" height="300" rx="18" fill="var(--paper)" stroke="var(--rule)"/>
 <text x="320" y="70" text-anchor="middle" font-weight="700" fill="var(--ink)" font-size="15">Revenue Department</text>
 <text x="320" y="88" text-anchor="middle" fill="var(--mute)" font-size="12.5">Landhub gateway · Dharitree</text>
 ${[0, 1, 2, 3, 4].map(i => `<rect x="262" y="${106 + i * 22}" width="116" height="14" rx="3" fill="${i === 2 ? 'var(--accbg)' : 'var(--soft)'}" stroke="var(--rule)"/>`).join('')}
 <text x="320" y="238" text-anchor="middle" fill="var(--ink)" font-size="12.5" font-weight="600">Consent registry</text>
 <text x="320" y="256" text-anchor="middle" fill="var(--ink)" font-size="12.5" font-weight="600">Signed answers</text>
 <text x="320" y="274" text-anchor="middle" fill="var(--ink)" font-size="12.5" font-weight="600">Hash-chained audit log</text>
 <text x="320" y="306" text-anchor="middle" fill="var(--mute)" font-size="12">Read-only · equal terms</text>
 <rect x="36" y="96" width="120" height="200" rx="20" fill="var(--card)" stroke="var(--ink)" stroke-width="1.5"/>
 <rect x="48" y="118" width="96" height="150" rx="6" fill="var(--soft)"/>
 <text x="96" y="150" text-anchor="middle" font-size="12" fill="var(--ink)" font-weight="600">Allow?</text>
 <rect x="58" y="166" width="76" height="22" rx="6" fill="var(--acc)"/><text x="96" y="181" text-anchor="middle" font-size="11.5" fill="#fff" font-weight="600">Allow</text>
 <rect x="58" y="194" width="76" height="22" rx="6" fill="none" stroke="var(--rule)"/><text x="96" y="209" text-anchor="middle" font-size="11.5" fill="var(--ink)">Refuse</text>
 <text x="96" y="322" text-anchor="middle" font-weight="700" fill="var(--ink)" font-size="15">Landholder</text>
 <text x="96" y="340" text-anchor="middle" fill="var(--mute)" font-size="12.5">phone or counter</text>
 <path d="M488 150 L544 120 L600 150 Z" fill="var(--soft)" stroke="var(--ink)" stroke-width="1.5"/>
 <rect x="494" y="150" width="100" height="90" fill="var(--card)" stroke="var(--ink)" stroke-width="1.5"/>
 ${[0, 1, 2].map(i => `<rect x="${506 + i * 30}" y="166" width="14" height="56" fill="var(--soft)" stroke="var(--rule)"/>`).join('')}
 <text x="544" y="270" text-anchor="middle" font-weight="700" fill="var(--ink)" font-size="15">Builders</text>
 <text x="544" y="288" text-anchor="middle" fill="var(--mute)" font-size="12.5">banks, startups, apps</text>
 <g fill="none" stroke="var(--acc)" stroke-width="1.6" marker-end="url(#ar)">
  <path d="M488 130 C450 120 430 120 408 124"/><path d="M234 150 C200 150 185 150 160 156"/>
  <path d="M160 214 C190 222 205 222 234 222"/><path d="M408 214 C440 218 460 220 488 214"/>
  <path d="M234 286 C200 290 180 290 160 280" stroke-dasharray="4 4"/></g>
 <g font-size="12" fill="var(--ink)">
  <text x="448" y="108" text-anchor="middle">1 request</text><text x="196" y="140" text-anchor="middle">2 notice</text>
  <text x="196" y="242" text-anchor="middle">3 yes, signed</text><text x="448" y="238" text-anchor="middle">4 minimal answer</text>
  <text x="196" y="306" text-anchor="middle">5 receipt</text></g>
</svg>`;

export async function render() {
  const k = (await app.get('/stats')).body;
  const origin = location.origin;
  return `
  <section class="wrap pad"><div class="hero">
    <div>
      <p class="lbl">Assam · Land Record Access Licence · pilot</p>
      <h1>One licence for every builder. The landholder decides who sees their land.</h1>
      <p class="lead">Banks, startups and government apps read Assam’s land record through one gateway, on identical terms, only after the holder says yes. Every answer is signed, every access is logged, and a Time Machine rebuilds any plot’s record back to 1996.</p>
      <div class="ctas"><button class="pri" data-act="tourStart">Take the 3-minute tour</button><a class="btn" href="/sign-in" data-link>Try it yourself</a></div>
      <p class="tiny mute">You get your own private sandbox. Real Assam villages, land units and classes; invented people and organisations.</p>
    </div>
    <div>${flowSVG()}</div>
  </div>
  <div class="stats">
    <div><b>${k.activeConsents}</b><span>active consents in your sandbox</span></div>
    <div><b>${k.personalServed ? pct(k.consentIntegrity) : '100%'}</b><span>of personal answers backed by a valid consent, by design</span></div>
    <div><b>${k.blocked}</b><span>misuse attempts refused so far</span></div>
    <div><b>85.6%</b><span>of Assam’s holdings are small or marginal, so the rules must serve them</span></div>
  </div></section>

  <section class="band soft" id="how"><div class="wrap">
    <h2>How a request works</h2><p class="mute" style="max-width:62ch">The same five steps for a crop loan, a sale check, a scheme check or a title history. Nothing reaches a builder without the holder’s yes, except plain parcel facts that carry no names.</p>
    <div class="steps">
      <div><h4>The builder asks</h4><p>It names one purpose from a closed list. The purpose fixes the fields it may receive and the longest it may keep access.</p></div>
      <div><h4>The holder is told</h4><p>An SMS and an app notice in Assamese, Bengali or English say who is asking, why, what they will see and until when.</p></div>
      <div><h4>The holder decides</h4><p>Allow with a one-time code, or refuse. Offline holders do it at the Circle Office counter, with the notice read aloud.</p></div>
      <div><h4>A minimal, signed answer</h4><p>“Recorded holder: yes”, not the whole Jamabandi. The Department signs the copy and stands behind it, not behind the title.</p></div>
      <div><h4>A receipt, every time</h4><p>The holder sees who viewed their land and can withdraw in one tap. The builder must delete the data within 24 hours.</p></div>
    </div></div></section>

  <section class="band"><div class="wrap">
    <h2>Three ways in</h2>
    <div class="grid3 aud" style="margin-top:22px">
      <div class="card"><h3>Landholders</h3><p>Approve or refuse requests, see every access, withdraw, get alerts when anyone files an application on your plot, and trace your family’s land back to 1996.</p><a class="btn pri" href="/landholder" data-link>Open the landholder app</a></div>
      <div class="card"><h3>Banks, startups and apps</h3><p>Sign one licence, pass the sandbox tests, ask the holder for consent and receive signed answers that anyone can verify.</p><a class="btn" href="/builder" data-link>Open the builder portal</a></div>
      <div class="card"><h3>The Department</h3><p>See the public register of licensees, misuse alerts and penalties, officer reviews for protected land, complaints and a tamper-evident audit log.</p><a class="btn" href="/department" data-link>Open the console</a></div>
    </div></div></section>

  <section class="band ink"><div class="wrap">
    <h2>Safeguards that run in code, not just on paper</h2>
    <div class="safe" style="margin-top:20px">
      <div><h4>No search by name</h4><p>Queries start from a plot or a consenting holder. Listing “all land of a person” is refused and penalised.</p></div>
      <div><h4>Purpose binding</h4><p>A crop-loan check cannot ask for holder names. Extra fields are refused before the holder is even asked.</p></div>
      <div><h4>Scraping caught</h4><p>Rate limits and a hidden decoy record. Touching the decoy suspends the licence at once.</p></div>
      <div><h4>Protected tribal land</h4><p>No area-wide queries in notified belts and blocks. History requests there wait for an officer.</p></div>
      <div><h4>Tamper-evident log</h4><p>Every access is chained with SHA-256. Edit one line and verification fails at that line.</p></div>
      <div><h4>Equal terms</h4><p>One licence, one fee table and one queue for every builder, including government-supported apps.</p></div>
    </div></div></section>

  <section class="band"><div class="wrap grid2" style="align-items:center">
    <div><h2>An answer a bank can trust</h2><p class="mute">The builder gets only what the purpose allows, stamped with the time of the record and signed by the Department. Change a single character and the signature check fails, so a forged extract cannot pass.</p>
      <div class="row"><button class="pri" data-act="quickSignIn" data-role="builder" data-v="L1">Try it as a bank</button><a class="btn" href="/about" data-link>What is real here</a></div></div>
    <div class="card answer"><div class="row between" style="margin-bottom:10px"><b>Crop-loan land check</b><span class="tag ok">Signed</span></div>
      <table class="kvt"><tbody>
        <tr><th scope="row">Plot</th><td>Bagalijan, North Lakhimpur circle · dag 318</td></tr>
        <tr><th scope="row">Area</th><td>1 bigha 2 katha 5 lessa <span class="mute">(0.19 ha)</span></td></tr>
        <tr><th scope="row">Land class</th><td>Sali (salitoli)</td></tr>
        <tr><th scope="row">Applicant is a recorded holder</th><td>Yes</td></tr>
        <tr><th scope="row">Recorded charges</th><td>None</td></tr>
        <tr><th scope="row">Pending applications</th><td>None</td></tr>
      </tbody></table>
      <p class="tiny mute" style="margin:12px 0 0">Faithful copy of the Department’s record at 12 Jul 2027, 09:37. Not a guarantee of title. Shared with the holder’s consent, single use.</p></div>
  </div></section>`;
}

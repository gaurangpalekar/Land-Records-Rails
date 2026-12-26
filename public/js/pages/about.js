import { esc } from '../lib.js';

const REAL = [
  ['Land units', '1 bigha = 5 katha = 100 lessa = 14,400 sq ft; 7.475 bigha to a hectare (Assam Brahmaputra Valley measure).'],
  ['Land classes and pattas', 'Sali, lahi, basti, bari, faringati and roopit classes; periodic (myadi) and annual (eksonia) pattas, as used in Jamabandi and Chitha registers.'],
  ['Places', 'Districts, revenue circles and village names of North Lakhimpur (Lakhimpur) and Hailakandi circles, from Census 2011.'],
  ['Plot IDs', 'The 14-character ULPIN (Bhu-Aadhaar) format.'],
  ['Policy context', 'Chapter X of the Assam Land and Revenue Regulation, 1886 (tribal belts and blocks; 47 notified, 30 outside BTR); Mission Basundhara; the Digital Personal Data Protection Act, 2023 and DPDP Rules 2025; 85.6% of holdings small or marginal (Agriculture Census 2010–11).']
];
const FAKE = [
  ['People', 'Every landholder, mobile number and family relationship is invented.'],
  ['Plots and records', 'Dag and patta numbers, areas, charges, case and order numbers are invented. Belt status of the Ajaraguri plot is illustrative.'],
  ['Organisations', 'Every licensee carries “(demo)”. No real bank, firm or app is represented.'],
  ['Numbers', 'Fees, quotas and response times are indicative pilot settings, not decisions.']
];

export async function render() {
  return `<section class="wrap pad" style="max-width:980px">
  <p class="lbl">About this pilot</p><h1>What is real here, and what is not</h1>
  <p class="lead" style="max-width:66ch">This is a working model of the Land Record Access Licence our team proposes for the Revenue &amp; Disaster Management Department, Government of Assam. The rules run for real: consent, data minimisation, signatures, the audit chain and the sanctions ladder. The people do not exist.</p>
  <div class="grid2" style="margin-top:28px">
    <div class="card"><h3>Real</h3>${REAL.map(([a, b]) => `<p class="small"><b>${esc(a)}.</b> ${esc(b)}</p>`).join('')}</div>
    <div class="card"><h3>Invented</h3>${FAKE.map(([a, b]) => `<p class="small"><b>${esc(a)}.</b> ${esc(b)}</p>`).join('')}
      <p class="small"><b>No scraping.</b> Nothing was taken from Dharitree or any live record. Real names on real plots are personal data under the DPDP Act.</p></div>
  </div>
  <h2 style="margin-top:40px">The policy in six lines</h2>
  <ol class="small" style="max-width:72ch;line-height:1.7">
    <li><b>One licence, equal terms.</b> Banks, fintechs, legal-tech and government apps sign the same licence and connect to the same gateway. The register is public.</li>
    <li><b>Four tiers.</b> Tier 0 parcel facts with no names are free. Tier 1 needs the holder’s consent. Tier 2 is statutory access for officers and courts. Tier 3 is the Time Machine.</li>
    <li><b>A closed list of purposes.</b> Each fixes the fields that may be asked for and the longest access. No search by a person’s name, ever.</li>
    <li><b>Liability that matches reality.</b> The Department answers for a faithful, signed copy of its record at a stated time, not for the title itself.</li>
    <li><b>Safeguards with teeth.</b> Quotas, decoy records, officer review for tribal belts and blocks, and a ladder from warning to throttling to suspension.</li>
    <li><b>Measured on the people it is for.</b> Lender land-check time, small-holder reach against their 85.6% share, and consent integrity, published monthly.</li>
  </ol>
  <h2 style="margin-top:40px">How it is built</h2>
  <p class="small" style="max-width:72ch">Node.js and Express with SQLite. Each visitor gets an isolated sandbox with its own clock, keys and audit chain, cleared after 48 hours. Answers are digitally signed, and anyone can check them against the Department’s published key. The audit log is a SHA-256 hash chain. The front end is plain JavaScript under a strict content security policy. Sixth Schedule areas (Karbi Anglong, West Karbi Anglong, Dima Hasao and BTR) are out of scope.</p>
  <p class="tiny mute" style="margin-top:30px">ICH Policy Hackathon 2027 · Problem Statement 2, “Land records as public rails”. Not an official Government of Assam service.</p>
  </section>`;
}

# Land Record Rails · Assam pilot

A working, deployable model of the **Land Record Access Licence** proposed for the Revenue & Disaster Management Department, Government of Assam (ICH Policy Hackathon 2027, Problem Statement 2, "Land records as public rails").

It is a real website with a working gateway behind it, not a mock-up. The pages show results in plain language; the REST API under `/api/v1` stays available for technical testing but is not shown in the interface. A light and dark theme switch sits in the header.

| Page | What it does |
|---|---|
| `/` | Landing page, live sandbox stats, and an 11-step guided tour that drives the whole loop with live requests |
| `/landholder` | Landholder app: plots, requests in Assamese or Bengali, approval with a one-time code or at the Circle Office counter, "who viewed my land", withdrawal, alerts, grievances |
| `/builder` | Portal for banks, fintechs, legal-tech and government apps: licence, API key, consent requests limited by purpose, signed answers, signature checks, certification for sandbox applicants, misuse attempts |
| `/department` | Officer console: KPIs, public licensee register, alerts and the sanctions ladder, officer review for tribal belts and blocks, hash-chained audit log with tamper test, grievances |
| `/time-machine` | Rebuilds the record on any date since 1996 from a dated event ledger, with lineage, gaps, contradictions and source extracts |
| `/about` | What is real and what is invented |

**Data.** Village names (Census 2011), revenue circles, land units, land classes, patta types and the ULPIN format are real. Every person, plot number, order number and organisation is invented. Organisations carry "(demo)". Nothing is scraped from Dharitree.

## Run it locally

Needs Node.js 20 or later (22 recommended).

```bash
npm install
npm start            # http://localhost:3000
# or: npm run dev    # restarts on file changes
```

The first visit creates your own sandbox ("world") with a demo clock set to 12 Jul 2027, 09:30 IST, fresh API keys and an empty audit chain. **Reset** in the top strip starts a new one. Sandboxes not used for 48 hours are removed.

The landholder one-time code in the demo is `482913`, and it is shown on screen.

## Deploy on Render

### Option A: Blueprint (one click after pushing)

1. Push this folder to a GitHub or GitLab repository.
2. In Render choose **New → Blueprint**, pick the repository, and confirm. `render.yaml` creates a free Node web service, sets `NODE_ENV=production` and generates `SESSION_SECRET`.
3. Open the `onrender.com` URL when the deploy turns green. Health check: `/healthz`.

### Option B: Web Service by hand

New → Web Service → your repository, then:

| Setting | Value |
|---|---|
| Runtime | Node |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check path | `/healthz` |
| Environment | `NODE_ENV=production`, `SESSION_SECRET=<long random string>` |

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | set by Render | Port to listen on (defaults to 3000) |
| `NODE_ENV` | recommended | `production` marks the session cookie `Secure` |
| `SESSION_SECRET` | recommended | Signs session cookies. If missing, one is generated and kept in the database |
| `SIGNING_KEY_PEM` | optional | PKCS#8 PEM of a P-256 private key for ES256 signatures. Set it to keep the same public key (and `kid`) across redeploys |
| `DATABASE_PATH` | optional | SQLite file location. Point it at a persistent disk, for example `/var/data/rails.db` |

To make a signing key:

```bash
openssl ecparam -name prime256v1 -genkey -noout | openssl pkcs8 -topk8 -nocrypt
```

Paste the whole output, line breaks included, as `SIGNING_KEY_PEM`.

### Notes on the free plan

- Free instances go to sleep after about 15 minutes without traffic. The first visit afterwards takes up to a minute to wake. Open the site a minute before a demo.
- The free disk is not persistent: on a restart or redeploy the database starts empty and visitors' sandboxes are created again automatically. Nothing breaks. For lasting data, use a paid instance with a persistent disk mounted at `/var/data` and set `DATABASE_PATH=/var/data/rails.db`.
- Without `SIGNING_KEY_PEM`, a restart also makes a new signing key. Earlier responses then fail verification against the new JWKS, which is correct behaviour for a rotated key.

## Use the API from a terminal

API keys are no longer shown in the interface. To test from a terminal, read a key for your sandbox from the app API while signed in as a builder (`GET /api/app/builder` returns `apiKey`), then:

```bash
export BASE="https://<your-app>.onrender.com/api/v1"
export LRR_KEY="lrr_test_l1_..."

# Tier 0: public parcel facts, no names
curl "$BASE/parcels/AS08NL3104G318/facts" -H "Authorization: Bearer $LRR_KEY"

# Ask Rupa Gogoi (demo) for consent for a crop-loan check
curl -X POST "$BASE/consent/requests" -H "Authorization: Bearer $LRR_KEY" -H "Content-Type: application/json" \
  -d '{"purpose":"P01","ulpin":"AS08NL3104G318","holder_mobile":"98XXXXX214","fields":["ulpin","area","is_recorded_holder","charges"],"hours":72}'

# Approve it in the browser as Rupa (/landholder), then:
curl "$BASE/consent/requests/<request_id>" -H "Authorization: Bearer $LRR_KEY"
curl "$BASE/records/AS08NL3104G318?consent=<artefact_id>" -H "Authorization: Bearer $LRR_KEY"

# Anyone can check a signature
curl "https://<your-app>.onrender.com/.well-known/jwks.json"
curl -X POST "$BASE/verify" -H "Content-Type: application/json" -d '{"payload":{...},"signature":"..."}'

# Things the gateway refuses (and sanctions)
curl "$BASE/search?name=Rupa%20Gogoi" -H "Authorization: Bearer $LRR_KEY"          # 403, licence warned
curl "$BASE/records/AS08NL3104G318" -H "Authorization: Bearer $LRR_KEY"            # 403, no consent
```

An API key belongs to the sandbox it was issued in, so calls from your terminal act on the same sandbox as your browser: approve in the browser, fetch from the terminal.

## How it is built

```
server/
  index.js        Express app, security headers and CSP, static files, page routes
  db.js           SQLite (better-sqlite3, WAL); every mutable table is scoped by world
  crypto.js       ES256 signing (raw r||s), JWKS, canonical JSON, SHA-256
  data.js         Reference data: real geography and units, invented holders and plots, purposes, licensees, Time Machine ledgers
  core.js         Worlds and demo clock, consents, data minimisation, hash-chained audit, sanctions ladder, KPIs
  service.js      Gateway operations shared by the API and the app (facts, consent, fetch, history, certify, reviews)
  auth.js         Signed cookie sessions (one world per visitor) and Bearer API keys
  routes/api.js   Public REST API, /api/v1
  routes/app.js   First-party app API, /api/app
public/
  index.html, styles.css, favicon.svg
  js/app.js       History-API router, header, delegated events
  js/lib.js       Fetch helpers and shared UI pieces
  js/tour.js      Guided tour
  js/pages/*.js   One module per page
```

Design choices worth knowing:

- **Answers are signed** with ECDSA P-256 / SHA-256 over canonical JSON (keys sorted at every level). Signatures are base64url raw `r||s`, so browser WebCrypto verifies them directly.
- **The audit log is a hash chain**: each entry stores the hash of the previous entry. `POST /api/app/dept/audit/verify` walks it; the tamper button edits a row without fixing the chain so you can watch verification fail.
- **Data minimisation is enforced on the server**: a consent request cannot list fields outside its purpose, and the answer contains only consented fields. "Is the applicant the recorded holder" is answered yes or no, never with other co-holders' names.
- **No person-name search and no bulk village listing exist.** Calls to them are refused and recorded as violations. A decoy record suspends a licence at once.
- **Strict CSP** (`script-src 'self'`): no inline scripts or event handlers anywhere.

Not an official Government of Assam service.

// Signed-cookie sessions. A session holds the visitor's world and current demo role.
const crypto = require('crypto');
const { meta } = require('./db');
const C = require('./core');

let secret = process.env.SESSION_SECRET || meta.get('session_secret');
if (!secret) { secret = crypto.randomBytes(32).toString('hex'); meta.set('session_secret', secret); }

const mac = s => crypto.createHmac('sha256', secret).update(s).digest('base64url');
const seal = obj => { const s = Buffer.from(JSON.stringify(obj)).toString('base64url'); return s + '.' + mac(s); };
function open(v) {
  if (!v || !v.includes('.')) return null;
  const [s, m] = v.split('.');
  const a = Buffer.from(mac(s)), b = Buffer.from(m || '');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(s, 'base64url').toString()); } catch { return null; }
}
const parseCookies = h => Object.fromEntries((h || '').split(';').map(x => x.trim().split('=')).filter(x => x[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));

function setSession(res, sess) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `lrr=${encodeURIComponent(seal(sess))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=172800${secure}`);
}

// Ensures every app request has a live world; creates one on first visit.
function session(req, res, next) {
  let sess = open(parseCookies(req.headers.cookie).lrr);
  if (!sess || !C.worldExists(sess.w)) { sess = { w: C.createWorld(), role: null }; setSession(res, sess); }
  req.sess = sess; req.w = sess.w;
  req.setRole = role => { req.sess = { ...req.sess, role }; setSession(res, req.sess); };
  req.newWorld = () => { req.sess = { w: C.createWorld(), role: req.sess.role }; req.w = req.sess.w; setSession(res, req.sess); };
  next();
}

// Bearer API key for the public builder API.
function apiKey(req, res, next) {
  const m = (req.headers.authorization || '').match(/^Bearer\s+(\S+)$/i);
  const row = m && C.byKey(m[1]);
  if (!row) return res.status(401).json({ error: 'unauthenticated', message: 'Send your key as “Authorization: Bearer lrr_test_…”. Keys are on the Builder page.' });
  req.w = row.world; req.lic = row.licensee; next();
}

module.exports = { session, apiKey };

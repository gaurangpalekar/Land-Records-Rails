// Department signing key (ES256: ECDSA P-256 over SHA-256), canonical JSON, hashing.
const crypto = require('crypto');
const { meta } = require('./db');

const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'
  : JSON.stringify(v);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

// Key: from SIGNING_KEY_PEM if set, else generated once and kept in the database.
let pem = process.env.SIGNING_KEY_PEM || meta.get('signing_key');
if (!pem) {
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  meta.set('signing_key', pem);
}
const privateKey = crypto.createPrivateKey(pem);
const publicKey = crypto.createPublicKey(privateKey);
const jwk = publicKey.export({ format: 'jwk' });
const kid = sha(jwk.x + jwk.y).slice(0, 12);

const b64u = b => Buffer.from(b).toString('base64url');
function sign(obj) {
  return b64u(crypto.sign('sha256', Buffer.from(canon(obj)), { key: privateKey, dsaEncoding: 'ieee-p1363' }));
}
function verify(obj, sig) {
  try { return crypto.verify('sha256', Buffer.from(canon(obj)), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')); }
  catch { return false; }
}
const jwks = () => ({ keys: [{ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, kid, alg: 'ES256', use: 'sig' }] });
const rid = p => p + '-' + crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
const token = n => crypto.randomBytes(n).toString('base64url');

module.exports = { canon, sha, sign, verify, jwks, kid, rid, token };

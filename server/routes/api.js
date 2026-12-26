// Public builder API: /api/v1. Authenticated with a Bearer API key. Every call is logged.
const express = require('express');
const S = require('../service');
const C = require('../core');
const { db } = require('../db');
const { apiKey } = require('../auth');
const { verify, jwks } = require('../crypto');

const r = express.Router();

// unauthenticated helpers
r.post('/verify', (req, res) => {
  const { payload, signature } = req.body || {};
  if (!payload || !signature) return res.status(400).json({ error: 'bad_request', message: 'Send { payload, signature }. Payload is the signed object without signature, alg and kid.' });
  res.json({ valid: verify(payload, signature), alg: 'ES256', jwks: '/.well-known/jwks.json' });
});
r.get('/jwks', (req, res) => res.json(jwks()));

r.use(apiKey);
function log(req, out) {
  db.prepare('INSERT INTO api_log (id, world, at, actor, method, path, req, status, res) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(C.rid('REQ'), req.w, Date.now(), req.lic, req.method, req.originalUrl.replace(/^\/api/, ''), JSON.stringify({ query: req.query, body: req.body || {} }), out.status, JSON.stringify(out.body));
}
const send = (req, res, out) => { log(req, out); res.status(out.status).json(out.body); };

r.get('/parcels/:ulpin/facts', (req, res) => send(req, res, S.facts(req.w, req.lic, req.params.ulpin)));
r.get('/search', (req, res) => send(req, res, S.searchByName(req.w, req.lic, req.query.name)));
r.get('/villages/:village/parcels', (req, res) => send(req, res, S.villageList(req.w, req.lic, req.params.village)));
r.post('/consent/requests', (req, res) => send(req, res, S.requestConsent(req.w, req.lic, req.body || {})));
r.get('/consent/requests/:id', (req, res) => send(req, res, S.consentStatus(req.w, req.lic, req.params.id)));
r.get('/records/:ulpin', (req, res) => send(req, res, S.fetchRecord(req.w, req.lic, req.params.ulpin, req.query.consent)));
r.get('/history/:ulpin', (req, res) => send(req, res, S.history(req.w, req.lic, req.params.ulpin, req.query.asOf)));
r.post('/sandbox/certify', (req, res) => send(req, res, S.certify(req.w, req.lic)));
r.get('/me', (req, res) => { const L = C.lic(req.w, req.lic); send(req, res, { status: 200, body: { licence: L.id, name: L.name, status: L.status, purposes: L.purposes, quota_per_day: L.quota } }); });
r.use((req, res) => send(req, res, S.err(404, 'no_route', `${req.method} ${req.originalUrl} is not an endpoint.`)));

module.exports = r;

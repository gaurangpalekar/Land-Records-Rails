// Land Record Rails — web server.
const path = require('path');
const express = require('express');
const C = require('./core');
const { session } = require('./auth');
const { jwks } = require('./crypto');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; script-src 'self'");
  next();
});

app.get('/healthz', (req, res) => res.json({ ok: true }));
app.get('/.well-known/jwks.json', (req, res) => res.json(jwks()));

// public API with CORS so judges can call it from anywhere
app.use('/api/v1', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
}, require('./routes/api'));
app.use('/api/app', session, require('./routes/app'));
app.use('/api', (req, res) => res.status(404).json({ error: 'no_route', message: 'Not an endpoint.' }));

// static site and client-side routes
const pub = path.join(__dirname, '..', 'public');
app.use(express.static(pub, { maxAge: '1h', index: false }));
const pages = ['/', '/sign-in', '/landholder', '/builder', '/department', '/time-machine', '/developers', '/about'];
app.get(pages, session, (req, res) => res.sendFile(path.join(pub, 'index.html')));
app.use((req, res) => res.status(404).sendFile(path.join(pub, 'index.html')));

app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'server_error', message: 'Something went wrong.' }); });

// clean up visitor worlds older than 48 hours, every hour
setInterval(() => { const n = C.pruneWorlds(); if (n) console.log(`pruned ${n} old demo worlds`); }, 3600e3).unref();

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Land Record Rails on http://localhost:${port}`));

const crypto = require('node:crypto');
const express = require('express');
const config = require('./config');
const logger = require('./logger');
const db = require('./db');
const metrics = require('./metrics');
const views = require('./views');
const { verifyPassword, createSession, readSession, parseCookies } = require('./auth');

const release = config.release;
const SESSION_COOKIE = 'ss_session';

if (config.requestedVersion !== config.version) {
  logger.warn('app.unknown_version', { requested: config.requestedVersion, using: config.version });
}
if (config.isVercel && config.sessionSecret === 'dev-only-secret-change-me') {
  logger.warn('app.insecure_session_secret', { message: 'Set SESSION_SECRET in your Vercel project settings' });
}

db.init();
logger.info('app.start', {
  release_notes: release.notes,
  node: process.version,
  platform: config.isVercel ? 'vercel' : 'local',
  log_file: config.logFile,
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// Give every request an ID and log it when it finishes.
app.use((req, res, next) => {
  req.id = crypto.randomUUID().slice(0, 8);
  req.startedAt = Date.now();
  res.setHeader('x-request-id', req.id);
  res.setHeader('x-app-version', config.version);
  res.on('finish', () => {
    const durationMs = Date.now() - req.startedAt;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    logger[level]('http.request', {
      request_id: req.id,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration_ms: durationMs,
      client_ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress,
    });
    if (req.path === '/api/login' && req.method === 'POST') metrics.record(res.statusCode, durationMs);
  });
  next();
});

function currentUser(req) {
  return readSession(parseCookies(req.headers.cookie)[SESSION_COOKIE], config.sessionSecret);
}

function findUserByEmail(conn, email) {
  if (release.customersTable) {
    return db.query(conn, 'SELECT id, email, name, password_hash FROM customers WHERE email = ?', [email], { one: true });
  }
  if (release.caseInsensitiveLookup) {
    return db.query(conn, 'SELECT id, email, name, password_hash FROM users WHERE lower(email) = lower(?)', [email], {
      one: true,
    });
  }
  return db.query(conn, 'SELECT id, email, name, password_hash FROM users WHERE email = ?', [email], { one: true });
}

app.get('/', (req, res) => {
  if (currentUser(req)) return res.redirect('/account');
  res.type('html').send(views.loginPage());
});

// Public training guide so students can inspect the active exercise before logging in.
app.get('/training', (req, res) => {
  res.type('html').send(views.trainingPage());
});

app.post('/api/login', async (req, res) => {
  const email = String(req.body.email || '').trim();
  const password = String(req.body.password || '');
  const user = logger.maskEmail(email);

  if (!email || !password) {
    logger.warn('login.validation_failed', { request_id: req.id, user });
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  let conn;
  try {
    conn = await db.pool.acquire();
  } catch (err) {
    logger.error('db.pool.acquire_timeout', {
      request_id: req.id,
      user,
      error: { code: err.code, message: err.message },
      pool: db.pool.stats(),
    });
    return res.status(503).json({ error: 'Sign in is temporarily unavailable. Please try again shortly.' });
  }

  try {
    const account = await findUserByEmail(conn, email);

    if (!account || !verifyPassword(password, account.password_hash)) {
      if (release.failedLoginTracking) {
        await db.query(conn, 'UPDATE users SET failed_attempts = failed_attempts + 1 WHERE email = ?', [email]);
        logger.warn('login.failed', { request_id: req.id, user, reason: account ? 'bad_password' : 'unknown_user' });
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      db.pool.release(conn);
      logger.warn('login.failed', { request_id: req.id, user, reason: account ? 'bad_password' : 'unknown_user' });
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    await db.query(conn, 'UPDATE users SET last_login_at = ?, failed_attempts = 0 WHERE id = ?', [
      new Date().toISOString(),
      account.id,
    ]);
    db.pool.release(conn);

    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(createSession(account.email, config.sessionSecret))}; HttpOnly; Path=/; SameSite=Lax; Max-Age=3600${config.isVercel ? '; Secure' : ''}`
    );
    logger.info('login.success', { request_id: req.id, user, duration_ms: Date.now() - req.startedAt });
    return res.json({ ok: true, redirect: '/account' });
  } catch (err) {
    db.pool.release(conn);
    logger.error('login.error', {
      request_id: req.id,
      user,
      error: { name: err.name, code: err.code, message: err.message },
      pool: db.pool.stats(),
    });
    return res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  }
});

app.get('/account', async (req, res, next) => {
  const session = currentUser(req);
  if (!session) return res.redirect('/');
  let conn;
  try {
    conn = await db.pool.acquire();
    const account = await db.query(conn, 'SELECT name FROM users WHERE email = ?', [session.email], { one: true });
    const products = await db.query(conn, 'SELECT name, description, price_ngn FROM products ORDER BY id');
    db.pool.release(conn);
    res.type('html').send(views.accountPage(account ? account.name : 'there', products));
  } catch (err) {
    if (conn) db.pool.release(conn);
    next(err);
  }
});

app.post('/logout', (req, res) => {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0`);
  res.redirect('/');
});

// Health check: can we get a database connection and run a simple query?
app.get('/health', async (req, res) => {
  let conn;
  try {
    conn = await db.pool.acquire(1000);
    await db.query(conn, 'SELECT 1 AS ok', [], { one: true });
    db.pool.release(conn);
    res.json({ status: 'ok', version: config.version, pool: db.pool.stats() });
  } catch (err) {
    if (conn) db.pool.release(conn);
    logger.error('health.failed', { request_id: req.id, error: { code: err.code, message: err.message }, pool: db.pool.stats() });
    res.status(503).json({ status: 'unhealthy', version: config.version, error: err.message, pool: db.pool.stats() });
  }
});

// Login SLIs for this server instance.
app.get('/metrics', (req, res) => {
  res.json({ ...metrics.snapshot(), pool: db.pool.stats() });
});

// Read the log file from the browser. Protected by LOG_VIEW_TOKEN when deployed.
app.get('/logs', (req, res) => {
  if (config.logViewToken && req.query.token !== config.logViewToken) {
    return res.status(401).type('text').send('Add ?token=YOUR_LOG_VIEW_TOKEN to view logs.\n');
  }
  if (!config.logViewToken && config.isVercel) {
    return res.status(403).type('text').send('Set LOG_VIEW_TOKEN in your Vercel project settings to enable this page.\n');
  }
  const lines = Math.min(Number(req.query.lines) || 100, 2000);
  const rows = logger.tail(lines, { level: req.query.level, event: req.query.event });
  res.type('text').send(rows.join('\n') + '\n');
});

app.use((req, res) => res.status(404).type('text').send('Not found\n'));

app.use((err, req, res, _next) => {
  logger.error('app.unhandled_error', {
    request_id: req.id,
    path: req.path,
    error: { name: err.name, code: err.code, message: err.message },
  });
  res.status(500).type('text').send('Internal server error\n');
});

module.exports = app;

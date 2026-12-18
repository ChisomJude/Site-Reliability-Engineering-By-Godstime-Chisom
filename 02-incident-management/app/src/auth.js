const crypto = require('node:crypto');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 32);
  return crypto.timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
}

// Sessions are a signed cookie: email|expiry|signature. No session store needed.
function sign(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function createSession(email, secret, ttlMs = 60 * 60 * 1000) {
  const payload = `${email}|${Date.now() + ttlMs}`;
  return `${payload}|${sign(payload, secret)}`;
}

function readSession(cookie, secret) {
  const parts = String(cookie || '').split('|');
  if (parts.length !== 3) return null;
  const [email, expires, signature] = parts;
  const expected = sign(`${email}|${expires}`, secret);
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  if (Number(expires) < Date.now()) return null;
  return { email };
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

module.exports = { hashPassword, verifyPassword, createSession, readSession, parseCookies };

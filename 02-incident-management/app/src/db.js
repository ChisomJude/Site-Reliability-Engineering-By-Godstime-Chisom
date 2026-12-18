const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');
const logger = require('./logger');
const { hashPassword } = require('./auth');

// node:sqlite is built into Node 22. Hide its "experimental" startup warning to keep logs clean.
const originalEmitWarning = process.emitWarning;
process.emitWarning = (warning, ...args) => {
  if (String(warning).includes('SQLite')) return;
  return originalEmitWarning.call(process, warning, ...args);
};
const { DatabaseSync } = require('node:sqlite');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A small connection pool. Every request must acquire a connection and release it when done.
class Pool {
  constructor(file, size) {
    this.file = file;
    this.size = size;
    this.all = [];
    this.free = [];
    this.waiting = [];
  }

  open() {
    const conn = new DatabaseSync(this.file);
    conn.exec('PRAGMA busy_timeout = 2000');
    conn.id = this.all.length + 1;
    this.all.push(conn);
    return conn;
  }

  acquire(timeoutMs = config.poolAcquireTimeoutMs) {
    if (this.free.length) return Promise.resolve(this.free.pop());
    if (this.all.length < this.size) return Promise.resolve(this.open());

    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject };
      waiter.timer = setTimeout(() => {
        this.waiting = this.waiting.filter((w) => w !== waiter);
        const err = new Error(`Timed out after ${timeoutMs}ms waiting for a database connection`);
        err.code = 'POOL_ACQUIRE_TIMEOUT';
        reject(err);
      }, timeoutMs);
      this.waiting.push(waiter);
    });
  }

  release(conn) {
    if (!conn) return;
    const next = this.waiting.shift();
    if (next) {
      clearTimeout(next.timer);
      next.resolve(conn);
    } else {
      this.free.push(conn);
    }
  }

  stats() {
    return {
      size: this.size,
      open: this.all.length,
      in_use: this.all.length - this.free.length,
      idle: this.free.length,
      waiting: this.waiting.length,
    };
  }
}

let pool;

const SNEAKERS = [
  ['Lagos Runner', 'Lightweight daily trainer', 85000],
  ['Eko Court Classic', 'Leather low-top for everyday wear', 120000],
  ['Harmattan Trail', 'Grippy outsole for rough paths', 98000],
  ['Victoria Island Slip-On', 'Easy on, easy off canvas shoe', 45000],
];

const USERS = [
  ['ada@shopsneakers.com', 'Ada Obi', 'Sneakers123!'],
  ['tunde@shopsneakers.com', 'Tunde Bakare', 'AirMax2026!'],
  ['zainab@shopsneakers.com', 'Zainab Musa', 'RunFast99!'],
];

function init() {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  const setup = new DatabaseSync(config.dbPath);
  setup.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price_ngn INTEGER NOT NULL
    );
  `);

  const { count } = setup.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (count === 0) {
    const insertUser = setup.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)');
    for (const [email, name, password] of USERS) insertUser.run(email, name, hashPassword(password));
    const insertProduct = setup.prepare('INSERT INTO products (name, description, price_ngn) VALUES (?, ?, ?)');
    for (const p of SNEAKERS) insertProduct.run(...p);
    logger.info('db.seeded', { users: USERS.length, products: SNEAKERS.length });
  }

  if (config.runMigrations) runMigrations(setup);
  setup.close();

  pool = new Pool(config.dbPath, config.poolSize);
  logger.info('db.ready', { db_path: config.dbPath, pool_size: config.poolSize });
}

// Migration 001: copy accounts into the new customers table used from release 1.3.0.
function runMigrations(conn) {
  const exists = conn
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'customers'")
    .get();
  if (exists) {
    logger.info('db.migration.skipped', { migration: '001_create_customers', reason: 'already applied' });
    return;
  }
  conn.exec(`
    CREATE TABLE customers AS SELECT * FROM users;
    CREATE UNIQUE INDEX idx_customers_email ON customers(email);
  `);
  logger.info('db.migration.applied', { migration: '001_create_customers' });
}

// Runs a query and logs it if it was slow.
// The local table only has a few rows, so a full table scan would be instant here.
// To behave like production (millions of rows), a query that cannot use an index gets extra delay.
async function query(conn, sql, params = [], { one = false } = {}) {
  const started = Date.now();
  const plan = conn
    .prepare(`EXPLAIN QUERY PLAN ${sql}`)
    .all(...params)
    .map((row) => row.detail)
    .join('; ');

  const fullScan = /\bSCAN (users|customers)\b/.test(plan);
  if (fullScan) await sleep(2500 + Math.floor(Math.random() * 2000));

  const stmt = conn.prepare(sql);
  const result = /^\s*select/i.test(sql) ? (one ? stmt.get(...params) : stmt.all(...params)) : stmt.run(...params);

  const durationMs = Date.now() - started;
  if (durationMs >= config.slowQueryMs) {
    logger.warn('db.query.slow', {
      duration_ms: durationMs,
      sql,
      query_plan: plan,
      table_rows_estimate: fullScan ? config.simulatedTableRows : undefined,
      pool: pool.stats(),
    });
  }
  return result;
}

module.exports = {
  init,
  query,
  get pool() {
    return pool;
  },
};

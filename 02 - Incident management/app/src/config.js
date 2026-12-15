const path = require('node:path');

// On Vercel the only writable folder is /tmp, so the database and log file live there.
const isVercel = Boolean(process.env.VERCEL);
const baseDir = isVercel ? '/tmp' : path.join(__dirname, '..');

// Each release adds a feature. Switch releases with the APP_VERSION environment variable.
const RELEASES = {
  '1.0.0': { notes: 'Baseline login' },
  '1.1.0': { notes: 'Tracks failed login attempts for upcoming account lockout', failedLoginTracking: true },
  '1.2.0': { notes: 'Case-insensitive email login', caseInsensitiveLookup: true },
  '1.3.0': { notes: 'Reads accounts from the new customers table', customersTable: true },
};

const requestedVersion = process.env.APP_VERSION || '1.0.0';
const version = RELEASES[requestedVersion] ? requestedVersion : '1.0.0';

module.exports = {
  appName: 'ShopSneakers',
  version,
  requestedVersion,
  release: RELEASES[version],
  releases: RELEASES,
  port: Number(process.env.PORT || 3000),
  isVercel,
  dbPath: process.env.DB_PATH || path.join(baseDir, 'data', 'shopsneakers.db'),
  logFile: process.env.LOG_FILE || path.join(baseDir, 'logs', 'app.log'),
  poolSize: Number(process.env.DB_POOL_SIZE || 5),
  poolAcquireTimeoutMs: Number(process.env.DB_POOL_TIMEOUT_MS || 3000),
  slowQueryMs: Number(process.env.SLOW_QUERY_MS || 500),
  // The local database is tiny. This is the size of the "production" users table we pretend to have.
  simulatedTableRows: 2000000,
  runMigrations: process.env.RUN_MIGRATIONS === 'true',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
  logViewToken: process.env.LOG_VIEW_TOKEN || '',
  slo: {
    availabilityTarget: 99.5, // % of login requests that do not fail with a 5xx
    latencyThresholdMs: 1000, // a login is "fast" if it completes under this
    latencyTarget: 95, // % of login requests that must be fast
  },
};

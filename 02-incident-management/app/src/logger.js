const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');

fs.mkdirSync(path.dirname(config.logFile), { recursive: true });

// Every log line is one JSON object, so it can be searched with grep or jq.
function write(level, event, fields = {}) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    version: config.version,
    ...fields,
  };
  const line = JSON.stringify(entry);
  try {
    fs.appendFileSync(config.logFile, line + '\n');
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', event: 'logger.write_failed', message: err.message }));
  }
  if (level === 'error') console.error(line);
  else console.log(line);
}

function maskEmail(email) {
  const value = String(email || '');
  const [name, domain] = value.split('@');
  if (!domain) return '***';
  return `${name.slice(0, 2)}***@${domain}`;
}

function tail(lines = 100, filters = {}) {
  let content = '';
  try {
    content = fs.readFileSync(config.logFile, 'utf8');
  } catch {
    return [];
  }
  let rows = content.split('\n').filter(Boolean);
  if (filters.level) rows = rows.filter((r) => r.includes(`"level":"${filters.level}"`));
  if (filters.event) rows = rows.filter((r) => r.includes(`"event":"${filters.event}`));
  return rows.slice(-lines);
}

module.exports = {
  debug: (event, fields) => write('debug', event, fields),
  info: (event, fields) => write('info', event, fields),
  warn: (event, fields) => write('warn', event, fields),
  error: (event, fields) => write('error', event, fields),
  maskEmail,
  tail,
};

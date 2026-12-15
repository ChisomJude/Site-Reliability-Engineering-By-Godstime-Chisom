// Sends a mix of good and bad logins so incidents show up in logs and metrics.
// Usage: node scripts/traffic.js --url http://localhost:3000 --requests 50 --fail-rate 0.3 --concurrency 3

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(' ')
    .split('--')
    .filter(Boolean)
    .map((pair) => pair.trim().split(/\s+/))
);

const url = (args.url || 'http://localhost:3000').replace(/\/$/, '');
const total = Number(args.requests || 50);
const failRate = Number(args['fail-rate'] ?? 0.3);
const concurrency = Number(args.concurrency || 3);

const goodUsers = [
  ['ada@shopsneakers.com', 'Sneakers123!'],
  ['tunde@shopsneakers.com', 'AirMax2026!'],
  ['zainab@shopsneakers.com', 'RunFast99!'],
];

const results = [];
let sent = 0;

async function one() {
  const bad = Math.random() < failRate;
  const [email, password] = goodUsers[Math.floor(Math.random() * goodUsers.length)];
  const started = Date.now();
  let status = 0;
  try {
    const res = await fetch(`${url}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: bad ? 'wrong-password' : password }),
    });
    status = res.status;
  } catch {
    status = 'network_error';
  }
  const ms = Date.now() - started;
  results.push({ status, ms, bad });
  process.stdout.write(`${String(results.length).padStart(3)}  ${bad ? 'bad ' : 'good'} password  ->  ${status}  ${ms}ms\n`);
}

async function worker() {
  while (sent < total) {
    sent += 1;
    await one();
  }
}

(async () => {
  console.log(`Sending ${total} logins to ${url} (fail rate ${failRate}, concurrency ${concurrency})\n`);
  await Promise.all(Array.from({ length: concurrency }, worker));

  const byStatus = results.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
  const good = results.filter((r) => !r.bad);
  const goodOk = good.filter((r) => r.status === 200).length;
  const serverErrors = results.filter((r) => typeof r.status !== 'number' || r.status >= 500).length;
  const sorted = results.map((r) => r.ms).sort((a, b) => a - b);
  const p95 = sorted[Math.max(0, Math.ceil(0.95 * sorted.length) - 1)] || 0;

  console.log('\nSummary');
  console.log('  Status codes:          ', byStatus);
  console.log(`  Correct-password logins that succeeded: ${goodOk}/${good.length}`);
  console.log(`  Server errors (5xx or network):          ${serverErrors}/${results.length}`);
  console.log(`  p95 latency:                             ${p95}ms`);
})();

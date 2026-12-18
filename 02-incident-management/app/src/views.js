const config = require('./config');

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const styles = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #0f0f10; color: #f4f4f5; min-height: 100vh; display: flex; flex-direction: column; }
  header { padding: 20px 32px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #27272a; }
  .brand { font-weight: 800; font-size: 22px; letter-spacing: -0.5px; }
  .brand span { color: #f5b301; }
  main { flex: 1; display: flex; align-items: center; justify-content: center; padding: 32px 16px; }
  .card { background: #18181b; border: 1px solid #27272a; border-radius: 16px; padding: 32px; width: 100%; max-width: 400px; }
  h1 { margin: 0 0 6px; font-size: 24px; }
  p.sub { margin: 0 0 24px; color: #a1a1aa; font-size: 14px; }
  label { display: block; font-size: 13px; color: #d4d4d8; margin-bottom: 6px; }
  input { width: 100%; padding: 12px 14px; border-radius: 10px; border: 1px solid #3f3f46; background: #0f0f10; color: #f4f4f5; font-size: 15px; margin-bottom: 16px; }
  input:focus { outline: 2px solid #f5b301; border-color: transparent; }
  button { width: 100%; padding: 12px; border: 0; border-radius: 10px; background: #f5b301; color: #111; font-weight: 700; font-size: 15px; cursor: pointer; }
  button:disabled { opacity: 0.6; cursor: wait; }
  .alert { display: none; padding: 12px 14px; border-radius: 10px; font-size: 14px; margin-bottom: 16px; }
  .alert.error { display: block; background: #3b1219; color: #fecdd3; border: 1px solid #7f1d1d; }
  .meta { margin-top: 16px; font-size: 12px; color: #71717a; text-align: center; }
  footer { padding: 16px; text-align: center; font-size: 12px; color: #71717a; border-top: 1px solid #27272a; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; width: 100%; max-width: 900px; }
  .product { background: #18181b; border: 1px solid #27272a; border-radius: 14px; padding: 20px; }
  .product .shoe { font-size: 40px; }
  .product h3 { margin: 10px 0 4px; font-size: 16px; }
  .product p { margin: 0 0 10px; color: #a1a1aa; font-size: 13px; }
  .price { color: #f5b301; font-weight: 700; }
  .link-btn { background: none; border: 1px solid #3f3f46; color: #f4f4f5; width: auto; padding: 8px 14px; font-weight: 500; }
  a { color: #f5c542; }
  .nav { display: flex; align-items: center; gap: 16px; }
  .nav a { color: #f4f4f5; font-size: 14px; }
  .training { width: 100%; max-width: 1000px; }
  .training h1 { font-size: 32px; margin-bottom: 8px; }
  .training p { color: #c4c4cc; line-height: 1.6; }
  .banner { background: #292313; border: 1px solid #66501a; padding: 16px 20px; border-radius: 12px; margin: 20px 0; }
  .cases { display: grid; gap: 16px; }
  .case { background: #18181b; border: 1px solid #303036; border-radius: 14px; padding: 20px; }
  .case.active { border-color: #f5b301; box-shadow: 0 0 0 1px #f5b301; }
  .case h2 { margin: 0 0 8px; font-size: 20px; }
  .case h3 { margin: 18px 0 6px; font-size: 14px; color: #f5c542; }
  .case p { margin: 6px 0; }
  .case ul, .case ol { color: #d4d4d8; line-height: 1.7; padding-left: 22px; }
  .tag { display: inline-block; border-radius: 999px; padding: 4px 10px; background: #29292e; color: #ddd; font-size: 12px; margin-bottom: 8px; }
  .tag.active { background: #f5b301; color: #111; font-weight: 700; }
  .case details { margin-top: 14px; border-top: 1px solid #333; padding-top: 12px; }
  .case summary { color: #f5c542; cursor: pointer; font-weight: 700; }
  .endpoint { display: inline-block; font-family: ui-monospace, monospace; background: #101014; padding: 5px 8px; border-radius: 6px; }
  .actions { display: flex; gap: 16px; flex-wrap: wrap; margin: 18px 0; }
  @media (max-width: 600px) { header { padding: 16px; } .training h1 { font-size: 26px; } .case { padding: 16px; } }
`;

function layout(title, body, headerRight = '') {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)} | ${config.appName}</title>
  <style>${styles}</style>
</head>
<body>
  <header><div class="brand">Shop<span>Sneakers</span></div><div class="nav"><a href="/training">Incident training</a>${headerRight}</div></header>
  ${body}
  <footer>Training app for the SRE Beginner's Guide. Not a real store. Release ${escape(config.version)}</footer>
</body>
</html>`;
}

function loginPage() {
  return layout(
    'Sign in',
    `<main>
    <div class="card">
      <h1>Welcome back</h1>
      <p class="sub">Sign in to view your sneakers and orders.</p>
      <div id="alert" class="alert" role="alert"></div>
      <form id="login-form" novalidate>
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="username" required>
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required>
        <button id="submit" type="submit">Sign in</button>
      </form>
      <div class="meta" id="timing"></div>
    </div>
  </main>
  <script>
    const form = document.getElementById('login-form');
    const alertBox = document.getElementById('alert');
    const button = document.getElementById('submit');
    const timing = document.getElementById('timing');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.className = 'alert';
      button.disabled = true;
      button.textContent = 'Signing in...';
      const started = performance.now();
      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.email.value, password: form.password.value }),
        });
        const data = await res.json().catch(() => ({}));
        const ms = Math.round(performance.now() - started);
        timing.textContent = 'Response ' + res.status + ' in ' + ms + 'ms. Request ID: ' + (res.headers.get('x-request-id') || 'n/a');
        if (res.ok) { window.location.href = data.redirect || '/account'; return; }
        alertBox.textContent = data.error || 'Something went wrong. Please try again.';
        alertBox.className = 'alert error';
      } catch (err) {
        alertBox.textContent = 'Network error. Please check your connection.';
        alertBox.className = 'alert error';
      } finally {
        button.disabled = false;
        button.textContent = 'Sign in';
      }
    });
  </script>`
  );
}

function accountPage(name, products) {
  const cards = products
    .map(
      (p) => `<div class="product"><div class="shoe">&#128095;</div><h3>${escape(p.name)}</h3>
      <p>${escape(p.description)}</p><div class="price">NGN ${Number(p.price_ngn).toLocaleString('en-NG')}</div></div>`
    )
    .join('');
  return layout(
    'My account',
    `<main style="flex-direction:column;gap:24px">
      <div style="width:100%;max-width:900px"><h1>Hi ${escape(name)}, you're signed in.</h1>
      <p class="sub">Picked for you this week</p></div>
      <div class="grid">${cards}</div>
    </main>`,
    `<form method="post" action="/logout"><button class="link-btn" type="submit">Sign out</button></form>`
  );
}

const incidentCases = [
  {
    version: '1.1.0', title: 'Login outage: database connection leak', release: 'Failed login tracking',
    impact: 'After several incorrect-password attempts, new logins time out. Even valid credentials stop working once the connection pool is exhausted.',
    reproduce: 'Submit five incorrect passwords, then try a valid login. Check /health and /metrics as the pool fills.',
    signals: ['/health returns unhealthy with in_use: 5 and idle: 0', '/metrics shows login 503 errors and high latency', 'Logs show db.pool.acquire_timeout after the pool fills'],
    cause: 'The failed-login tracking branch returns a response without releasing its database connection.',
    mitigation: 'Roll back APP_VERSION to 1.0.0 and redeploy. A fresh serverless instance may temporarily clear the pool, but that does not fix the leak.',
    fix: 'Release the connection on every code path. Use try/finally around acquired connections so early returns cannot leak them. Add a repeated-failed-login check and a pool saturation alert.',
  },
  {
    version: '1.2.0', title: 'Slow logins: full table scan', release: 'Case-insensitive email lookup',
    impact: 'Logins still succeed, but take several seconds because each lookup scans the users table.',
    reproduce: 'Try a login and compare response times with /metrics. Check the slow-query log entry and its query plan.',
    signals: ['/health stays green', '/metrics shows poor fast-login percentage and high p95 latency', 'Logs show db.query.slow with query_plan: SCAN users'],
    cause: 'Applying lower() to the email column prevents SQLite from using the existing index.',
    mitigation: 'Roll back APP_VERSION to 1.0.0 and redeploy.',
    fix: 'Normalize email addresses when saving them and lowercase the submitted address before an indexed equality lookup, or create an expression index on lower(email).',
  },
  {
    version: '1.3.0', title: 'Login outage: missing database migration', release: 'New customers table',
    impact: 'Every login fails quickly with a server error, while the basic database health check remains green.',
    reproduce: 'Submit a valid login, then compare /health with /metrics and inspect the login.error log entry.',
    signals: ['/health returns ok because the database connection works', '/metrics shows login 500 errors', 'Logs show login.error with “no such table: customers”'],
    cause: 'The app reads from the customers table before the migration has created it.',
    mitigation: 'Roll back APP_VERSION to 1.0.0 and redeploy, or set RUN_MIGRATIONS=true and redeploy to apply the migration.',
    fix: 'Run database migrations before routing traffic to the new code. Make schema changes backward compatible so code and schema can be deployed safely in stages.',
  },
];

function trainingPage() {
  const currentCase = incidentCases.find((item) => item.version === config.version);
  const status = currentCase
    ? `<strong>Active exercise: ${escape(currentCase.version)} — ${escape(currentCase.title)}</strong><br>${escape(currentCase.impact)}`
    : '<strong>Healthy baseline: 1.0.0</strong><br>No incident is active. Ask the instructor to select an incident release in Vercel project settings and redeploy.';
  const caseCards = incidentCases.map((item) => {
    const active = item.version === config.version;
    return `<article class="case${active ? ' active' : ''}">
      <span class="tag${active ? ' active' : ''}">${active ? 'CURRENT RELEASE' : 'CASE ' + escape(item.version)}</span>
      <h2>${escape(item.title)}</h2>
      <p><strong>Release:</strong> ${escape(item.release)}</p>
      <h3>Incident case</h3><p>${escape(item.impact)}</p>
      <h3>Try this</h3><p>${escape(item.reproduce)}</p>
      <h3>Signals to investigate</h3><ul>${item.signals.map((signal) => `<li>${escape(signal)}</li>`).join('')}</ul>
      <details><summary>Reveal diagnosis and fix</summary>
        <h3>Root cause</h3><p>${escape(item.cause)}</p>
        <h3>Mitigation</h3><p>${escape(item.mitigation)}</p>
        <h3>Permanent fix</h3><p>${escape(item.fix)}</p>
      </details>
    </article>`;
  }).join('');

  return layout('Incident training', `<main><div class="training">
    <h1>Incident training center</h1>
    <p>Work the incident like an on-call engineer: detect the impact, gather evidence, identify the cause, mitigate, then verify recovery.</p>
    <div class="banner">${status}</div>
    <div class="actions"><a class="endpoint" href="/health">Health check: /health</a><a class="endpoint" href="/metrics">Login SLIs: /metrics</a><a class="endpoint" href="/logs">Protected logs: /logs (token required)</a></div>
    <section class="case"><h2>Student investigation steps</h2>
      <ol><li>Record the active release shown in the page footer and the symptoms you observe.</li><li>Check <a href="/health">/health</a> and <a href="/metrics">/metrics</a>.</li><li>Reproduce the problem using the active case and find matching events in the Vercel runtime logs.</li><li>Write down impact, timeline, evidence, mitigation, and a prevention action before revealing the fix.</li><li>After the instructor changes the release and redeploys, repeat the checks to verify recovery.</li></ol>
      <p>To run a different exercise, the instructor changes <code>APP_VERSION</code> to <code>1.1.0</code>, <code>1.2.0</code>, or <code>1.3.0</code> in Vercel Environment Variables, then redeploys.</p>
      <p>On Vercel, metrics and local log files belong to individual serverless instances and may reset. Use the Vercel Logs view if an instance's <code>/logs</code> output is incomplete.</p>
    </section>
    <h2 style="margin-top:28px">Incident cases and fixes</h2>
    <div class="cases">${caseCards}</div>
  </div></main>`);
}

module.exports = { loginPage, accountPage, trainingPage };

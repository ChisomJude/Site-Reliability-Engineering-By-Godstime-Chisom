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
  <header><div class="brand">Shop<span>Sneakers</span></div>${headerRight}</header>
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

module.exports = { loginPage, accountPage };

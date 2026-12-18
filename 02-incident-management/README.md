# 02 - Incident Management Lab: ShopSneakers Login

A hands-on lab for practising incident management. You deploy a small e-commerce login app, **ShopSneakers**, then a "release" goes out and something breaks. Your job is to detect it, triage it, mitigate it, find the root cause in the logs and write a postmortem.

> Read the concept note first: [01 -Concept/02 - Incident-Mgt.md](../01%20-Concept/02%20-%20Incident-Mgt.md)

**Level:** Beginner
**Time:** 60 to 90 minutes
**You need:** Node.js 22 (22.13 or newer), a terminal, and a free [Vercel](https://vercel.com) account if you want to deploy online

---

## What Is in This Folder

```
02-incident-management/
├── README.md            <- you are here
└── app/
    ├── server.js        <- local entry point (npm start)
    ├── .env.example     <- settings you can change
    ├── src/
    │   ├── app.js       <- routes: login page, /api/login, /health, /metrics, /logs
    │   ├── db.js        <- local SQLite database and connection pool
    │   ├── auth.js      <- password hashing and login cookies
    │   ├── logger.js    <- writes JSON logs to a file
    │   ├── metrics.js   <- login SLIs (availability and latency)
    │   ├── config.js    <- settings and releases
    │   └── views.js     <- HTML pages
    └── scripts/
        ├── traffic.js   <- sends fake logins (good and bad passwords)
        └── reset.js     <- wipes the local database and logs
```

### How the app works

```
Browser ──> /api/login ──> connection pool (5 connections) ──> SQLite database (users table)
                 │
                 └──> logs/app.log  (one JSON line per event)
```

- **Database:** SQLite, built into Node 22, stored in a local file. It creates and seeds itself on first start, so there is nothing to install.
- **Logs:** every request and every important event is written as a JSON line to `logs/app.log` and printed to the console.
- **Releases:** the `APP_VERSION` setting decides which release is running. Some releases contain bugs. That is the incident.

### Test accounts

| Email | Password |
|---|---|
| ada@shopsneakers.com | Sneakers123! |
| tunde@shopsneakers.com | AirMax2026! |
| zainab@shopsneakers.com | RunFast99! |

### Endpoints

| URL | What it shows |
|---|---|
| `/` | Login page |
| `/training` | In-app incident cases, investigation steps, and fixes |
| `/account` | Page you land on after a successful login |
| `/health` | Health check: can the app get a database connection? |
| `/metrics` | Login SLIs: availability, latency percentiles, SLO met or not |
| `/logs?lines=100` | Last lines of the log file. Filter with `&level=error` or `&event=login`. Needs `&token=` when deployed. |

---

## Part 1: Run It Locally

```bash
cd "02-incident-management/app"
npm install
npm start
```

Open http://localhost:3000 and sign in with one of the test accounts.

In a second terminal, watch the logs live:

```bash
cd "02-incident-management/app"
tail -f logs/app.log
```

Send some traffic (a mix of correct and wrong passwords):

```bash
npm run traffic -- --requests 30 --fail-rate 0.3
```

Check the SLIs:

```bash
curl -s http://localhost:3000/metrics
curl -s http://localhost:3000/health
```

This is the **healthy baseline** (release 1.0.0). Note what normal looks like: status codes, latency and the log events. You will compare against it later.

---

## Part 2: Deploy to Vercel

### Option A: Vercel dashboard

1. Push this repo to your GitHub account (or fork it).
2. In Vercel, click **Add New > Project** and import the repo.
3. Set **Root Directory** to `02-incident-management/app`.
4. Framework preset: **Express**. Leave the build settings empty. Vercel detects `src/app.js` as the Express app entry point.
5. Under **Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `APP_VERSION` | `1.0.0` |
   | `SESSION_SECRET` | any long random string |
   | `LOG_VIEW_TOKEN` | a password you choose for the `/logs` page |

6. Click **Deploy**.

### Option B: Vercel CLI

```bash
cd "02-incident-management/app"
npx vercel login
npx vercel                      # first deploy, answer the setup questions
npx vercel env add APP_VERSION production       # enter 1.0.0
npx vercel env add SESSION_SECRET production
npx vercel env add LOG_VIEW_TOKEN production
npx vercel --prod
```

### Check it works

```bash
curl -s https://YOUR-APP.vercel.app/health
npm run traffic -- --url https://YOUR-APP.vercel.app --requests 30
```

### Things to know about logs on Vercel

Vercel runs the app as **serverless functions**. That changes where logs live:

- The log file is written to `/tmp/logs/app.log` inside each running instance. Read it at `https://YOUR-APP.vercel.app/logs?token=YOUR_LOG_VIEW_TOKEN&lines=200`.
- The same lines are also printed to the console, so they appear in **Vercel > your project > Logs**, or with `npx vercel logs https://YOUR-APP.vercel.app`.
- Vercel may run several instances at once, and each has its own `/tmp`. If the `/logs` page looks incomplete, check the Vercel Logs tab too.
- `/tmp` is wiped when an instance shuts down, so the database and log file start fresh after a period of no traffic. That is fine for a lab. In a real system, logs go to a central place (Datadog, Elasticsearch, CloudWatch, Grafana Loki).

---

## Part 3: Run an Incident Drill

Work in pairs or small groups. One person is the **instructor** (or "chaos engineer"). Everyone else is on call.

### Instructor: trigger the incident

Pick a release and deploy it **without telling the team which one**.

| Release | What changed (what the release notes say) |
|---|---|
| `1.0.0` | Baseline login (healthy) |
| `1.1.0` | Tracks failed login attempts for upcoming account lockout |
| `1.2.0` | Case-insensitive email login |
| `1.3.0` | Reads accounts from the new customers table |

**Locally:**

```bash
# stop the app (Ctrl+C), then:
npm run reset
APP_VERSION=1.1.0 npm start
```

On Windows PowerShell use `$env:APP_VERSION="1.1.0"; npm start`.

**On Vercel:** change `APP_VERSION` in **Settings > Environment Variables**, then redeploy (**Deployments > ... > Redeploy**, or `npx vercel --prod`).

Then generate traffic so the problem shows up:

```bash
npm run traffic -- --url http://localhost:3000 --requests 40 --fail-rate 0.3 --concurrency 3
```

### On-call team: respond

Follow the incident lifecycle from the concept note. Keep a timeline as you go.

**1. Detect.** Something is wrong. How do you know? Check `/metrics` and `/health`, and try to log in yourself.

**2. Triage.** Answer these questions, then assign a severity (SEV1 to SEV4):
- Who is affected? All users or some?
- Is it errors, slowness or both?
- Which SLO is being broken: availability or latency?

**3. Communicate.** Post a status update using this template:

```
Status: Investigating
Impact:
Current action:
Next update:
```

**4. Mitigate.** Stop the user impact first. Ask: *did anything change recently?* (Hint: every log line has a `version` field, and the app logs `app.start` when a new release starts.)

**5. Investigate.** Use the logs to find the root cause. Useful commands:

```bash
# Only errors and warnings
grep -E '"level":"(error|warn)"' logs/app.log | tail -20

# Count events by type
jq -r '.event' logs/app.log | sort | uniq -c | sort -rn

# Count failures by HTTP status
jq -r 'select(.event=="http.request") | .status' logs/app.log | sort | uniq -c

# Slowest requests
jq -c 'select(.event=="http.request") | {duration_ms, status, path}' logs/app.log | sort -t: -k2 -n | tail -5

# Follow one request end to end by its request ID (shown on the login page under the button)
grep 'abc12345' logs/app.log

# When did the release start?
grep '"event":"app.start"' logs/app.log
```

No `jq`? Use the browser: `/logs?level=error&lines=50`, or `/logs?event=db&lines=50`.

**6. Resolve and verify.** After your fix, send traffic again and confirm `/metrics` shows the SLIs back within target.

**7. Postmortem.** Write a blameless postmortem using the template in the concept note.

### Worksheet

Answer these for each drill:

1. What time did the impact start, and what changed just before it?
2. Which SLI showed the problem first? What was its value?
3. Which log `event` gave you the strongest clue? Paste one example line.
4. What was your mitigation, and how long did it take to restore service?
5. What is the root cause, in one sentence?
6. What would have detected this before customers did?
7. List two action items, each with an owner and a due date.

---

## Part 4: Clean Up

```bash
npm run reset        # deletes local database and logs
```

Set `APP_VERSION` back to `1.0.0` on Vercel and redeploy when you are done.

---

## Instructor Answer Key

Don't open these until the team has finished the drill.

<details>
<summary><strong>Release 1.1.0: Connection pool leak (login outage that builds up over time)</strong></summary>

**What users see:** logins work at first. After a handful of wrong-password attempts, **every** login (even correct passwords) hangs for about 3 seconds and fails with "Sign in is temporarily unavailable". `/health` also goes red.

**Signals:**
- `/metrics`: 503 errors climb, availability SLI drops far below 99.5%, p95 latency about 3000ms.
- `/health`: `"status":"unhealthy"` with `"in_use":5, "idle":0`.

**Key log lines:**
```json
{"level":"error","event":"db.pool.acquire_timeout","version":"1.1.0","error":{"code":"POOL_ACQUIRE_TIMEOUT","message":"Timed out after 3000ms waiting for a database connection"},"pool":{"size":5,"open":5,"in_use":5,"idle":0,"waiting":0}}
```
The clue: all 5 connections are "in use", but nothing is actually running. Connections are being taken and never given back.

**Mitigation:** roll back to `1.0.0`. Restarting the app also clears it, but only for a while. It comes back after 5 more failed logins. On Vercel it may seem to "fix itself" when a new instance starts, which is a good discussion point: restarts hide leaks, they don't fix them.

**Root cause:** in `src/app.js`, the new failed-attempt tracking branch in `/api/login` returns a 401 **without** calling `db.pool.release(conn)`. Each wrong password leaks one connection. After 5 leaks the pool is empty.

**Permanent fix:** release the connection in that branch, or better, use `try { ... } finally { db.pool.release(conn) }` so every code path gives the connection back.

**Action item ideas:** add a pool-saturation alert (in_use / size above 80%); add a test that runs repeated failed logins; add a code review checklist item for resource cleanup.

</details>

<details>
<summary><strong>Release 1.2.0: Slow logins from a full table scan (latency incident)</strong></summary>

**What users see:** login still works, but takes 3 to 5 seconds. No errors. Under heavier traffic, slow queries hold connections long enough that some requests may start timing out too.

**Signals:**
- `/metrics`: availability is fine (100%), but `fast_logins_percent` drops to near 0 and `latency_met` is `false`. p95 is around 4000ms or more.
- `/health`: green. Health only runs `SELECT 1`, so it can't see this.

**Key log lines:**
```json
{"level":"warn","event":"db.query.slow","version":"1.2.0","duration_ms":3187,"sql":"SELECT id, email, name, password_hash FROM users WHERE lower(email) = lower(?)","query_plan":"SCAN users","table_rows_estimate":2000000}
```
The clue: `query_plan` says `SCAN users`. That means the database reads every row. In 1.0.0, the plan is `SEARCH users USING INDEX idx_users_email`.

**Mitigation:** roll back to `1.0.0`.

**Root cause:** wrapping the column in a function (`lower(email)`) stops the database from using the index on `email`. On a production-sized table (the app simulates about 2 million rows), every login becomes a full table scan.

**Permanent fix:** store emails in lowercase when users sign up and lowercase the input in code (`WHERE email = ?` with `email.toLowerCase()`), or add an expression index: `CREATE INDEX idx_users_email_lower ON users(lower(email));`.

**Teaching points:** an availability SLO alone would have missed this. You need a latency SLI too. Also, "health is green" does not mean users are happy.

**Note for instructors:** the local database only has 3 users, so the app adds delay whenever a query plan shows a full scan on `users` or `customers`, to behave like a large production table. The query plan in the log is real.

</details>

<details>
<summary><strong>Release 1.3.0: Code deployed before the database migration (full login outage)</strong></summary>

**What users see:** every login fails instantly with "Something went wrong on our side".

**Signals:**
- `/metrics`: 100% of login requests return 500. Availability SLI is 0%. Latency looks great, because failures are fast.
- `/health`: **green**. The database is reachable, so the health check passes.

**Key log lines:**
```json
{"level":"error","event":"login.error","version":"1.3.0","error":{"name":"Error","code":"ERR_SQLITE_ERROR","message":"no such table: customers"}}
```

**Mitigation:** two options.
1. Roll back to `1.0.0`.
2. Roll forward: apply the missing migration by setting `RUN_MIGRATIONS=true` and restarting or redeploying. The log shows `db.migration.applied`.

**Root cause:** the release reads from a new `customers` table, but the migration that creates it was never run. The code and the database schema were out of step.

**Permanent fix:** run migrations as an automatic step in the deploy pipeline, before new code receives traffic. Write migrations so they are backward compatible (add the new table first, switch the code later).

**Teaching points:** a shallow health check gave false confidence. Better health checks (or synthetic login tests) exercise the real user journey. Also note that fast failures make latency look good, which is why you never judge health by one SLI alone.

</details>

---

## Ideas to Extend the Lab

- Add an alert: a small script that polls `/metrics` every 30 seconds and prints "PAGE!" when an SLO is broken.
- Make `/health` smarter so it would catch release 1.3.0.
- Fix the bugs in code, deploy them as release `1.4.0`, and prove with traffic that the SLIs recover.
- Ship the logs to a real tool such as Grafana Loki or Datadog and build a dashboard.

---

Part of [Site Reliability Engineering: A Beginner's Guide](../README.MD) by Godstime Chisom.

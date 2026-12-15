# Lecture Note: Incident Management for Site Reliability Engineers

**Level:** Beginner
**Duration:** About 90 minutes (60 minutes teaching, 30 minutes discussion and quiz)
**Prerequisites:** [01 - SLO-SLI.md](01%20-%20SLO-SLI.md) (SLIs, SLOs and error budgets)
**Hands-on lab:** [02 - Incident management](../02%20-%20Incident%20management/README.md)

---

## Learning Objectives

By the end of this session, learners should be able to:

1. Explain what an incident is and how SREs decide something is one
2. Connect incidents to SLOs and error budgets
3. Describe how SREs detect incidents through monitoring, alerting and on-call
4. Walk through the incident lifecycle and explain why mitigation comes before root cause
5. Name the incident roles and what each one does
6. Write clear incident updates and a blameless postmortem
7. Use incident metrics (MTTD, MTTA, MTTR) to improve a system over time

---

## Part 1: What Is an Incident?

An **incident** is an unplanned event that hurts, or is about to hurt, the experience of the people using your service.

The important words are **users** and **experience**. A server with 95% CPU is not an incident if users don't notice. A checkout page that fails for 1 in 10 customers is an incident, even when every server looks "green".

### Incidents vs alerts vs problems

| Term | What it means | Example |
|---|---|---|
| **Alert** | An automated signal that something may be wrong | "Login error rate above 2% for 5 minutes" |
| **Incident** | Confirmed user impact (or real risk of it) that needs a coordinated response | Customers can't sign in |
| **Problem** | The underlying cause, which may trigger many incidents | A database connection leak in the login code |

One alert does not always mean an incident. One problem can cause many incidents until it is fixed. SREs handle the incident now and fix the problem after.

### How SREs decide: use the SLO

SLOs give you an objective answer to "is this an incident?"

- If the issue is **burning error budget fast**, it is an incident.
- If the issue is **within budget and not getting worse**, it can be a ticket for working hours.

> Example: your login availability SLO is 99.5% over 30 days. That is about 3.6 hours of failure allowed per month. A bug that fails 50% of logins would use up the whole month's budget in about 7 hours. That needs a response **now**.

This is why SREs set SLOs first. Without them, every alert feels urgent, and people burn out.

---

## Part 2: Detection, Alerting and On-Call

You can't respond to something you don't know about. The goal is for **monitoring to tell you before customers do**.

### What good alerting looks like

| Good alert | Bad alert |
|---|---|
| Based on **symptoms** users feel (errors, latency) | Based on **causes** that may not matter (CPU, memory) |
| Fires when the **error budget burns fast** | Fires on every single error |
| **Actionable**: someone must do something | Informational: "just so you know" |
| Links to a **runbook** | Leaves the on-call engineer guessing |

### Burn rate alerts

**Burn rate** measures how fast you are using up your error budget.

- Burn rate **1**: you will use exactly 100% of the budget by the end of the SLO window. Fine.
- Burn rate **14.4**: you will use 2% of a 30-day budget in 1 hour. Page someone.
- Burn rate **6**: you will use 5% of the budget in 6 hours. Page someone, or open an urgent ticket.

Many SRE teams use two alerts: a **fast-burn** alert (page now) and a **slow-burn** alert (ticket for working hours). This catches both big outages and slow leaks without paging people for tiny blips.

### Health checks are not enough

A health check that only asks "can I reach the database?" can be green while every login fails. Good teams add **synthetic checks** that act like a real user: open the page, sign in, load the account page. You will see this for yourself in the lab.

### On-call

**On-call** means one engineer (plus a backup) is responsible for responding to alerts during a set period, usually one week.

Healthy on-call practices:

- A clear **rotation** and handover at the start and end of each shift
- **Escalation paths**: who to call when you need help
- **Runbooks** for known issues
- A limit on pages per shift. Too many pages means the alerts or the system need fixing.
- Compensation or time off after a rough shift

---

## Part 3: Severity Levels

Severity tells everyone how urgent the incident is and how big the response should be. Decide severity by **user impact**, not by how scary the technical problem looks.

| Severity | User impact | Example | Response |
|---|---|---|---|
| **SEV1** | Critical. Core journey down for most users, data loss, or security breach | No one can log in or pay | Page immediately, all hands, updates every 15 to 30 minutes |
| **SEV2** | Major. Core feature broken for many users, or seriously slow | Logins take 5 seconds, 20% of payments fail | Page on-call, updates every 30 to 60 minutes |
| **SEV3** | Minor. Partial impact, workaround exists | Order history page is slow | Fix in working hours |
| **SEV4** | Very low. Cosmetic or no real impact | Wrong icon on the settings page | Backlog |

**Rule of thumb:** if you are unsure, pick the **higher** severity. It is easy to downgrade later, and hard to explain why you under-reacted.

---

## Part 4: The Incident Lifecycle

```
Detect -> Triage -> Mitigate -> Resolve -> Learn
             │
             └── Communicate throughout
```

### 1. Detect
An alert fires, a synthetic check fails, or a customer reports a problem. Record **when** it was detected. That time matters for your metrics later.

### 2. Triage
Answer three questions quickly:
- **What is the impact?** Who is affected, how many, which feature?
- **How bad is it?** Assign a severity.
- **Is it getting worse?** Check the trend on your dashboards.

Then **declare the incident**. Open an incident channel (for example `#inc-2026-12-15-login`) and name an Incident Commander.

### 3. Mitigate (stop the bleeding)
Restore service as fast as possible, **even before you understand the root cause**.

The first question in almost every incident is: **"What changed?"** Most incidents follow a change: a deployment, a config update, a database migration, a feature flag, a certificate expiring, or a traffic spike.

Common mitigations:

| Mitigation | When to use it |
|---|---|
| **Roll back** the last deployment | The incident started after a release |
| **Turn off a feature flag** | A new feature is causing the problem |
| **Fail over** to another region or replica | One zone, server or database is unhealthy |
| **Scale up** | The system is overloaded |
| **Restart** a service | A process is stuck (but restarts often hide the real problem) |
| **Roll forward** with a small fix | Rollback is impossible or riskier than the fix |

> Think of a burst pipe. You turn off the water first, then work out why the pipe burst. Users care that the service is back, not why it broke.

### 4. Resolve
Confirm that user impact has ended. **Check the SLIs, not just the servers.** Watch for a while to make sure it stays stable, then close the incident.

### 5. Learn
Hold a blameless postmortem. Find what allowed the incident to happen and fix it so it can't happen again the same way.

### Communicate throughout
Silence during an incident causes panic. Stakeholders will fill the gap with guesses. Post regular updates even when there is nothing new: *"Still investigating. Next update in 30 minutes."*

---

## Part 5: Incident Roles

Most SRE teams borrow from the **Incident Command System**, which emergency services use. The key idea: **one person coordinates, others do the hands-on work.**

| Role | Responsibility |
|---|---|
| **Incident Commander (IC)** | Runs the incident. Sets priorities, assigns tasks, makes decisions, decides when it is over. Does **not** debug. |
| **Operations Lead** | Investigates and applies fixes. May lead several engineers. |
| **Communications Lead** | Writes updates for stakeholders, customer support and the status page. |
| **Scribe** | Keeps the timeline: what happened, when, and who decided what. |
| **Subject Matter Experts** | Engineers pulled in for specific knowledge (database, network, payments). |

On a small team, one person may hold two roles. In a SEV1, avoid having the IC also debug. When the leader is buried in logs, no one is steering.

### Handing over
Long incidents need fresh people. A handover should state: current status, what has been tried, what is in progress, and who now holds each role. Announce it in the incident channel.

---

## Part 6: Communicating During an Incident

Good updates are **short, regular, and written for the reader**. Executives want impact and ETA. Engineers want technical detail. Customers want to know whether they should wait or try something else.

### Internal update template

```
Status: Investigating | Identified | Mitigated | Resolved
Severity: SEV2
Impact: About 30% of login attempts are failing with an error.
What we know: Started at 14:05, shortly after release 1.1.0.
Current action: Rolling back to 1.0.0.
Next update: 14:45
Incident Commander: Ada
```

### Customer-facing status page example

```
Investigating: Some customers are unable to sign in.
We are aware of the issue and are working on a fix.
Your orders and payment details are safe. Next update in 30 minutes.
```

Avoid blame, internal jargon and guesses about root cause in customer updates.

---

## Part 7: Blameless Postmortems

A **postmortem** is a written review after an incident. It is the most valuable part of incident management, because it turns a bad day into a lasting improvement.

### Why blameless?

People don't come to work to break things. When something goes wrong, the useful question is **"What made this mistake possible and easy to make?"**, not **"Who did this?"**

If engineers fear blame, they hide mistakes, delay reporting incidents and avoid risky but necessary work. Then the same incidents keep happening.

| Blameful | Blameless |
|---|---|
| "Tunde forgot to run the migration." | "The deploy process allowed new code to go live before its database migration ran." |
| "The developer wrote buggy code." | "The connection leak was not caught because there were no tests for repeated failed logins." |

### When to write one

Common triggers:
- Any SEV1 or SEV2
- Any incident that used a large share of the error budget
- Data loss, or a security incident
- Any time someone on the team asks for one. Near misses are cheap lessons.

### Postmortem template

```
Title: Login outage after release 1.1.0
Date: 2026-12-15
Severity: SEV2
Duration: 14:05 to 14:52 (47 minutes)
Authors: (names)

Impact
  Who was affected and how. Include numbers (failed logins, users, revenue if known).
  Error budget used: for example, 22% of the monthly login availability budget.

Summary
  Three or four sentences in plain language.

Timeline (all times WAT)
  14:05  Release 1.1.0 deployed
  14:11  Availability alert fired (fast burn)
  14:13  On-call acknowledged
  14:18  SEV2 declared, IC assigned
  14:30  Logs show db.pool.acquire_timeout, all connections in use
  14:35  Rollback to 1.0.0 started
  14:40  Error rate back to normal
  14:52  Incident resolved after monitoring

Root cause
  What actually caused it, and why the system allowed it.

What went well
  -

What went wrong
  -

Where we got lucky
  -

Action items
  | Action | Type | Owner | Due |
  | Release DB connections in a finally block | Fix | (name) | (date) |
  | Alert when pool usage is above 80% | Detect | (name) | (date) |
  | Add test for repeated failed logins | Prevent | (name) | (date) |
```

Every action item needs an **owner** and a **due date**. Without them, postmortems become documents nobody reads and the incident happens again.

---

## Part 8: Measuring Incident Response

These metrics show whether your incident process is improving over time.

| Metric | Measures | How to improve it |
|---|---|---|
| **MTTD** (Mean Time To Detect) | Start of impact to detection | Better SLIs, burn rate alerts, synthetic checks |
| **MTTA** (Mean Time To Acknowledge) | Alert to a human responding | Clear on-call rotation, reliable paging, fewer noisy alerts |
| **MTTM** (Mean Time To Mitigate) | Detection to user impact stopping | Easy rollbacks, feature flags, runbooks, practice |
| **MTTR** (Mean Time To Resolve) | Detection to full resolution | Good logs and tracing, documented systems |
| **Incident count by cause** | Which kinds of change cause incidents | Fix the biggest category first |

**Tip:** for users, the most important number is usually **time to mitigate**. Fast rollbacks beat heroic debugging.

---

## Part 9: Common Mistakes

| Mistake | Better approach |
|---|---|
| Debugging for an hour before trying a rollback | Ask "what changed?" and roll back early |
| No one in charge, everyone talking at once | Name an Incident Commander in the first few minutes |
| Trusting a green health check | Check SLIs and the real user journey |
| Restarting the service and moving on | Restarts hide leaks. Find the root cause. |
| No updates because "nothing has changed" | Update on schedule anyway |
| Postmortem with no owners or dates | Every action item gets an owner and a due date |
| Alerts on everything | Alert on SLO burn rate. Send everything else to dashboards or tickets. |

---

## Part 10: Practise Before It Is Real

Incidents are stressful. Practice makes the response calm and automatic.

- **Game days:** break something on purpose in a safe environment and respond as a team.
- **Tabletop exercises:** talk through a scenario ("the database is down, what do we do?") without touching systems.
- **Runbook reviews:** walk through runbooks regularly and fix anything that is out of date.

The [Incident Management Lab](../02%20-%20Incident%20management/README.md) in this repo is a game day you can run today. A release breaks the ShopSneakers login, and you detect, mitigate and investigate it using real logs.

---

## Quick Quiz

1. What is the difference between an alert, an incident and a problem?
2. How do SLOs help you decide whether something is an incident?
3. Why is "page when CPU is above 90%" usually a bad alert?
4. Login errors start 5 minutes after a deployment. What is your first mitigation?
5. Why shouldn't the Incident Commander also be the one debugging?
6. The health check is green, but users can't log in. Give one possible reason.
7. Rewrite this as a blameless statement: *"Zainab pushed the wrong config."*
8. What two things must every postmortem action item have?

### Answers

1. An alert is an automated signal. An incident is confirmed user impact that needs a coordinated response. A problem is the underlying cause, which can trigger many incidents.
2. If the issue is burning error budget fast, it needs an immediate response. If it is within budget and stable, it can wait for working hours.
3. CPU is a cause, not a symptom. Users may feel nothing, so it pages people without user impact. Alert on errors and latency instead.
4. Roll back the deployment, then investigate.
5. The IC must see the whole picture, coordinate people and make decisions. Debugging pulls all their attention into one detail.
6. The health check only tests whether the database is reachable, not the real login query. For example, the code reads a table that doesn't exist yet.
7. "A configuration change with an incorrect value reached production because the pipeline has no config validation step."
8. An owner and a due date.

---

## Glossary

| Term | Meaning |
|---|---|
| **Incident** | Unplanned event that harms, or threatens, the user experience |
| **Alert** | Automated signal that something may be wrong |
| **Burn rate** | How fast the error budget is being used |
| **On-call** | The engineer responsible for responding to alerts during a set period |
| **Runbook** | Step-by-step guide for handling a known issue |
| **Severity (SEV)** | Level of user impact and urgency |
| **Incident Commander** | Person who leads and coordinates the response |
| **Mitigation** | Action that stops or reduces user impact quickly |
| **Rollback** | Returning to the last known good version |
| **Roll forward** | Fixing by deploying a new change instead of rolling back |
| **Synthetic check** | Automated test that acts like a real user |
| **Postmortem** | Blameless written review after an incident |
| **Game day** | Planned exercise where a failure is caused on purpose for practice |

---

## Further Reading

- *Site Reliability Engineering* (Google), free at sre.google/books: chapters on Being On-Call, Managing Incidents and Postmortem Culture
- *The Site Reliability Workbook* (Google), free at sre.google/books: chapters on Alerting on SLOs and Incident Response
- PagerDuty Incident Response documentation (response.pagerduty.com)

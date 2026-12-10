# Lecture Note: SLIs, SLOs and Incident Management

**Level:** Beginner (no prior SRE experience needed)
**Duration:** About 2 hours (90 minutes teaching, 30 minutes exercise and quiz)
**Prerequisites:** Basic idea of what a website, an API and a server are

---

## Learning Objectives

By the end of this session, learners should be able to:

1. Explain what reliability means and why 100% is the wrong target
2. Define an SLI and pick good SLIs for a service
3. Define an SLO and calculate an error budget
4. Tell the difference between SLI, SLO and SLA
5. Describe what an incident is and walk through the incident lifecycle
6. Name the key roles in an incident and explain a blameless postmortem

---

## Part 1: Why Reliability Matters

### A simple story

Imagine you open a food delivery app to order lunch. You tap "Pay" and the app spins for 20 seconds, then shows an error. You try again. Same thing. You close the app and order from a competitor.

The app was not "down". The servers were running. But **from your point of view as a user, it was broken.**

That is the core idea of this lesson:

> Reliability is measured from the user's point of view, not the server's.

### Key question for the class

*"Should our app be available 100% of the time?"*

Let learners answer, then explain why the answer is **no**:

- 100% is impossible. Networks fail, cloud providers have outages, phones lose signal.
- Chasing 100% is extremely expensive and slows down new features.
- Users cannot tell the difference between 99.99% and 100%, because their own Wi-Fi or mobile data fails more often than that.

So instead of chasing perfection, we decide **how reliable is reliable enough**. That is what SLIs and SLOs help us do.

---

## Part 2: SLI (Service Level Indicator)

### Definition

An **SLI** is a number that measures how well your service is doing, from the user's point of view.

Think of it as a **thermometer** for your service. It tells you the current "temperature" of user experience.

### The standard formula

Most SLIs are written as a ratio:

```
SLI = (good events / total valid events) x 100%
```

### Example

In one day, your API received **1,000,000 requests**. Out of those, **998,700** returned a successful response.

```
SLI = 998,700 / 1,000,000 x 100% = 99.87%
```

So your **availability SLI** for that day is **99.87%**.

### Common types of SLIs

| SLI Type | What it measures | Example |
|---|---|---|
| **Availability** | Did the request succeed? | % of requests that did not return a 5xx error |
| **Latency** | Was it fast enough? | % of requests completed in under 300ms |
| **Error rate** | How many failed? | % of requests that returned errors |
| **Throughput** | How much work was done? | Requests processed per second |
| **Correctness** | Was the answer right? | % of payments recorded with the correct amount |
| **Freshness** | Is the data up to date? | % of dashboard data updated within 5 minutes |

### What makes a good SLI

A good SLI:

- **Reflects real user pain.** If the SLI looks bad, users are actually unhappy.
- **Is measurable.** You can collect it from logs, metrics or traces.
- **Is simple.** A new engineer can understand it in one sentence.

### Good vs bad SLI examples

| Bad SLI | Why it is bad | Better SLI |
|---|---|---|
| CPU usage is below 80% | Users do not care about CPU | % of checkout requests that succeed |
| Server is "up" | Server can be up but returning errors | % of HTTP requests returning 2xx or 3xx |
| Average latency | Averages hide slow requests | % of requests served under 300ms (or p95/p99 latency) |

### Teaching tip: Why not averages?

If 99 requests take 100ms and 1 request takes 10 seconds, the average is about 200ms. That looks fine. But one user waited 10 seconds. Percentiles (p95, p99) or "% under threshold" catch this.

---

## Part 3: SLO (Service Level Objective)

### Definition

An **SLO** is a **target** for your SLI over a period of time.

If the SLI is the thermometer, the SLO is the **acceptable temperature range**.

### Format

```
[SLI] should be [target] over [time window]
```

### Examples

- 99.9% of checkout requests should succeed over a rolling 30 days.
- 95% of search requests should complete in under 300ms over a rolling 30 days.
- 99% of account statements should be generated within 10 minutes over 7 days.

### How to choose an SLO target

1. **Start with what users need.** Would users notice or complain at this level?
2. **Look at current performance.** If you are at 99.5% today, setting 99.99% tomorrow is unrealistic.
3. **Consider cost.** Each extra "9" costs much more effort and money.
4. **Start a bit loose, then tighten.** It is easier to raise a target than to explain constant failures.

### The "nines" table

This table shows how much downtime each target allows. Learners should get comfortable reading it.

| SLO Target | Allowed downtime per 30 days | Per year (approx.) |
|---|---|---|
| 99% | 7 hours 12 minutes | 3.65 days |
| 99.5% | 3 hours 36 minutes | 1.83 days |
| 99.9% | 43.2 minutes | 8.76 hours |
| 99.95% | 21.6 minutes | 4.38 hours |
| 99.99% | 4.32 minutes | 52.6 minutes |

Point to make: going from 99.9% to 99.99% means going from 43 minutes to just over 4 minutes of allowed failure per month. That is a huge engineering jump.

### How the allowed downtime is calculated

Every row in the table uses the same formula:

```
Allowed downtime = Total minutes in period x (1 - SLO)
```

**Worked example: 99.99% (four nines)**

**Step 1: Find the error budget**
100% - 99.99% = **0.01%**, which is **0.0001** as a decimal.

**Step 2: Count the minutes in 30 days**
30 days x 24 hours x 60 minutes = **43,200 minutes**

**Step 3: Multiply**
43,200 x 0.0001 = **4.32 minutes**

**For a full year**
365 x 24 x 60 = 525,600 minutes
525,600 x 0.0001 = **52.56 minutes** (about 52.6)

**Check another row:** 99.9% over 30 days = 43,200 x 0.001 = 43.2 minutes.

Teaching tip: each extra nine divides the allowed downtime by 10. 43.2 minutes at 99.9% becomes 4.32 minutes at 99.99%.

---

## Part 4: Error Budgets

### Definition

The **error budget** is the amount of failure you are allowed before you break your SLO.

```
Error budget = 100% - SLO
```

If your SLO is 99.9%, your error budget is **0.1%**.

### Worked example

- SLO: 99.9% of requests succeed over 30 days
- Total requests in 30 days: 1,000,000
- Error budget: 0.1% of 1,000,000 = **1,000 failed requests allowed**

If you have had **1,300 failed requests**, you have used **130% of your budget**. The SLO is broken.

If you have had **400 failed requests**, you have used **40%** and still have **60% left**.

### Why error budgets are powerful

Error budgets turn reliability into a shared decision between engineering and product teams:

| Budget status | What the team does |
|---|---|
| Plenty of budget left | Ship features, run experiments, take reasonable risks |
| Budget running low | Slow down risky releases, focus on stability work |
| Budget exhausted | Freeze non-critical releases, fix reliability issues first |

This is called an **error budget policy**. It stops endless arguments between "ship faster" and "be more stable", because the data decides.

### Burn rate (light introduction)

**Burn rate** is how fast you are spending your error budget.

- Burn rate of **1** means you will use exactly all of your budget by the end of the window.
- Burn rate of **10** means you will run out 10 times faster (in about 3 days for a 30-day window).

Alerting on a high burn rate is better than alerting on every single error, because it tells you when users are **actually** being hurt at a serious level.

---

## Part 5: SLI vs SLO vs SLA

This is the most common point of confusion for beginners.

| Term | What it is | Who it is for | Example |
|---|---|---|---|
| **SLI** | The measurement | Engineers | 99.87% of requests succeeded this month |
| **SLO** | The internal target | Engineering and product teams | 99.9% of requests should succeed |
| **SLA** | The legal promise with consequences | Customers | If availability drops below 99.5%, the customer gets a 10% refund |

### Memory trick

- **I**ndicator = what **I**s happening
- **O**bjective = what we **O**ught to hit
- **A**greement = what we **A**re legally bound to

### Important rule

Your **SLO should always be stricter than your SLA**. That gives you a safety margin. If your SLA promises 99.5%, aim internally for 99.9%. You find and fix problems before they cost money.

---

## Part 6: Incident Management

### What is an incident?

An **incident** is any unplanned event that disrupts, or could disrupt, the service your users depend on.

Examples:

- Users cannot log in
- Payments are failing
- The website is very slow
- A security breach is detected
- An SLO is burning its error budget very fast

### Severity levels

Not all incidents are equal. Teams use severity levels so everyone knows how urgently to respond.

| Severity | Meaning | Example | Response |
|---|---|---|---|
| **SEV1** | Critical. Major user impact or data/security risk | All payments failing | All hands, immediate response, any hour |
| **SEV2** | High. Significant feature broken for many users | Login failing for 30% of users | Immediate on-call response |
| **SEV3** | Medium. Partial impact, workaround exists | Reports page slow | Fix during working hours |
| **SEV4** | Low. Minor issue, little user impact | Typo on settings page | Add to backlog |

### The Incident Lifecycle

```
Detect -> Triage -> Respond -> Mitigate -> Resolve -> Learn (Postmortem)
```

**1. Detect**
Find out something is wrong. Ideally through **monitoring and alerts**, not through angry customers on social media.

**2. Triage**
Decide how bad it is. Assign a severity. Ask: Who is affected? How many users? Is it getting worse?

**3. Respond**
Open an incident channel (for example, a dedicated Slack channel), bring in the right people and assign roles.

**4. Mitigate**
**Stop the bleeding first.** Restore service as fast as possible, even if you do not yet know the root cause. Common mitigations:
- Roll back the last deployment
- Fail over to a backup region or server
- Restart a stuck service
- Turn off a broken feature with a feature flag
- Scale up resources

**5. Resolve**
Fix the underlying problem properly and confirm the service is healthy again. Monitor for a while to make sure it stays stable.

**6. Learn (Postmortem)**
Write up what happened and how to prevent it from happening again.

### Teaching tip: Mitigate before you investigate

Beginners often want to find the root cause first. Explain with this analogy: if a pipe bursts in your house, you **turn off the water first**, then figure out why the pipe burst. Users care that the service is back, not why it broke.

### Incident Roles

For larger incidents, clear roles prevent chaos.

| Role | Responsibility |
|---|---|
| **Incident Commander (IC)** | Leads the response, makes decisions, keeps everyone focused. Does **not** fix things directly. |
| **Operations / Tech Lead** | Investigates and applies fixes |
| **Communications Lead** | Updates stakeholders, customers and the status page |
| **Scribe** | Records a timeline of everything that happens and every decision made |

On a small team, one person may hold more than one role. The key is that **someone is clearly in charge.**

### Communication during an incident

Good incident updates are short, regular and clear. A simple template:

```
Status: Investigating / Identified / Mitigated / Resolved
Impact: Who is affected and how
Current action: What we are doing right now
Next update: In 30 minutes
```

Example:

```
Status: Identified
Impact: About 20% of users cannot complete checkout.
Current action: Rolling back the 14:05 deployment.
Next update: 14:45
```

### Key incident metrics

| Metric | Meaning |
|---|---|
| **MTTD** (Mean Time To Detect) | How long before we noticed the problem |
| **MTTA** (Mean Time To Acknowledge) | How long before someone started working on it |
| **MTTR** (Mean Time To Recover/Resolve) | How long before service was restored |

Lower is better for all three. Good monitoring lowers MTTD. Clear on-call processes lower MTTA. Runbooks and practice lower MTTR.

---

## Part 7: Blameless Postmortems

### What is a postmortem?

A written document created after an incident that explains:

- What happened
- Why it happened
- How we fixed it
- What we will do to prevent it from happening again

### Why "blameless"?

The goal is to **fix systems, not punish people.**

If engineers fear being blamed, they hide mistakes, and the same problems keep happening. A blameless culture asks *"What allowed this mistake to happen?"* instead of *"Who made this mistake?"*

Example:
- **Blameful:** "John deployed bad code and broke production."
- **Blameless:** "A deployment with a configuration error reached production because our pipeline had no automated config validation step."

### Postmortem template

```
Title: Checkout failures on [date]
Severity: SEV2
Duration: 14:05 to 14:52 (47 minutes)
Impact: About 20% of checkout requests failed. Around 3,400 users affected.

Summary:
A short paragraph describing the incident in plain language.

Timeline:
14:05  New version deployed
14:09  Alert fired: checkout error rate above 5%
14:12  On-call engineer acknowledged
14:20  Incident declared SEV2, IC assigned
14:35  Bad deployment identified, rollback started
14:52  Error rate back to normal, incident mitigated

Root cause:
What actually caused the failure.

What went well:
- Alert fired within 4 minutes
- Rollback worked as expected

What went wrong:
- Took 15 minutes to identify the bad deployment

Action items:
| Action | Owner | Due date |
| Add config validation to CI pipeline | Platform team | Within 2 weeks |
| Add deployment markers to dashboards | SRE team | Within 1 week |
```

Every action item must have an **owner** and a **due date**. Otherwise it never gets done.

---

## Part 8: Putting It All Together

Here is how all the pieces connect, using a fictional online store called **ShopEasy**:

1. **SLI:** ShopEasy measures the % of checkout requests that succeed.
2. **SLO:** The team sets a target of 99.9% success over 30 days.
3. **Error budget:** That allows 0.1% failure, about 43 minutes of full outage per month.
4. **Alerting:** An alert fires when the error budget is burning too fast.
5. **Incident:** A bad deployment causes checkout to fail. The on-call engineer is paged.
6. **Response:** An IC is assigned, the deployment is rolled back, service is restored in 47 minutes.
7. **Error budget impact:** That incident used more than the full month's budget, so the error budget policy kicks in: feature releases pause and the team works on reliability.
8. **Postmortem:** The team finds the pipeline lacked config validation and adds it.
9. **Result:** The system is more reliable next month.

This loop of **measure, target, respond, learn** is the heart of Site Reliability Engineering.

---

## Hands-on Exercise (20 minutes)

Split learners into small groups. Give each group this scenario.

### Scenario

You run **StudyHub**, an online learning platform. Students log in, watch video lessons and submit quizzes.

### Tasks

1. Pick **three SLIs** that reflect what students care about.
2. Write an **SLO** for each SLI using the format: *[SLI] should be [target] over [time window]*.
3. Calculate the **error budget** for one of your SLOs if StudyHub serves 2,000,000 requests per month.
4. Imagine quiz submissions fail for 25 minutes during exam week. Assign a **severity level** and list the **first three actions** you would take.
5. Write **two action items** for the postmortem.

### Sample answers (for the instructor)

1. SLIs: % of logins that succeed, % of video starts under 2 seconds, % of quiz submissions saved successfully.
2. SLO example: 99.9% of quiz submissions should be saved successfully over 30 days.
3. Error budget: 0.1% of 2,000,000 = 2,000 failed requests allowed per month.
4. Severity: SEV1 (exam week, students cannot submit, high impact). First actions: declare the incident and assign an IC, check recent deployments or changes and roll back if needed, post a status update telling students their deadlines will be handled.
5. Action items: add an alert on quiz submission error rate, add a load test before exam periods.

---

## Quick Quiz

1. What does SLI stand for, and what does it measure?
2. Why is 100% reliability a bad target?
3. Your SLO is 99.5% over 30 days. How much downtime does your error budget allow?
4. What is the difference between an SLO and an SLA?
5. In an incident, should you find the root cause first or restore service first?
6. Who leads an incident response?
7. What makes a postmortem "blameless"?

### Answers

1. Service Level Indicator. It measures how well the service is performing from the user's point of view.
2. It is impossible, very expensive, slows down feature work, and users cannot notice the difference past a certain point.
3. 0.5% of 30 days = 3 hours 36 minutes.
4. An SLO is an internal target. An SLA is a promise to customers with consequences (like refunds) if it is broken.
5. Restore service first (mitigate), then find the root cause.
6. The Incident Commander.
7. It focuses on fixing the system and process that allowed the failure, not on blaming individuals.

---

## Glossary

| Term | Meaning |
|---|---|
| **SLI** | Service Level Indicator. A measurement of service performance. |
| **SLO** | Service Level Objective. A target for an SLI over a time window. |
| **SLA** | Service Level Agreement. A contract with customers, with penalties. |
| **Error budget** | The amount of failure allowed before breaking the SLO. |
| **Burn rate** | How fast the error budget is being used up. |
| **Incident** | An unplanned event that disrupts or threatens the service. |
| **Severity (SEV)** | A level that shows how serious an incident is. |
| **Incident Commander** | The person who leads the incident response. |
| **Mitigation** | Actions that reduce or stop user impact quickly. |
| **Postmortem** | A written review after an incident, focused on learning. |
| **MTTD / MTTR** | Mean Time To Detect / Mean Time To Recover. |
| **p95 / p99 latency** | The response time that 95% / 99% of requests are faster than. |
| **Runbook** | Step-by-step guide for handling a known problem. |
| **On-call** | The engineer responsible for responding to alerts at a given time. |

---

## Further Reading

- *Site Reliability Engineering* (Google), free online at sre.google/books. Chapters on Service Level Objectives, Managing Incidents and Postmortem Culture.
- *The Site Reliability Workbook* (Google), free online at sre.google/books. Chapter on Implementing SLOs.
- *Implementing Service Level Objectives* by Alex Hidalgo (O'Reilly).

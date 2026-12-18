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

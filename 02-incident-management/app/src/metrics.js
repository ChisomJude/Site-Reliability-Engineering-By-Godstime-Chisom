const config = require('./config');

// In-memory login metrics since this server instance started.
const state = {
  startedAt: new Date().toISOString(),
  total: 0,
  byStatus: {},
  durations: [],
};

function record(status, durationMs) {
  state.total += 1;
  state.byStatus[status] = (state.byStatus[status] || 0) + 1;
  state.durations.push({ status, durationMs });
  if (state.durations.length > 1000) state.durations.shift();
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

function snapshot() {
  const total = state.total;
  const serverErrors = Object.entries(state.byStatus)
    .filter(([status]) => Number(status) >= 500)
    .reduce((sum, [, n]) => sum + n, 0);
  const durations = state.durations.map((d) => d.durationMs);
  const fast = durations.filter((d) => d < config.slo.latencyThresholdMs).length;

  const availability = total ? ((total - serverErrors) / total) * 100 : 100;
  const latencyGood = durations.length ? (fast / durations.length) * 100 : 100;

  return {
    since: state.startedAt,
    version: config.version,
    login_requests: total,
    by_status: state.byStatus,
    latency_ms: {
      p50: percentile(durations, 50),
      p95: percentile(durations, 95),
      p99: percentile(durations, 99),
    },
    sli: {
      availability_percent: Number(availability.toFixed(2)),
      fast_logins_percent: Number(latencyGood.toFixed(2)),
    },
    slo: {
      availability_target_percent: config.slo.availabilityTarget,
      fast_login_target_percent: config.slo.latencyTarget,
      fast_login_threshold_ms: config.slo.latencyThresholdMs,
      availability_met: availability >= config.slo.availabilityTarget,
      latency_met: latencyGood >= config.slo.latencyTarget,
    },
  };
}

module.exports = { record, snapshot };

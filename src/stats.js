// Aggregation + "what needs attention" rules. Pure functions, so they are easy to test.

const sum = (rows, k) => rows.reduce((a, r) => a + (r[k] ?? 0), 0);
const errRate = (rows) => {
  // Only count days where both numbers are known, so a null never skews the rate.
  const ok = rows.filter((r) => r.errors != null && r.requests);
  const req = sum(ok, 'requests');
  return req ? sum(ok, 'errors') / req : null;
};
// Request-weighted mean of daily p95. An approximation (true p95 needs raw latencies); noted in the README.
const p95 = (rows) => {
  const ok = rows.filter((r) => r.p95_ms != null && r.requests);
  const req = sum(ok, 'requests');
  return req ? ok.reduce((a, r) => a + r.p95_ms * r.requests, 0) / req : null;
};
const cost = (rows) => sum(rows, 'cost_usd');
const costPer1k = (rows) => {
  const ok = rows.filter((r) => r.cost_usd != null && r.requests);
  const req = sum(ok, 'requests');
  return req ? (sum(ok, 'cost_usd') / req) * 1000 : null;
};

export const RECENT_DAYS = 7;
export const THRESHOLDS = { errorRatio: 1.5, errorMin: 0.005, latencyRatio: 1.3 };

export function summarize(rows) {
  return {
    days: new Set(rows.map((r) => r.date)).size,
    requests: sum(rows, 'requests'),
    errorRate: errRate(rows),
    p95: p95(rows),
    cost: cost(rows),
    costPer1k: costPer1k(rows),
  };
}

// Compare the last RECENT_DAYS days of the selected range with the days before them.
export function detectTrend(rows) {
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  if (dates.length < RECENT_DAYS + 3) return { status: 'ok', reasons: [], enough: false };
  const cut = dates[dates.length - RECENT_DAYS];
  const recent = rows.filter((r) => r.date >= cut);
  const base = rows.filter((r) => r.date < cut);
  const e1 = errRate(recent), e0 = errRate(base);
  const l1 = p95(recent), l0 = p95(base);
  const reasons = [];
  let status = 'ok';
  if (e1 != null && e0 && e1 >= THRESHOLDS.errorMin && e1 / e0 >= THRESHOLDS.errorRatio) {
    reasons.push(`Error rate ${(e1 * 100).toFixed(2)}% over the last ${RECENT_DAYS} days, ${(e1 / e0).toFixed(1)}x its earlier ${(e0 * 100).toFixed(2)}%`);
  }
  if (l1 != null && l0 && l1 / l0 >= THRESHOLDS.latencyRatio) {
    reasons.push(`p95 latency ${Math.round(l1)} ms, ${(l1 / l0).toFixed(1)}x its earlier ${Math.round(l0)} ms`);
  }
  if (reasons.length) status = reasons.length === 2 ? 'critical' : 'warning';
  return { status, reasons, enough: true, recent: { errorRate: e1, p95: l1 }, base: { errorRate: e0, p95: l0 } };
}

export function filterRows(rows, { service, from, to } = {}) {
  return rows.filter((r) => (!service || r.service === service) && (!from || r.date >= from) && (!to || r.date <= to));
}

export function buildReport(rows, query = {}) {
  const scoped = filterRows(rows, query);
  const names = [...new Set(scoped.map((r) => r.service))].sort();
  const services = names.map((name) => {
    const rs = scoped.filter((r) => r.service === name);
    return {
      name,
      region: rs[rs.length - 1].region,
      ...summarize(rs),
      trend: detectTrend(rs),
      series: rs.map((r) => ({ date: r.date, errorRate: r.errors != null && r.requests ? r.errors / r.requests : null, p95: r.p95_ms, cost: r.cost_usd })),
    };
  });
  const rank = { critical: 0, warning: 1, ok: 2 };
  services.sort((a, b) => rank[a.trend.status] - rank[b.trend.status] || (b.errorRate ?? 0) - (a.errorRate ?? 0));
  return { overall: summarize(scoped), services, attention: services.filter((s) => s.trend.status !== 'ok') };
}

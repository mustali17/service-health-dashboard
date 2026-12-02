// Turns the raw usage file into trustworthy rows plus a log of what we changed.
// Every fix is recorded in `issues` so the page can show it; nothing is silently hidden.

const METRICS = ['requests', 'errors', 'p95_ms', 'cost_usd'];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const keyOf = (s) => String(s ?? '').trim().toLowerCase();
const median = (xs) => {
  const s = xs.filter(isNum).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};

export function cleanUsage(raw) {
  const issues = [];
  const note = (type, message) => {
    const hit = issues.find((i) => i.type === type && i.message === message);
    if (hit) hit.count += 1;
    else issues.push({ type, message, count: 1 });
  };

  // 1. Drop rows we cannot place at all.
  let rows = raw.filter((r) => {
    const ok = keyOf(r.service) && /^\d{4}-\d{2}-\d{2}$/.test(r.date ?? '');
    if (!ok) note('dropped', 'Row with missing service or invalid date dropped');
    return ok;
  });

  // 2. One canonical spelling per service (most common spelling wins), so "Payments-API" == "payments-api".
  const spellings = new Map();
  for (const r of rows) {
    const k = keyOf(r.service);
    const m = spellings.get(k) ?? new Map();
    m.set(r.service, (m.get(r.service) ?? 0) + 1);
    spellings.set(k, m);
  }
  const canonical = new Map([...spellings].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
  rows = rows.map((r) => ({ ...r, service: canonical.get(keyOf(r.service)), odd: r.service !== canonical.get(keyOf(r.service)) }));

  // 3. Exact duplicate rows (same day, service and numbers) count once.
  const seenExact = new Set();
  rows = rows.filter((r) => {
    const k = [r.date, r.service, r.odd, ...METRICS.map((m) => r[m])].join('|');
    if (seenExact.has(k)) {
      note('duplicate', `Exact duplicate rows removed (e.g. ${r.service} on ${r.date})`);
      return false;
    }
    seenExact.add(k);
    return true;
  });

  // 4. Two different rows for one service/day. If one has an odd spelling, it is probably another
  //    service's data under a wrong name: reassign it to the service with no row that day whose
  //    typical volume + latency it matches. Otherwise keep the first and log a conflict.
  const services = [...canonical.values()];
  const profile = (svc) => {
    const rs = rows.filter((r) => r.service === svc && !r.odd);
    return { requests: median(rs.map((r) => r.requests)), p95_ms: median(rs.map((r) => r.p95_ms)) };
  };
  const groups = new Map();
  for (const r of rows) {
    const k = `${r.date}|${r.service}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const drop = new Set();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const r of group.filter((x) => x.odd)) {
      const present = new Set(rows.filter((x) => x.date === r.date && !drop.has(x)).map((x) => x.service));
      let best = null;
      for (const s of services.filter((s) => !present.has(s))) {
        const p = profile(s);
        const dist = Math.abs(Math.log(r.requests / p.requests)) + Math.abs(Math.log(r.p95_ms / p.p95_ms));
        if (!best || dist < best.dist) best = { s, dist };
      }
      if (best && best.dist < 0.5) {
        note('relabelled', `${r.date}: a "${r.service}" row had ${best.s}'s volume and latency, and ${best.s} had no row that day, so it was reassigned to ${best.s}`);
        r.service = best.s;
        r.odd = false;
      }
    }
    const still = rows.filter((x) => x.date === group[0].date && x.service === group[0].service);
    for (const extra of still.slice(1)) {
      note('conflict', `Conflicting rows for ${extra.service} on ${extra.date}; kept the first`);
      drop.add(extra);
    }
  }
  rows = rows.filter((r) => !drop.has(r));
  for (const r of rows) if (r.odd) note('renamed', `Service spelling normalised to "${r.service}"`);

  // 5. Missing or impossible values become null: left out of that metric's maths, never counted as 0.
  for (const r of rows) {
    delete r.odd;
    for (const m of METRICS) {
      if (!isNum(r[m])) {
        note('missing', `Missing ${m} treated as unknown, not zero`);
        r[m] = null;
      } else if (r[m] < 0) {
        note('invalid', `Negative ${m} treated as unknown and excluded from totals`);
        r[m] = null;
      }
    }
    if (isNum(r.errors) && isNum(r.requests) && r.errors > r.requests) {
      note('invalid', 'errors > requests; errors treated as unknown');
      r.errors = null;
    }
  }

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  return { rows, issues };
}

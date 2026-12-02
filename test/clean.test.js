import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cleanUsage } from '../src/clean.js';
import { buildReport, detectTrend } from '../src/stats.js';

const row = (date, service, o = {}) => ({ date, service, region: 'r', requests: 1000, errors: 10, p95_ms: 100, cost_usd: 10, ...o });

test('exact duplicates are counted once', () => {
  const { rows } = cleanUsage([row('2026-10-01', 'a'), row('2026-10-01', 'a')]);
  assert.equal(rows.length, 1);
});

test('negative and missing values become null, not zero', () => {
  const { rows } = cleanUsage([row('2026-10-01', 'a', { cost_usd: -5, p95_ms: null })]);
  assert.equal(rows[0].cost_usd, null);
  assert.equal(rows[0].p95_ms, null);
});

test('case variant is merged into the same service', () => {
  const { rows } = cleanUsage([row('2026-10-01', 'a'), row('2026-10-02', 'a'), row('2026-10-03', 'A')]);
  assert.deepEqual([...new Set(rows.map((r) => r.service))], ['a']);
});

test('mislabelled row is reassigned to the service missing that day', () => {
  const big = { requests: 500000, p95_ms: 40 };
  const rows = [
    row('2026-10-01', 'big', big), row('2026-10-01', 'small'),
    row('2026-10-02', 'big', big), row('2026-10-02', 'small'),
    row('2026-10-03', 'small'), row('2026-10-03', 'small', { ...big, service: 'Small' }),
  ];
  rows[5].service = 'Small';
  const out = cleanUsage(rows).rows.filter((r) => r.date === '2026-10-03');
  assert.deepEqual(out.map((r) => r.service).sort(), ['big', 'small']);
});

test('rising error rate is flagged, flat is not', () => {
  const days = Array.from({ length: 20 }, (_, i) => `2026-10-${String(i + 1).padStart(2, '0')}`);
  const bad = days.map((d, i) => row(d, 'a', { errors: i >= 13 ? 60 : 10 }));
  const flat = days.map((d) => row(d, 'a'));
  assert.notEqual(detectTrend(bad).status, 'ok');
  assert.equal(detectTrend(flat).status, 'ok');
});

test('real file: 8 services, 30 days, search is flagged', () => {
  const { rows } = cleanUsage(JSON.parse(fs.readFileSync('data/service-usage.json', 'utf8')));
  assert.equal(rows.length, 240);
  const rep = buildReport(rows);
  assert.equal(rep.services.length, 8);
  assert.deepEqual(rep.attention.map((s) => s.name), ['search']);
});

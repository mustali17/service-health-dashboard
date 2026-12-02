// Shared by the local Node server and the Vercel functions, so there is one implementation.
import raw from '../data/service-usage.json' with { type: 'json' };
import { cleanUsage } from './clean.js';
import { buildReport } from './stats.js';

const { rows, issues } = cleanUsage(raw);
export const meta = {
  services: [...new Set(rows.map((r) => r.service))].sort(),
  minDate: rows[0].date,
  maxDate: rows[rows.length - 1].date,
  issues,
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export function report(q) {
  if ((q.from && !DATE.test(q.from)) || (q.to && !DATE.test(q.to))) return { code: 400, body: { error: 'from/to must be YYYY-MM-DD' } };
  if (q.service && !meta.services.includes(q.service)) return { code: 400, body: { error: 'unknown service' } };
  return { code: 200, body: buildReport(rows, q) };
}

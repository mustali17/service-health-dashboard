import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanUsage } from './clean.js';
import { buildReport } from './stats.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = JSON.parse(fs.readFileSync(path.join(root, 'data/service-usage.json'), 'utf8'));
const { rows, issues } = cleanUsage(raw);
const meta = {
  services: [...new Set(rows.map((r) => r.service))].sort(),
  minDate: rows[0].date,
  maxDate: rows[rows.length - 1].date,
  issues,
};

const dist = path.join(root, 'dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

export const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/meta') return send(res, 200, meta);
  if (url.pathname === '/api/report') {
    const q = Object.fromEntries(url.searchParams);
    const date = /^\d{4}-\d{2}-\d{2}$/;
    if ((q.from && !date.test(q.from)) || (q.to && !date.test(q.to))) return send(res, 400, { error: 'from/to must be YYYY-MM-DD' });
    if (q.service && !meta.services.includes(q.service)) return send(res, 400, { error: 'unknown service' });
    return send(res, 200, buildReport(rows, q));
  }
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const full = path.join(dist, file);
  if (!full.startsWith(dist + path.sep) || !fs.existsSync(full)) return send(res, 404, 'Not found', 'text/plain');
  send(res, 200, fs.readFileSync(full), TYPES[path.extname(full)] ?? 'text/plain');
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log(`Dashboard: http://localhost:${port}`));
}

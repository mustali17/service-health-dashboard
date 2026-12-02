# Service health dashboard

Thirty days of usage for eight services, turned into a page an ops lead can scan in a minute.

**Run:** `npm install && npm start`, then open http://localhost:3000 (Node 20+). `npm start` builds the React app and serves it plus the API from one Node process.
**Test:** `npm test`  **Dev with hot reload:** `npm run serve` in one terminal, `npm run dev` in another.

## What the page shows
- **Error rate**: request-weighted, across whatever filter is selected. Is the platform healthy?
- **Needs attention**: services whose last 7 days are clearly worse than the days before (error rate >= 1.5x and >= 0.5%, or p95 >= 1.3x). Each one says why. On this data it flags **search**: error rate ~0.6% -> ~3% and p95 ~250 ms -> ~1,200 ms, starting around Oct 21.
- **Spend** and **$ per 1k requests**: spot a service costing out of proportion.
- Filters: service, date range, free-text search (service/region). Per-service table with an error-rate sparkline.

## Rough edges in the data and what I did
| Problem | Handling |
|---|---|
| Exact duplicate row (payments-api, Oct 12) | Counted once |
| A row labelled `Payments-API` on Oct 19 whose volume (588k) and latency (46 ms) are web-gateway's, while web-gateway had no row that day | Reassigned to web-gateway. This is a judgement call from matching volume and latency; it is logged on the page |
| `p95_ms: null` (2 rows) | Treated as unknown, not 0; excluded from latency averages, sparkline breaks |
| Negative `cost_usd` (search, Oct 9, -130.28) | Treated as unknown rather than guessing it was a sign flip |
| Case/whitespace variants of service names | Normalised to one spelling |
| Errors > requests, bad dates | Nulled / dropped (none in this file, but handled) |

Everything fixed is listed under "Data quality" at the bottom of the page and in `/api/meta`, so nothing is changed silently.

## Layout
- `api/` Vercel serverless functions (same logic as the local server, via `src/api.js`)
- `src/clean.js` data cleaning, `src/stats.js` aggregation + trend rules, `src/server.js` API (`/api/meta`, `/api/report?service=&from=&to=`) and static files
- `web/src/` React (Vite) components: `App` holds state and fetching; `Filters`, `Attention`, `Cards`, `ServiceTable`, `Sparkline` are presentational. `npm start` builds to `dist/`
- `test/` tests for the cleaning rules, trend detection, and the real file

## Caveats / what I'd change
- Period p95 is a request-weighted mean of daily p95s. It is an approximation; a true p95 needs raw latencies.
- Alert thresholds are fixed guesses. With more time I would compare against each service's own normal variation (e.g. z-score) and account for weekday/weekend volume swings.
- No component or API-level tests; the UI was only checked by rendering components with the real data and loading the served page.

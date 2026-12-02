import { useEffect, useState } from 'react';
import Filters from './Filters.jsx';
import Attention from './Attention.jsx';
import Cards from './Cards.jsx';
import ServiceTable from './ServiceTable.jsx';

export default function App() {
  const [meta, setMeta] = useState(null);
  const [filters, setFilters] = useState({ service: '', from: '', to: '', q: '' });
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/api/meta').then((r) => r.json()).then(setMeta).catch(setError);
  }, []);

  // `q` is a client-side filter on the table only; the rest go to the API.
  const { service, from, to, q } = filters;
  useEffect(() => {
    const p = new URLSearchParams();
    if (service) p.set('service', service);
    if (from) p.set('from', from);
    if (to) p.set('to', to);
    let stale = false;
    fetch('/api/report?' + p)
      .then((r) => (r.ok ? r.json() : r.json().then((e) => Promise.reject(new Error(e.error)))))
      .then((data) => { if (!stale) { setReport(data); setError(null); } })
      .catch((e) => !stale && setError(e));
    return () => { stale = true; };
  }, [service, from, to]);

  if (!meta || !report) return <p className="empty">{error ? `Could not load data: ${error.message}` : 'Loading…'}</p>;

  const term = q.trim().toLowerCase();
  const visible = report.services.filter((s) => !term || s.name.includes(term) || s.region.includes(term));

  return (
    <>
      <header>
        <h1>Service health</h1>
        <Filters meta={meta} filters={filters} onChange={setFilters} />
      </header>
      <main>
        {error && <div className="alert critical">{error.message}</div>}
        <section aria-live="polite"><Attention services={report.attention} /></section>
        <Cards overall={report.overall} attention={report.attention} />
        <ServiceTable services={visible} />
        <details>
          <summary>Data quality: what was fixed before these numbers were computed</summary>
          <ul>
            {meta.issues.length === 0 && <li>No issues found.</li>}
            {meta.issues.map((i) => <li key={i.message}>{i.message}{i.count > 1 ? ` (${i.count}×)` : ''}</li>)}
          </ul>
        </details>
      </main>
    </>
  );
}

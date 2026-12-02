export default function Filters({ meta, filters, onChange }) {
  const set = (k) => (e) => onChange({ ...filters, [k]: e.target.value });
  return (
    <div className="filters">
      <label>Service
        <select value={filters.service} onChange={set('service')}>
          <option value="">All services</option>
          {meta.services.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label>From <input type="date" value={filters.from} min={meta.minDate} max={meta.maxDate} onChange={set('from')} /></label>
      <label>To <input type="date" value={filters.to} min={meta.minDate} max={meta.maxDate} onChange={set('to')} /></label>
      <label>Search <input type="search" value={filters.q} placeholder="service or region" onChange={set('q')} /></label>
    </div>
  );
}

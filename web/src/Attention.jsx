export default function Attention({ services }) {
  if (!services.length) return <div className="alert allgood">No service is trending worse in this range.</div>;
  return services.map((s) => (
    <div key={s.name} className={`alert ${s.trend.status}`}>
      <b>{s.name}</b> is getting worse
      <ul>{s.trend.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
    </div>
  ));
}

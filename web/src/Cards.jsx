import { pct, num, usd } from './format.js';

export default function Cards({ overall: o, attention }) {
  const cards = [
    ['Error rate', pct(o.errorRate), `${num(o.requests)} requests over ${o.days} days. Is the platform healthy?`],
    ['Needs attention', String(attention.length), attention.length ? attention.map((s) => s.name).join(', ') : 'Nothing is trending worse'],
    ['Spend', usd(o.cost), `${usd(o.costPer1k, 3)} per 1k requests. Is any service costing out of proportion?`],
  ];
  return (
    <section className="cards">
      {cards.map(([label, value, hint]) => (
        <div className="card" key={label}>
          <div className="label">{label}</div>
          <div className="value">{value}</div>
          <div className="hint">{hint}</div>
        </div>
      ))}
    </section>
  );
}

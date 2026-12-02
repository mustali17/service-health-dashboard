import Sparkline from './Sparkline.jsx';
import { pct, num, usd } from './format.js';

const LABEL = { ok: 'Stable', warning: 'Worsening', critical: 'Critical' };

export default function ServiceTable({ services }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Service</th><th>Status</th><th className="n">Error rate</th><th>Error trend</th>
          <th className="n">p95 (ms)</th><th className="n">Requests</th><th className="n">Cost</th><th className="n">$ / 1k req</th>
        </tr>
      </thead>
      <tbody>
        {services.length === 0 && <tr><td colSpan="8" className="empty">No data for these filters.</td></tr>}
        {services.map((s) => (
          <tr key={s.name}>
            <td><b>{s.name}</b><div className="sub">{s.region}</div></td>
            <td>
              <span className={`pill ${s.trend.status}`}>{LABEL[s.trend.status]}</span>
              {!s.trend.enough && <div className="sub">range too short to judge</div>}
            </td>
            <td className="n">{pct(s.errorRate)}</td>
            <td><Sparkline series={s.series} /></td>
            <td className="n">{num(s.p95)}</td>
            <td className="n">{num(s.requests)}</td>
            <td className="n">{usd(s.cost)}</td>
            <td className="n">{usd(s.costPer1k, 3)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

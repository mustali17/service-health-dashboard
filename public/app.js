const $ = (id) => document.getElementById(id);
const pct = (v) => (v == null ? 'n/a' : (v * 100).toFixed(2) + '%');
const num = (v) => (v == null ? 'n/a' : Math.round(v).toLocaleString());
const usd = (v, d = 0) => (v == null ? 'n/a' : '$' + v.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let report = null;

function spark(series) {
  const pts = series.map((s) => s.errorRate);
  const vals = pts.filter((v) => v != null);
  if (vals.length < 2) return '';
  const max = Math.max(...vals), min = Math.min(...vals), w = 110, h = 28;
  const x = (i) => (i / (pts.length - 1)) * w;
  const y = (v) => h - 2 - ((v - min) / (max - min || 1)) * (h - 4);
  // Break the line at unknown days instead of drawing through them.
  let d = '', pen = false;
  pts.forEach((v, i) => { if (v == null) pen = false; else { d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; } });
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="error rate trend"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
}

async function load() {
  const p = new URLSearchParams();
  for (const k of ['service', 'from', 'to']) if ($(k).value) p.set(k, $(k).value);
  const res = await fetch('/api/report?' + p);
  report = await res.json();
  render();
}

function render() {
  const q = $('q').value.trim().toLowerCase();
  const services = report.services.filter((s) => !q || s.name.includes(q) || s.region.includes(q));
  const o = report.overall;

  $('attention').innerHTML = report.attention.length
    ? report.attention.map((s) => `<div class="alert ${s.trend.status}"><b>${esc(s.name)}</b> is getting worse<ul>${s.trend.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>`).join('')
    : `<div class="alert allgood">No service is trending worse in this range.</div>`;

  $('cards').innerHTML = [
    ['Error rate', pct(o.errorRate), `${num(o.requests)} requests over ${o.days} days. Is the platform healthy?`],
    ['Needs attention', String(report.attention.length), report.attention.length ? report.attention.map((s) => s.name).join(', ') : 'Nothing is trending worse'],
    ['Spend', usd(o.cost), `${usd(o.costPer1k, 3)} per 1k requests. Is any service costing out of proportion?`],
  ].map(([l, v, h]) => `<div class="card"><div class="label">${l}</div><div class="value">${v}</div><div class="hint">${esc(h)}</div></div>`).join('');

  $('table').querySelector('tbody').innerHTML = services.length
    ? services.map((s) => `<tr>
        <td><b>${esc(s.name)}</b><div class="sub">${esc(s.region)}</div></td>
        <td><span class="pill ${s.trend.status}">${{ ok: 'Stable', warning: 'Worsening', critical: 'Critical' }[s.trend.status]}</span>${s.trend.enough ? '' : '<div class="sub">range too short to judge</div>'}</td>
        <td class="n">${pct(s.errorRate)}</td><td>${spark(s.series)}</td>
        <td class="n">${num(s.p95)}</td><td class="n">${num(s.requests)}</td>
        <td class="n">${usd(s.cost)}</td><td class="n">${usd(s.costPer1k, 3)}</td></tr>`).join('')
    : `<tr><td colspan="8" class="empty">No data for these filters.</td></tr>`;
}

async function init() {
  const meta = await (await fetch('/api/meta')).json();
  $('service').insertAdjacentHTML('beforeend', meta.services.map((s) => `<option>${esc(s)}</option>`).join(''));
  for (const k of ['from', 'to']) { $(k).min = meta.minDate; $(k).max = meta.maxDate; }
  $('quality').querySelector('ul').innerHTML = meta.issues.map((i) => `<li>${esc(i.message)}${i.count > 1 ? ` (${i.count}×)` : ''}</li>`).join('') || '<li>No issues found.</li>';
  for (const k of ['service', 'from', 'to']) $(k).addEventListener('change', load);
  $('q').addEventListener('input', render);
  await load();
}
init();

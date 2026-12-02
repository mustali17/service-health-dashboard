export default function Sparkline({ series }) {
  const pts = series.map((s) => s.errorRate);
  const vals = pts.filter((v) => v != null);
  if (vals.length < 2) return null;
  const max = Math.max(...vals), min = Math.min(...vals), w = 110, h = 28;
  const x = (i) => (i / (pts.length - 1)) * w;
  const y = (v) => h - 2 - ((v - min) / (max - min || 1)) * (h - 4);
  // Break the line at unknown days instead of drawing through them.
  let d = '', pen = false;
  pts.forEach((v, i) => {
    if (v == null) pen = false;
    else { d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; }
  });
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="error rate trend">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

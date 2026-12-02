export const pct = (v) => (v == null ? 'n/a' : (v * 100).toFixed(2) + '%');
export const num = (v) => (v == null ? 'n/a' : Math.round(v).toLocaleString());
export const usd = (v, d = 0) =>
  v == null ? 'n/a' : '$' + v.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });

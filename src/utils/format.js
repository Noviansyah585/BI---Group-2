const nf0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nfCompact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const MONTHS_LONG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const ok = (v) => v != null && Number.isFinite(v);

export const fmtInt = (v) => (ok(v) ? nf0.format(Math.round(v)) : '—');
export const fmtDec1 = (v) => (ok(v) ? nf1.format(v) : '—');
export const fmtPct = (ratio) => (ok(ratio) ? `${nf1.format(ratio * 100)}%` : '—');
export const fmtCompact = (v) => (ok(v) ? nfCompact.format(v) : '—');

/** Selisih bertanda, mis. "+3,1" atau "−0,4" (tanda minus Unicode agar rata dengan angka). */
export function fmtSigned(v, formatter = fmtDec1) {
  if (!ok(v)) return '—';
  const body = formatter(Math.abs(v));
  if (Math.abs(v) < 1e-9) return body;
  return `${v > 0 ? '+' : '−'}${body}`;
}

/** "2025-08" → "Agu 2025" */
export function fmtYm(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1]} ${y}`;
}

/** "2026-09-18" → "18 September 2026" */
export function fmtDateLong(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`;
}

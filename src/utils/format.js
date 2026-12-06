const INT_FMT = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

const DEC1_FMT = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const DEC2_FMT = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const MONTH_LONG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatInt(v) {
  if (v == null || !Number.isFinite(v)) return '—';
  return INT_FMT.format(Math.round(v));
}

export function formatDec1(v) {
  if (v == null || !Number.isFinite(v)) return '—';
  return DEC1_FMT.format(v);
}

export function formatDec2(v) {
  if (v == null || !Number.isFinite(v)) return '—';
  return DEC2_FMT.format(v);
}

/** Format rasio [0..1] menjadi persen 1 desimal (id-ID) */
export function formatPct(ratio) {
  if (ratio == null || !Number.isFinite(ratio)) return '—';
  return `${DEC1_FMT.format(ratio * 100)}%`;
}

/** Format nilai uang besar secara ringkas untuk kartu KPI & sumbu grafik */
export function formatCompactNumber(v) {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${DEC2_FMT.format(v / 1e9)} M`;
  if (abs >= 1e6) return `${DEC2_FMT.format(v / 1e6)} jt`;
  if (abs >= 1e3) return `${DEC1_FMT.format(v / 1e3)} rb`;
  return INT_FMT.format(Math.round(v));
}

export function formatYmLabel(ym) {
  if (!ym || typeof ym !== 'string') return '';
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${MONTH_SHORT[m - 1]} ${y}`;
}

export function formatYmShort(ym) {
  if (!ym || typeof ym !== 'string') return '';
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${MONTH_SHORT[m - 1]} '${String(y).slice(2)}`;
}

export function formatBinLabel(binStart) {
  if (binStart >= 360) return '≥ 360 hari';
  return `${binStart}–${binStart + 29} hari`;
}

export function formatBinTick(binStart) {
  if (binStart >= 360) return '360+';
  return `${binStart}`;
}

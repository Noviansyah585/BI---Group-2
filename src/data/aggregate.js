/**
 * Agregasi sisi klien dari kubus aditif (penjumlahan dan hitungan, bukan rasio).
 * Rumus mengikuti docs/PRD.md bagian 5 dan docs/DATA_CONTRACT.md. Tidak ada angka hasil analisis di sini.
 */

export function filterCube(cube, f, ignore = []) {
  const skip = new Set(ignore);
  return cube.filter(
    (r) =>
      (skip.has('roomType') || f.roomType === 'ALL' || r.room_type === f.roomType) &&
      (skip.has('hostSegment') || f.hostSegment === 'ALL' || r.host_segment === f.hostSegment) &&
      (skip.has('neighbourhood') || f.neighbourhood === 'ALL' || r.neighbourhood === f.neighbourhood),
  );
}

export function emptyTotals() {
  return {
    n_listing: 0,
    n_komersial: 0,
    n_tanpa_lisensi: 0,
    sum_availability: 0,
    n_price: 0,
    sum_price: 0,
    sum_occ: 0,
    sum_occ_rr_030: 0,
    sum_occ_rr_072: 0,
    n_occ: 0,
    sum_revenue: 0,
    n_revenue: 0,
    bins: new Map(),
  };
}

export function addRow(t, r) {
  t.n_listing += r.n_listing;
  t.n_komersial += r.n_komersial;
  t.n_tanpa_lisensi += r.n_tanpa_lisensi;
  t.sum_availability += r.sum_availability;
  t.n_price += r.n_price;
  t.sum_price += r.sum_price;
  t.sum_occ += r.sum_occ;
  t.sum_occ_rr_030 += r.sum_occ_rr_030;
  t.sum_occ_rr_072 += r.sum_occ_rr_072;
  t.n_occ += r.n_occ;
  t.sum_revenue += r.sum_revenue;
  t.n_revenue += r.n_revenue;
  for (const [b, c] of r.price_bins) t.bins.set(b, (t.bins.get(b) || 0) + c);
  return t;
}

export function totals(rows) {
  const t = emptyTotals();
  for (const r of rows) addRow(t, r);
  return t;
}

export function groupTotals(rows, keyFn) {
  const out = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    let t = out.get(k);
    if (!t) {
      t = emptyTotals();
      out.set(k, t);
    }
    addRow(t, r);
  }
  return out;
}

/** Kuantil dari histogram bin tetap (interpolasi linear di dalam bin; galat paling banyak satu bin). */
export function quantileFromBins(bins, width, q) {
  let total = 0;
  for (const c of bins.values()) total += c;
  if (!total) return null;
  const target = total * q;
  let cum = 0;
  for (const b of [...bins.keys()].sort((a, c) => a - c)) {
    const c = bins.get(b);
    if (cum + c >= target) {
      const frac = c > 0 ? (target - cum) / c : 0;
      return b + frac * width;
    }
    cum += c;
  }
  return null;
}

export const medianFromBins = (bins, width) => quantileFromBins(bins, width, 0.5);

/** K1 sampai K6 dari satu kumpulan total. */
export function kpiValues(t, binWidth) {
  const n = t.n_listing;
  return {
    n,
    nPrice: t.n_price,
    nRevenue: t.n_revenue,
    nKomersial: t.n_komersial,
    nTanpaLisensi: t.n_tanpa_lisensi,
    k1: n ? t.n_komersial / n : null,
    k2: t.n_occ ? t.sum_occ / t.n_occ : null,
    k2Low: t.n_occ ? t.sum_occ_rr_072 / t.n_occ : null,
    k2High: t.n_occ ? t.sum_occ_rr_030 / t.n_occ : null,
    k3Total: t.n_revenue ? t.sum_revenue : null,
    k3Mean: t.n_revenue ? t.sum_revenue / t.n_revenue : null,
    k4: medianFromBins(t.bins, binWidth),
    k5: n ? t.sum_availability / n : null,
    k6: n ? t.n_tanpa_lisensi / n : null,
  };
}

/** Sel agregat 1 ≤ n < batas disembunyikan (privasi); n = 0 berarti tidak ada data. */
export const isHidden = (n, minN) => n > 0 && n < minN;

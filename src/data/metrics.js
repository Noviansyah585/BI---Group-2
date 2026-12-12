import { fmtDec1, fmtInt, fmtPct } from '../utils/format.js';
import { medianFromBins } from './aggregate.js';

export const METRIC_ORDER = ['k1', 'k4', 'k6', 'k2', 'count'];

/**
 * Metrik yang dapat dipilih untuk peta (V2) dan peringkat (V3).
 * n(t) = banyaknya listing yang mendasari nilai; dipakai untuk aturan penyembunyian n < 5.
 */
export function makeMetrics(params, currencyLabel) {
  const w = params.PRICE_BIN_WIDTH;
  return {
    k1: {
      id: 'k1',
      tab: 'K1 Komersial',
      title: 'Proporsi listing berpotensi komersial',
      unit: 'persen dari listing dalam filter',
      value: (t) => (t.n_listing ? t.n_komersial / t.n_listing : null),
      n: (t) => t.n_listing,
      fmt: fmtPct,
      nWord: 'listing',
    },
    k4: {
      id: 'k4',
      tab: 'K4 Harga',
      title: 'Median harga per malam',
      unit: `${currencyLabel} per malam, harga tayang (hanya listing berharga valid)`,
      value: (t) => medianFromBins(t.bins, w),
      n: (t) => t.n_price,
      fmt: (v) => (v == null ? '—' : fmtDec1(v)),
      nWord: 'listing berharga',
    },
    k6: {
      id: 'k6',
      tab: 'K6 Lisensi',
      title: 'Proporsi tanpa nomor lisensi',
      unit: 'persen dari listing dalam filter',
      value: (t) => (t.n_listing ? t.n_tanpa_lisensi / t.n_listing : null),
      n: (t) => t.n_listing,
      fmt: fmtPct,
      nWord: 'listing',
    },
    count: {
      id: 'count',
      tab: 'Volume',
      title: 'Jumlah listing',
      unit: 'listing',
      value: (t) => (t.n_listing ? t.n_listing : null),
      n: (t) => t.n_listing,
      fmt: fmtInt,
      nWord: 'listing',
    },
    k2: {
      id: 'k2',
      tab: 'K2 Okupansi (Est.)',
      title: 'Estimasi tingkat okupansi',
      unit: 'persen, Estimasi dari jumlah ulasan 12 bulan terakhir',
      value: (t) => (t.n_occ ? t.sum_occ / t.n_occ : null),
      n: (t) => t.n_listing,
      fmt: fmtPct,
      nWord: 'listing',
      estimate: true,
    },
  };
}

/**
 * Entri per wilayah untuk peta dan peringkat.
 * state: 'value' (tampil) | 'hidden' (1 ≤ n < batas, privasi) | 'none' (tidak ada data).
 */
export function buildEntries(names, nbAgg, metric, minN) {
  return names.map((name) => {
    const t = nbAgg.get(name);
    const n = t ? metric.n(t) : 0;
    if (!t || n === 0) return { name, n: 0, state: 'none', value: null };
    if (n < minN) return { name, n, state: 'hidden', value: null };
    const value = metric.value(t);
    return { name, n, state: value == null ? 'none' : 'value', value };
  });
}

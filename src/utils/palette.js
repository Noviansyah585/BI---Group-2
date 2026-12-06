import * as d3 from 'd3';

/**
 * Palet aman buta warna (Okabe-Ito + Paul Tol Wine) dan konsisten di seluruh panel.
 */
export const COLORS = {
  // Hotel
  hotels: {
    'City Hotel': '#0072B2',   // Okabe-Ito Blue
    'Resort Hotel': '#882255', // Paul Tol Wine (kontras tinggi, aman semua jenis buta warna)
  },

  // Status & dampak finansial
  checkOut: '#009E73',  // Okabe-Ito Bluish Green (Realized / Tidak batal)
  canceled: '#D55E00',  // Okabe-Ito Vermilion (Batal / Pendapatan hilang)
  noShow: '#E69F00',    // Okabe-Ito Amber (No-Show)
  total: '#334155',     // Slate netral (akar Sankey)

  // Tahun (untuk V1 mode Tumpuk Tahun)
  years: {
    2015: { color: '#5B7C99', dash: '5,3' },
    2016: { color: '#0072B2', dash: null },
    2017: { color: '#D55E00', dash: null },
  },

  // Kombo V7
  volumeBar: '#94B4C9',
  volumeBarHover: '#0072B2',
  adrLine: '#882255',

  // Utilitas UI
  refLine: '#1A1D21',
  inkPrimary: '#1A1D21',
  inkSecondary: '#48505B',
  emptyCell: '#EFEDE6',
};

export function hotelColor(hotel) {
  return COLORS.hotels[hotel] || '#48505B';
}

/**
 * Skala sekuensial aman buta warna untuk Cancellation Rate (0% -> 80%+).
 * Menggunakan ColorBrewer YlOrBr pada rentang [0.08, 0.90] agar kontras tetap baik.
 */
export function makeCancelRateColorScale(maxRate = 0.7) {
  const upper = Math.max(0.45, Math.min(1, maxRate));
  return d3.scaleSequential((t) => d3.interpolateYlOrBr(0.08 + t * 0.82)).domain([0, upper]);
}

/**
 * Memilih warna teks dengan kontras memadai di atas latar hex/rgb.
 */
export function contrastTextColor(bgColor) {
  const c = d3.color(bgColor);
  if (!c) return '#1A1D21';
  const rgb = c.rgb();
  const toLin = (ch) => {
    const s = ch / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * toLin(rgb.r) + 0.7152 * toLin(rgb.g) + 0.0722 * toLin(rgb.b);
  return lum > 0.34 ? '#1A1D21' : '#FFFFFF';
}

export function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function transitionMs(ms = 220) {
  return prefersReducedMotion() ? 0 : ms;
}

import * as d3 from 'd3';

/** Urutan dan label kategori. Ini label metodologis, bukan angka hasil analisis. */
export const ROOM_ORDER = ['Entire home/apt', 'Private room', 'Hotel room', 'Shared room'];
export const HOST_ORDER = ['1', '2-3', '4-9', '10+'];
export const HOST_LABEL = {
  '1': '1 listing',
  '2-3': '2–3 listing',
  '4-9': '4–9 listing',
  '10+': '10+ listing',
};
export const LICENSE_ORDER = ['Tercantum (STR)', 'Tidak tercantum', 'Dikecualikan (Exempt)', 'Lainnya'];

/** Satu warna per tipe kamar (Okabe-Ito, aman buta warna). Dipakai konsisten di semua panel. */
export const ROOM_COLOR = {
  'Entire home/apt': '#0072B2',
  'Private room': '#D55E00',
  'Hotel room': '#009E73',
  'Shared room': '#CC79A7',
};

/** Varian lebih gelap untuk teks berwarna agar kontras ≥ 4,5:1 di latar putih. */
export const ROOM_TEXT = {
  'Entire home/apt': '#005A8C',
  'Private room': '#A34700',
  'Hotel room': '#006A4D',
  'Shared room': '#8A3F68',
};

export const INK = '#1D232A';
export const INK_2 = '#4A525B';
export const ACCENT = '#14557B';
export const NEUTRAL_BAR = '#8A949D';

export const LICENSE_COLOR = {
  'Tercantum (STR)': '#5B6770',
  'Tidak tercantum': '#E69F00',
  'Dikecualikan (Exempt)': '#AEB9C2',
  Lainnya: '#DAD5C9',
};

export function tint(hex, amount = 0.78) {
  return d3.interpolateRgb(hex, '#ffffff')(amount);
}

export function inkOn(bg) {
  const c = d3.rgb(bg);
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  return lum > 0.4 ? INK : '#FFFFFF';
}

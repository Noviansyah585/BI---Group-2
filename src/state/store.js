/**
 * State filter global tunggal. Semua panel membaca state ini, sehingga angka antarpanel konsisten.
 * State disinkronkan ke URL (?tipe=&host=&wilayah=&dari=&sampai=&metrik=) agar tampilan bisa dibagikan.
 */
const DEFAULTS = {
  roomType: 'ALL',
  hostSegment: 'ALL',
  neighbourhood: 'ALL',
  yearFrom: null,
  yearTo: null,
  metric: 'k1',
  tab: 'ringkasan',
};

const URL_KEYS = {
  roomType: 'tipe',
  hostSegment: 'host',
  neighbourhood: 'wilayah',
  yearFrom: 'dari',
  yearTo: 'sampai',
  metric: 'metrik',
  tab: 'tab',
};

const FILTER_KEYS = ['roomType', 'hostSegment', 'neighbourhood', 'yearFrom', 'yearTo'];

let state = { ...DEFAULTS };
const subscribers = new Set();

function fromUrl() {
  const p = new URLSearchParams(window.location.search);
  const s = { ...DEFAULTS };
  for (const [key, param] of Object.entries(URL_KEYS)) {
    const raw = p.get(param);
    if (raw == null || raw === '') continue;
    if (key === 'yearFrom' || key === 'yearTo') {
      const n = Number(raw);
      s[key] = Number.isFinite(n) ? n : null;
    } else if (key === 'hostSegment') {
      s[key] = raw.replace(/\s/g, '+'); // "10+" yang ditulis manual terbaca sebagai "10 "
    } else {
      s[key] = raw;
    }
  }
  return s;
}

function toUrl() {
  const p = new URLSearchParams();
  for (const [key, param] of Object.entries(URL_KEYS)) {
    if (state[key] !== DEFAULTS[key]) p.set(param, String(state[key]));
  }
  const q = p.toString();
  window.history.replaceState(null, '', q ? `?${q}` : window.location.pathname);
}

export function initState(sanitize) {
  state = sanitize ? sanitize(fromUrl()) : fromUrl();
  toUrl();
}

export const getState = () => ({ ...state });

export function setState(patch) {
  const next = { ...state, ...patch };
  if (JSON.stringify(next) === JSON.stringify(state)) return;
  state = next;
  toUrl();
  subscribers.forEach((fn) => fn(getState()));
}

export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function toggleNeighbourhood(name) {
  setState({ neighbourhood: state.neighbourhood === name ? 'ALL' : name });
}

export function toggleHostSegment(seg) {
  setState({ hostSegment: state.hostSegment === seg ? 'ALL' : seg });
}

export function resetFilters() {
  setState({
    roomType: 'ALL',
    hostSegment: 'ALL',
    neighbourhood: 'ALL',
    yearFrom: null,
    yearTo: null,
  });
}

export function hasActiveFilters(s = state) {
  return FILTER_KEYS.some((k) => s[k] !== DEFAULTS[k]);
}

export function hasCubeFilters(s = state) {
  return s.roomType !== 'ALL' || s.hostSegment !== 'ALL' || s.neighbourhood !== 'ALL';
}

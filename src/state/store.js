/**
 * State filter global tunggal untuk seluruh panel dashboard.
 * Memastikan semua panel membaca irisan data dan angka yang 100% konsisten.
 */

const initialFilters = {
  hotel: 'ALL',
  year: 'ALL',
  segment: 'ALL',
};

let filters = { ...initialFilters };
const listeners = new Set();

export function getFilters() {
  return { ...filters };
}

export function setFilter(key, value) {
  if (!(key in filters)) return;
  if (filters[key] === value) return;
  filters = { ...filters, [key]: value };
  notify();
}

export function toggleSegmentFilter(segment) {
  const next = filters.segment === segment ? 'ALL' : segment;
  setFilter('segment', next);
}

export function resetFilters() {
  const changed =
    filters.hotel !== 'ALL' || filters.year !== 'ALL' || filters.segment !== 'ALL';
  if (!changed) return;
  filters = { ...initialFilters };
  notify();
}

export function hasActiveFilters() {
  return filters.hotel !== 'ALL' || filters.year !== 'ALL' || filters.segment !== 'ALL';
}

export function subscribeFilters(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  const snap = getFilters();
  listeners.forEach((fn) => fn(snap));
}

export function filterCube(cube, activeFilters) {
  return cube.filter((row) => {
    if (activeFilters.hotel !== 'ALL' && row.hotel !== activeFilters.hotel) return false;
    if (activeFilters.year !== 'ALL' && row.year !== Number(activeFilters.year)) return false;
    if (activeFilters.segment !== 'ALL' && row.segment !== activeFilters.segment) return false;
    return true;
  });
}

export function filterLeadtimeBins(bins, activeFilters) {
  return bins.filter((row) => {
    if (activeFilters.hotel !== 'ALL' && row.hotel !== activeFilters.hotel) return false;
    if (activeFilters.year !== 'ALL' && row.year !== Number(activeFilters.year)) return false;
    if (activeFilters.segment !== 'ALL' && row.segment !== activeFilters.segment) return false;
    return true;
  });
}

/**
 * Menghitung keenam KPI resmi dari potongan cube.json sesuai kontrak data.
 * - Rasio & rata-rata: tidak dikalikan meta.scale
 * - Jumlah (booking & uang): dikalikan meta.scale
 */
export function computeKPIs(rows, meta) {
  const scale = meta?.scale ?? 1;

  let bookings = 0;
  let canceled = 0;
  let noShow = 0;
  let checkOut = 0;
  let leadSumAll = 0;
  let leadSumCanceled = 0;
  let leadLong = 0;
  let revLost = 0;
  let revRealized = 0;
  let adrSumCo = 0;
  let adrNCo = 0;

  for (const r of rows) {
    bookings += r.bookings;
    canceled += r.canceled;
    noShow += r.no_show;
    checkOut += r.check_out;
    leadSumAll += r.lead_sum_all;
    leadSumCanceled += r.lead_sum_canceled;
    leadLong += r.lead_long;
    revLost += r.rev_lost;
    revRealized += r.rev_realized;
    adrSumCo += r.adr_sum_co;
    adrNCo += r.adr_n_co;
  }

  const nonCanceled = bookings - canceled;

  return {
    scale,
    bookingsRaw: bookings,
    bookingsScaled: bookings * scale,
    canceledScaled: canceled * scale,
    noShowScaled: noShow * scale,
    checkOutScaled: checkOut * scale,

    // 6 KPI Utama
    cancellationRate: bookings > 0 ? canceled / bookings : null,
    pendapatanHilang: revLost * scale,
    realizedRevenue: revRealized * scale,
    leadTimeAll: bookings > 0 ? leadSumAll / bookings : null,
    leadTimeCanceled: canceled > 0 ? leadSumCanceled / canceled : null,
    leadTimeNotCanceled: nonCanceled > 0 ? (leadSumAll - leadSumCanceled) / nonCanceled : null,
    adr: adrNCo > 0 ? adrSumCo / adrNCo : null,
    leadLongShare: bookings > 0 ? leadLong / bookings : null,
    leadLongScaled: leadLong * scale,
    adrNCoScaled: adrNCo * scale,
  };
}

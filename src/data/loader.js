const FILES = {
  meta: 'meta.json',
  cube: 'cube_listings.json',
  monthly: 'monthly_reviews.json',
  availability: 'hist_availability.json',
  license: 'license_summary.json',
  property: 'property_composition.json',
  geo: 'neighbourhoods.geojson',
};

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} saat memuat ${url}`);
  return res.json();
}

export async function loadAll() {
  const base = import.meta.env.BASE_URL || './';
  const entries = await Promise.all(
    Object.entries(FILES).map(async ([key, file]) => [key, await fetchJson(`${base}data/${file}`)]),
  );
  return Object.fromEntries(entries);
}

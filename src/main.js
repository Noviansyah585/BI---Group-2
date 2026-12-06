import { escapeHtml } from './components/tooltip.js';
import { renderV0KpiCards } from './panels/v0KpiCards.js';
import { createV1Panel } from './panels/v1MonthlyTrend.js';
import { createV2Panel } from './panels/v2SegmentBar.js';
import { createV3Panel } from './panels/v3LeadtimeHist.js';
import { createV4Panel } from './panels/v4Heatmap.js';
import { createV5Panel } from './panels/v5Sankey.js';
import { createV6Panel } from './panels/v6Revenue.js';
import { createV7Panel } from './panels/v7Seasonality.js';
import { createV11Panel } from './panels/v11Treemap.js';
import {
  computeKPIs,
  filterCube,
  filterLeadtimeBins,
  getFilters,
  hasActiveFilters,
  resetFilters,
  setFilter,
  subscribeFilters,
  toggleSegmentFilter,
} from './state/store.js';
import { formatDec2, formatInt, formatPct, formatYmLabel } from './utils/format.js';
import { hotelColor } from './utils/palette.js';

const ICON_WARNING = `<svg class="banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M10 3L2.2 16.5h15.6L10 3z"/><line x1="10" y1="8" x2="10" y2="12"/><circle cx="10" cy="14.5" r="0.6" fill="currentColor"/></svg>`;
const ICON_INFO = `<svg class="banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><line x1="10" y1="9" x2="10" y2="14"/><circle cx="10" cy="6.2" r="0.6" fill="currentColor"/></svg>`;

const dom = {
  bannerStack: document.getElementById('banner-stack'),
  headerMeta: document.getElementById('header-meta'),
  appStatus: document.getElementById('app-status'),
  hotelPills: document.getElementById('filter-hotel-pills'),
  yearPills: document.getElementById('filter-year-pills'),
  filterSegment: document.getElementById('filter-segment'),
  btnReset: document.getElementById('btn-reset-filters'),
  filterSummary: document.getElementById('filter-summary'),
  kpiGrid: document.getElementById('kpi-grid'),
  footerNotes: document.getElementById('footer-meta-notes'),
  panels: {
    v1: document.getElementById('panel-v1'),
    v2: document.getElementById('panel-v2'),
    v3: document.getElementById('panel-v3'),
    v4: document.getElementById('panel-v4'),
    v5: document.getElementById('panel-v5'),
    v6: document.getElementById('panel-v6'),
    v7: document.getElementById('panel-v7'),
    v11: document.getElementById('panel-v11'),
  },
};

let dataset = null;
let totalAllBookings = 0;
let panelInstances = null;

function renderSkeletons() {
  dom.kpiGrid.innerHTML = Array.from({ length: 2 })
    .map(() => `<div class="skeleton skeleton-kpi" aria-hidden="true"></div>`)
    .join('');

  Object.values(dom.panels).forEach((el) => {
    el.innerHTML = `<div class="skeleton skeleton-chart" aria-hidden="true"></div>`;
  });
}

function showLoadError(error) {
  dom.appStatus.hidden = false;
  dom.appStatus.innerHTML = `
    <div>
      <strong>Gagal memuat berkas data JSON di <code>public/data/</code>.</strong>
      <div style="font-size:0.8125rem;margin-top:4px;">${escapeHtml(error.message || 'Periksa apakah berkas meta.json, cube.json, dan leadtime_bins.json tersedia.')}</div>
    </div>
    <button type="button" class="btn-secondary" id="btn-retry-load">Coba muat ulang</button>
  `;
  const btn = document.getElementById('btn-retry-load');
  if (btn) btn.addEventListener('click', () => bootstrap());
  dom.kpiGrid.innerHTML = '';
  Object.values(dom.panels).forEach((el) => {
    el.innerHTML = '';
  });
}

function renderBanners(meta) {
  const parts = [];
  if (meta.is_mock) {
    parts.push(`
      <div class="banner banner-mock" role="status">
        <div class="banner-inner">
          ${ICON_WARNING}
          <span>DATA CONTOH (MOCK): angka bukan data asli</span>
        </div>
      </div>
    `);
  }
  if (meta.sampled) {
    const scaleText = Number.isInteger(meta.scale) ? String(meta.scale) : formatDec2(meta.scale);
    parts.push(`
      <div class="banner banner-sampled" role="status">
        <div class="banner-inner">
          ${ICON_INFO}
          <span>Berdasarkan sampel; jumlah diskalakan ×${escapeHtml(scaleText)}</span>
        </div>
      </div>
    `);
  }
  dom.bannerStack.innerHTML = parts.join('');
}

function renderHeaderAndFooterMeta(meta) {
  const fromLbl = formatYmLabel(meta.period?.from);
  const toLbl = formatYmLabel(meta.period?.to);
  dom.headerMeta.innerHTML = `
    <span class="meta-chip">Periode: <strong>${escapeHtml(fromLbl)} – ${escapeHtml(toLbl)}</strong></span>
    <span class="meta-chip">Total baris: <strong>${escapeHtml(formatInt(meta.rows_used))}</strong></span>
  `;

  if (Array.isArray(meta.notes) && meta.notes.length > 0) {
    dom.footerNotes.innerHTML = meta.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('');
  } else {
    dom.footerNotes.innerHTML = '';
  }
}

function populateFilters(cube) {
  const hotels = Array.from(new Set(cube.map((r) => r.hotel))).sort();
  const years = Array.from(new Set(cube.map((r) => r.year))).sort((a, b) => a - b);

  // Pill Hotel (dengan titik warna hotel yang konsisten)
  dom.hotelPills.innerHTML =
    `<button type="button" class="pill-btn" data-filter-hotel="ALL" aria-pressed="true">Semua</button>` +
    hotels
      .map(
        (h) => `
        <button type="button" class="pill-btn" data-filter-hotel="${escapeHtml(h)}" aria-pressed="false">
          <span class="pill-dot" style="background:${hotelColor(h)};" aria-hidden="true"></span>
          <span>${escapeHtml(h.replace(' Hotel', ''))}</span>
        </button>`
      )
      .join('');

  dom.hotelPills.querySelectorAll('[data-filter-hotel]').forEach((btn) => {
    btn.addEventListener('click', () => setFilter('hotel', btn.getAttribute('data-filter-hotel')));
  });

  // Pill Tahun
  dom.yearPills.innerHTML =
    `<button type="button" class="pill-btn" data-filter-year="ALL" aria-pressed="true">Semua</button>` +
    years
      .map(
        (y) =>
          `<button type="button" class="pill-btn" data-filter-year="${y}" aria-pressed="false">${y}</button>`
      )
      .join('');

  dom.yearPills.querySelectorAll('[data-filter-year]').forEach((btn) => {
    btn.addEventListener('click', () => setFilter('year', btn.getAttribute('data-filter-year')));
  });

  // Dropdown Segmen (urut berdasarkan volume booking menurun)
  const segTotals = new Map();
  for (const r of cube) {
    segTotals.set(r.segment, (segTotals.get(r.segment) || 0) + r.bookings);
  }
  const segments = Array.from(segTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([seg]) => seg);

  dom.filterSegment.innerHTML =
    `<option value="ALL">Semua segmen (${segments.length})</option>` +
    segments.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
}

function syncFilterControls(activeFilters, kpis) {
  dom.hotelPills.querySelectorAll('[data-filter-hotel]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-filter-hotel') === activeFilters.hotel));
  });
  dom.yearPills.querySelectorAll('[data-filter-year]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-filter-year') === String(activeFilters.year)));
  });

  dom.filterSegment.value = activeFilters.segment;
  dom.btnReset.disabled = !hasActiveFilters();

  const chips = [];
  if (activeFilters.hotel !== 'ALL') {
    chips.push({ key: 'hotel', label: activeFilters.hotel });
  }
  if (activeFilters.year !== 'ALL') {
    chips.push({ key: 'year', label: `Tahun ${activeFilters.year}` });
  }
  if (activeFilters.segment !== 'ALL') {
    chips.push({ key: 'segment', label: activeFilters.segment });
  }

  const chipHtml = chips
    .map(
      (c) =>
        `<button type="button" class="filter-chip-remove" data-clear-key="${c.key}" title="Hapus filter ${escapeHtml(c.label)}">${escapeHtml(c.label)} <span aria-hidden="true">×</span></button>`
    )
    .join('');

  const shareRatio = totalAllBookings > 0 ? kpis.bookingsScaled / totalAllBookings : 0;
  const sharePctWidth = Math.max(0, Math.min(100, shareRatio * 100));

  dom.filterSummary.innerHTML = `
    ${chipHtml}
    <span><strong>${escapeHtml(formatInt(kpis.bookingsScaled))}</strong> booking</span>
    <span class="share-meter" title="Porsi terhadap seluruh data">
      <span class="share-meter-track" aria-hidden="true">
        <span class="share-meter-fill" style="width:${sharePctWidth.toFixed(1)}%;"></span>
      </span>
      <span>${escapeHtml(formatPct(shareRatio))}</span>
    </span>
  `;

  dom.filterSummary.querySelectorAll('[data-clear-key]').forEach((btn) => {
    btn.addEventListener('click', () => setFilter(btn.getAttribute('data-clear-key'), 'ALL'));
  });
}

function renderAll(activeFilters) {
  if (!dataset || !panelInstances) return;
  const { meta, cube, leadtimeBins } = dataset;

  const filteredCube = filterCube(cube, activeFilters);
  const filteredBins = filterLeadtimeBins(leadtimeBins, activeFilters);
  const kpis = computeKPIs(filteredCube, meta);

  syncFilterControls(activeFilters, kpis);

  renderV0KpiCards(dom.kpiGrid, kpis, meta);
  panelInstances.v1.render(filteredCube, meta, activeFilters);
  panelInstances.v2.render(filteredCube, meta, activeFilters);
  panelInstances.v3.render(filteredBins, meta, activeFilters);
  panelInstances.v5.render(filteredCube, meta, activeFilters);
  panelInstances.v6.render(filteredCube, meta, activeFilters);
  panelInstances.v4.render(filteredCube, meta, activeFilters);
  panelInstances.v7.render(filteredCube, meta, activeFilters);
  panelInstances.v11.render(filteredCube, meta, activeFilters);
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat memuat ${url}`);
  }
  return res.json();
}

function bindEvents() {
  dom.filterSegment.addEventListener('change', (e) => setFilter('segment', e.target.value));
  dom.btnReset.addEventListener('click', () => resetFilters());

  subscribeFilters((nextFilters) => {
    renderAll(nextFilters);
  });

  let resizeRaf = null;
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      renderAll(getFilters());
    });
  });
}

async function bootstrap() {
  dom.appStatus.hidden = true;
  renderSkeletons();

  try {
    const base = import.meta.env.BASE_URL || './';
    const [meta, cube, leadtimeBins] = await Promise.all([
      fetchJson(`${base}data/meta.json`),
      fetchJson(`${base}data/cube.json`),
      fetchJson(`${base}data/leadtime_bins.json`),
    ]);

    dataset = { meta, cube, leadtimeBins };
    totalAllBookings = cube.reduce((sum, r) => sum + r.bookings, 0) * (meta.scale ?? 1);

    renderBanners(meta);
    renderHeaderAndFooterMeta(meta);
    populateFilters(cube);

    const commonOpts = {
      onResetFilters: () => resetFilters(),
      onSelectSegment: (seg) => toggleSegmentFilter(seg),
      onSelectHotelYear: (hotel, year) => {
        const cur = getFilters();
        if (cur.hotel === hotel && String(cur.year) === String(year)) {
          setFilter('hotel', 'ALL');
          setFilter('year', 'ALL');
        } else {
          setFilter('hotel', hotel);
          setFilter('year', String(year));
        }
      },
    };

    panelInstances = {
      v1: createV1Panel(dom.panels.v1, commonOpts),
      v2: createV2Panel(dom.panels.v2, commonOpts),
      v3: createV3Panel(dom.panels.v3, commonOpts),
      v4: createV4Panel(dom.panels.v4, commonOpts),
      v5: createV5Panel(dom.panels.v5, commonOpts),
      v6: createV6Panel(dom.panels.v6, commonOpts),
      v7: createV7Panel(dom.panels.v7, commonOpts),
      v11: createV11Panel(dom.panels.v11, commonOpts),
    };

    renderAll(getFilters());
  } catch (err) {
    console.error('[Dashboard BI] Galat pemuatan data:', err);
    showLoadError(err);
  }
}

bindEvents();
bootstrap();

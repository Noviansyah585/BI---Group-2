import { esc, hideTip } from './components/tooltip.js';
import { filterCube, groupTotals, kpiValues, totals } from './data/aggregate.js';
import { loadAll } from './data/loader.js';
import { makeMetrics, METRIC_ORDER } from './data/metrics.js';
import { renderKpi } from './panels/v0Kpi.js';
import { createReviewsPanel } from './panels/v1Reviews.js';
import { createScatterPanel } from './panels/v2Scatter.js';
import { createRankPanel } from './panels/v3Rank.js';
import { createHostPanel } from './panels/v4Hosts.js';
import { createPricePanel } from './panels/v5Price.js';
import { createAvailabilityPanel } from './panels/v6Availability.js';
import { createLicensePanel } from './panels/v7License.js';
import { createCompositionPanel } from './panels/v8Treemap.js';
import {
  getState,
  hasActiveFilters,
  hasCubeFilters,
  initState,
  resetFilters,
  setState,
  subscribe,
  toggleHostSegment,
  toggleNeighbourhood,
} from './state/store.js';
import { fmtDateLong, fmtInt, fmtPct } from './utils/format.js';
import { HOST_LABEL, HOST_ORDER, ROOM_COLOR, ROOM_ORDER } from './utils/palette.js';

const TAB_ORDER = ['t1', 't2', 't3'];

const dom = {
  banners: document.getElementById('banners'),
  facts: document.getElementById('masthead-facts'),
  error: document.getElementById('app-error'),
  pillsRoom: document.getElementById('pills-room'),
  pillsHost: document.getElementById('pills-host'),
  selNb: document.getElementById('sel-nb'),
  selYearFrom: document.getElementById('sel-year-from'),
  selYearTo: document.getElementById('sel-year-to'),
  filterCount: document.getElementById('filter-count'),
  btnReset: document.getElementById('btn-reset'),
  kpi: document.getElementById('kpi'),
  tabButtons: [...document.querySelectorAll('[data-tab]')],
  tabPanels: {
    t1: document.getElementById('tabpanel-t1'),
    t2: document.getElementById('tabpanel-t2'),
    t3: document.getElementById('tabpanel-t3'),
  },
  footerSource: document.getElementById('footer-source'),
  footerNotes: document.getElementById('footer-notes'),
  panels: {
    v1: document.getElementById('panel-v1'),
    v2: document.getElementById('panel-v2'),
    v3: document.getElementById('panel-v3'),
    v4: document.getElementById('panel-v4'),
    v5: document.getElementById('panel-v5'),
    v6: document.getElementById('panel-v6'),
    v7: document.getElementById('panel-v7'),
    v8: document.getElementById('panel-v8'),
  },
};

let app = null;

function showSkeletons() {
  dom.kpi.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton" aria-hidden="true"></div>').join('');
  Object.values(dom.panels).forEach((el) => {
    el.innerHTML = '<div class="skeleton" style="min-height:300px" aria-hidden="true"></div>';
  });
}

function showError(err) {
  dom.error.hidden = false;
  dom.error.innerHTML = `
    <strong>Gagal memuat berkas data di <code>public/data/</code>.</strong>
    <div>${esc(err?.message || 'Periksa apakah seluruh berkas JSON hasil pipeline tersedia.')}</div>
    <button type="button" class="btn" id="btn-retry">Muat ulang</button>
  `;
  const btn = document.getElementById('btn-retry');
  if (btn) btn.addEventListener('click', boot);
  dom.kpi.innerHTML = '';
  Object.values(dom.panels).forEach((el) => (el.innerHTML = ''));
}

function renderChrome(meta) {
  // Banner wajib bila mock === true
  dom.banners.innerHTML = meta.mock
    ? '<div class="banner" role="status"><div class="wrap">DATA CONTOH (MOCK): angka pada tampilan ini bukan data nyata Inside Airbnb Toronto.</div></div>'
    : '';

  const snap = meta.snapshot_dates
    ? `${fmtDateLong(meta.snapshot_dates.from)} – ${fmtDateLong(meta.snapshot_dates.to)}`
    : '—';
  const revSpan = meta.reviews_period
    ? `${meta.reviews_period.from.slice(0, 4)}–${meta.reviews_period.to.slice(0, 4)}`
    : '—';

  dom.facts.innerHTML = `
    <div><dt>Snapshot listing</dt><dd>${esc(snap)}</dd></div>
    <div><dt>Total listing</dt><dd>${esc(fmtInt(meta.source_rows?.listings))}</dd></div>
    <div><dt>Riwayat ulasan</dt><dd>${esc(revSpan)} (${esc(fmtInt(meta.source_rows?.reviews_summary))})</dd></div>
    <div><dt>Mata uang</dt><dd>${esc(meta.currency_label)}</dd></div>
  `;

  dom.footerSource.textContent = `${meta.attribution}. Sumber Kaggle: Vladimir Kondratev (Inside Airbnb Toronto, Sep 2026, CC BY 4.0). Diolah melalui agregasi kubus tanpa kolom pribadi (nama, ID host/reviewer, teks ulasan, URL, koordinat individual, atau nomor lisensi lengkap).`;

  const allNotes = [...(meta.notes || []), ...(meta.cleaning_summary || [])];
  dom.footerNotes.innerHTML = allNotes.map((n) => `<li>${esc(n)}</li>`).join('');
}

function buildFilterControls(data, nbNames, years) {
  const rooms = ROOM_ORDER.filter((rt) => data.cube.some((r) => r.room_type === rt));
  dom.pillsRoom.innerHTML =
    `<button type="button" class="pill" data-room="ALL" aria-pressed="true">Semua</button>` +
    rooms
      .map(
        (rt) =>
          `<button type="button" class="pill" data-room="${esc(rt)}" aria-pressed="false"><i class="pill-dot" style="background:${ROOM_COLOR[rt]}"></i>${esc(rt)}</button>`,
      )
      .join('');

  dom.pillsHost.innerHTML =
    `<button type="button" class="pill" data-host="ALL" aria-pressed="true">Semua</button>` +
    HOST_ORDER.map(
      (hs) => `<button type="button" class="pill" data-host="${esc(hs)}" aria-pressed="false">${esc(HOST_LABEL[hs])}</button>`,
    ).join('');

  dom.selNb.innerHTML =
    `<option value="ALL">Semua wilayah (${nbNames.length})</option>` +
    nbNames.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');

  const yearOpts = years.map((y) => `<option value="${y}">${y}</option>`).join('');
  dom.selYearFrom.innerHTML = yearOpts;
  dom.selYearTo.innerHTML = yearOpts;

  dom.pillsRoom.querySelectorAll('[data-room]').forEach((b) =>
    b.addEventListener('click', () => setState({ roomType: b.dataset.room })),
  );
  dom.pillsHost.querySelectorAll('[data-host]').forEach((b) =>
    b.addEventListener('click', () => setState({ hostSegment: b.dataset.host })),
  );
  dom.selNb.addEventListener('change', (e) => setState({ neighbourhood: e.target.value }));
  dom.selYearFrom.addEventListener('change', (e) => {
    const yf = Number(e.target.value);
    const yt = getState().yearTo ?? years[years.length - 1];
    setState({ tab: 't3', yearFrom: yf, yearTo: Math.max(yf, yt) });
  });
  dom.selYearTo.addEventListener('change', (e) => {
    const yt = Number(e.target.value);
    const yf = getState().yearFrom ?? years[0];
    setState({ tab: 't3', yearFrom: Math.min(yf, yt), yearTo: yt });
  });
  dom.btnReset.addEventListener('click', resetFilters);

  dom.tabButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => setState({ tab: btn.dataset.tab }));
    btn.addEventListener('keydown', (e) => {
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % dom.tabButtons.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + dom.tabButtons.length) % dom.tabButtons.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = dom.tabButtons.length - 1;
      if (nextIdx != null) {
        e.preventDefault();
        const target = dom.tabButtons[nextIdx];
        target.focus();
        setState({ tab: target.dataset.tab });
      }
    });
  });
}

function syncTabs(activeTab) {
  hideTip();
  dom.tabButtons.forEach((btn) => {
    const active = btn.dataset.tab === activeTab;
    btn.setAttribute('aria-selected', String(active));
    btn.setAttribute('tabindex', active ? '0' : '-1');
  });
  for (const id of TAB_ORDER) {
    if (dom.tabPanels[id]) dom.tabPanels[id].hidden = id !== activeTab;
  }
}

function syncFilters(st, nowN, allN, years) {
  dom.pillsRoom.querySelectorAll('[data-room]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.room === st.roomType));
  });
  dom.pillsHost.querySelectorAll('[data-host]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.host === st.hostSegment));
  });
  dom.selNb.value = st.neighbourhood;
  dom.selYearFrom.value = String(st.yearFrom ?? years[0]);
  dom.selYearTo.value = String(st.yearTo ?? years[years.length - 1]);
  dom.btnReset.disabled = !hasActiveFilters(st);

  const share = allN ? fmtPct(nowN / allN) : '—';
  dom.filterCount.innerHTML = `<b>${esc(fmtInt(nowN))}</b> dari ${esc(fmtInt(allN))} listing (${esc(share)})`;
}

function renderAll(st) {
  if (!app) return;
  const { data, allKpi, years, panels } = app;
  const binW = data.meta.parameters.PRICE_BIN_WIDTH;

  const cubeFiltered = filterCube(data.cube, st);
  const nowKpi = kpiValues(totals(cubeFiltered), binW);
  syncFilters(st, nowKpi.n, allKpi.n, years);
  syncTabs(st.tab);

  renderKpi(dom.kpi, {
    now: nowKpi,
    all: allKpi,
    filtered: hasCubeFilters(st),
    meta: data.meta,
  });

  // Hanya merender panel pada tab aktif agar ukuran SVG terbaca presisi (tidak clientWidth === 0) dan respons filter lebih cepat.
  if (st.tab === 't1') {
    const nbAgg = groupTotals(filterCube(data.cube, st, ['neighbourhood']), (r) => r.neighbourhood);
    panels.v2.render({ st, nbAgg });
    panels.v3.render({ st, nbAgg });
    const hostRows = filterCube(data.cube, st, ['hostSegment']);
    panels.v4.render({ st, rows: hostRows });
  } else if (st.tab === 't2') {
    panels.v7.render({ st });
    panels.v8.render({ st });
  } else if (st.tab === 't3') {
    panels.v1.render({ st });
    panels.v5.render({ st, rows: cubeFiltered });
    panels.v6.render({ st });
  }
}

let eventsBound = false;

async function boot() {
  dom.error.hidden = true;
  showSkeletons();

  try {
    const data = await loadAll();
    const binW = data.meta.parameters.PRICE_BIN_WIDTH;
    const allKpi = kpiValues(totals(data.cube), binW);
    const years = [...new Set(data.monthly.map((r) => r.year))].sort((a, b) => a - b);
    const nbNames = [...new Set(data.cube.map((r) => r.neighbourhood))].sort((a, b) => a.localeCompare(b, 'id'));
    const nbSet = new Set(nbNames);
    const roomSet = new Set(ROOM_ORDER);
    const hostSet = new Set(HOST_ORDER);

    initState((s) => {
      const yf = s.yearFrom != null && years.includes(s.yearFrom) ? s.yearFrom : null;
      const yt = s.yearTo != null && years.includes(s.yearTo) ? s.yearTo : null;
      return {
        tab: TAB_ORDER.includes(s.tab) ? s.tab : 't1',
        roomType: roomSet.has(s.roomType) ? s.roomType : 'ALL',
        hostSegment: hostSet.has(s.hostSegment) ? s.hostSegment : 'ALL',
        neighbourhood: nbSet.has(s.neighbourhood) ? s.neighbourhood : 'ALL',
        yearFrom: yf && yt && yf > yt ? yt : yf,
        yearTo: yf && yt && yt < yf ? yf : yt,
        metric: METRIC_ORDER.includes(s.metric) ? s.metric : 'k1',
      };
    });

    renderChrome(data.meta);
    buildFilterControls(data, nbNames, years);

    const metrics = makeMetrics(data.meta.parameters, data.meta.currency_label);
    const actions = {
      setMetric: (metric) => setState({ metric }),
      pickNeighbourhood: toggleNeighbourhood,
      pickHostSegment: toggleHostSegment,
      reset: resetFilters,
    };

    const panels = {
      v1: createReviewsPanel(dom.panels.v1, { meta: data.meta, monthly: data.monthly, actions }),
      v2: createScatterPanel(dom.panels.v2, { metrics, meta: data.meta, nbNames, actions }),
      v3: createRankPanel(dom.panels.v3, { metrics, meta: data.meta, nbNames, actions }),
      v4: createHostPanel(dom.panels.v4, { meta: data.meta, actions }),
      v5: createPricePanel(dom.panels.v5, { meta: data.meta, actions }),
      v6: createAvailabilityPanel(dom.panels.v6, { meta: data.meta, availability: data.availability, actions }),
      v7: createLicensePanel(dom.panels.v7, { meta: data.meta, license: data.license, actions }),
      v8: createCompositionPanel(dom.panels.v8, { meta: data.meta, property: data.property, actions }),
    };

    app = { data, allKpi, years, panels };

    if (!eventsBound) {
      eventsBound = true;
      subscribe(renderAll);
      let raf = null;
      let lastW = window.innerWidth;
      window.addEventListener('resize', () => {
        if (window.innerWidth === lastW) return;
        lastW = window.innerWidth;
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => renderAll(getState()));
      });
    }

    renderAll(getState());
  } catch (err) {
    console.error('[Dashboard BI Toronto] Galat pemuatan data:', err);
    showError(err);
  }
}

boot();

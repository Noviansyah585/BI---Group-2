import * as d3 from 'd3';
import { initPanelChrome, renderDataTable, renderEmptyState } from '../components/panelChrome.js';
import { buildTooltipHtml, hideTooltip, moveTooltip, showTooltip } from '../components/tooltip.js';
import {
  formatInt,
  formatPct,
  formatYmLabel,
  formatYmShort,
  MONTH_LONG,
  MONTH_SHORT,
} from '../utils/format.js';
import { COLORS, hotelColor } from '../utils/palette.js';

const SMALL_SAMPLE_THRESHOLD = 30;

export function createV1Panel(panelEl, { onResetFilters }) {
  let mode = 'timeline'; // 'timeline' | 'stacked-year'
  let lastArgs = null;

  const controlsHtml = `
    <div class="segmented-control" role="group" aria-label="Mode tampilan tren V1">
      <button type="button" data-mode="timeline" aria-pressed="true">Per hotel (ym)</button>
      <button type="button" data-mode="stacked-year" aria-pressed="false">Tumpuk tahun</button>
    </div>
  `;

  const chrome = initPanelChrome(panelEl, {
    id: 'v1',
    title: 'Tren Cancellation Rate Bulanan',
    subtitle: 'Satuan: persen (%) · Garis per hotel sepanjang 2015-07 sampai 2017-08',
    note: 'Sumber: cube.json. Titik berongga menandakan sampel kecil (< 30 booking). Pola dalam data historis 2015–2017.',
    controlsHtml,
  });

  const modeBtns = panelEl.querySelectorAll('[data-mode]');
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-mode');
      if (next === mode) return;
      mode = next;
      modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)));
      if (lastArgs) render(...lastArgs);
    });
  });

  function render(filteredRows, meta, activeFilters) {
    lastArgs = [filteredRows, meta, activeFilters];
    const scale = meta?.scale ?? 1;

    if (!filteredRows.length) {
      chrome.legendEl.innerHTML = '';
      renderEmptyState(
        chrome.chartEl,
        'Tidak ada data tren bulanan untuk kombinasi filter aktif.',
        onResetFilters
      );
      renderDataTable(chrome.tableEl, 'Data V1', [], []);
      return;
    }

    if (mode === 'timeline') {
      chrome.subtitleEl.textContent =
        'Satuan: persen (%) · Garis per hotel berdasarkan bulan kedatangan (ym)';
      renderTimeline(filteredRows, scale);
    } else {
      chrome.subtitleEl.textContent =
        'Satuan: persen (%) · Perbandingan bulan kalender lintas tahun (2015: Jul–Des · 2017: Jan–Agu)';
      renderStackedYear(filteredRows, scale);
    }
  }

  function renderTimeline(rows, scale) {
    const allYms = Array.from(new Set(rows.map((r) => r.ym))).sort();
    const hotels = Array.from(new Set(rows.map((r) => r.hotel))).sort();

    // Agregasi per (hotel, ym)
    const series = hotels.map((hotel) => {
      const byYm = new Map();
      for (const r of rows) {
        if (r.hotel !== hotel) continue;
        const cur = byYm.get(r.ym) || { hotel, ym: r.ym, bookings: 0, canceled: 0 };
        cur.bookings += r.bookings;
        cur.canceled += r.canceled;
        byYm.set(r.ym, cur);
      }
      const points = Array.from(byYm.values())
        .sort((a, b) => a.ym.localeCompare(b.ym))
        .map((p) => ({
          ...p,
          rate: p.bookings > 0 ? p.canceled / p.bookings : 0,
          smallSample: p.bookings < SMALL_SAMPLE_THRESHOLD,
        }));
      return { key: hotel, color: hotelColor(hotel), dash: null, points };
    });

    const hasSmall = series.some((s) => s.points.some((p) => p.smallSample));
    renderLegend(series, hasSmall);

    drawLineChart({
      xDomain: allYms,
      xTickFormat: (ym, i, arr) => {
        if (arr.length <= 12) return formatYmShort(ym);
        return i % 3 === 0 || i === arr.length - 1 ? formatYmShort(ym) : '';
      },
      xAccessor: (p) => p.ym,
      series,
      scale,
      ariaLabel: 'Grafik garis Cancellation Rate bulanan per hotel',
      tooltipTitle: (s, p) => `${s.key} · ${formatYmLabel(p.ym)}`,
    });

    const tableRows = series.flatMap((s) =>
      s.points.map((p) => ({
        seri: s.key,
        periode: p.ym,
        rate: formatPct(p.rate),
        bookings: formatInt(p.bookings * scale),
        canceled: formatInt(p.canceled * scale),
        catatan: p.smallSample ? 'Sampel kecil (< 30)' : '',
      }))
    );
    renderDataTable(
      chrome.tableEl,
      'Cancellation Rate bulanan per hotel',
      [
        { key: 'seri', label: 'Hotel' },
        { key: 'periode', label: 'Bulan (ym)' },
        { key: 'rate', label: 'Cancellation Rate', numeric: true },
        { key: 'bookings', label: 'Booking', numeric: true },
        { key: 'canceled', label: 'Batal', numeric: true },
        { key: 'catatan', label: 'Catatan' },
      ],
      tableRows
    );
  }

  function renderStackedYear(rows, scale) {
    const years = Array.from(new Set(rows.map((r) => r.year))).sort((a, b) => a - b);
    const months = d3.range(1, 13);

    const series = years.map((yr) => {
      const byMonth = new Map();
      for (const r of rows) {
        if (r.year !== yr) continue;
        const cur = byMonth.get(r.month) || { year: yr, month: r.month, bookings: 0, canceled: 0 };
        cur.bookings += r.bookings;
        cur.canceled += r.canceled;
        byMonth.set(r.month, cur);
      }
      const points = Array.from(byMonth.values())
        .sort((a, b) => a.month - b.month)
        .map((p) => ({
          ...p,
          rate: p.bookings > 0 ? p.canceled / p.bookings : 0,
          smallSample: p.bookings < SMALL_SAMPLE_THRESHOLD,
        }));
      const style = COLORS.years[yr] || { color: '#48505B', dash: null };
      return { key: String(yr), color: style.color, dash: style.dash, points };
    });

    const hasSmall = series.some((s) => s.points.some((p) => p.smallSample));
    renderLegend(series, hasSmall);

    drawLineChart({
      xDomain: months,
      xTickFormat: (m) => MONTH_SHORT[m - 1],
      xAccessor: (p) => p.month,
      series,
      scale,
      ariaLabel: 'Grafik garis Cancellation Rate per bulan kalender ditumpuk menurut tahun',
      tooltipTitle: (s, p) => `${MONTH_LONG[p.month - 1]} ${s.key}`,
    });

    const tableRows = series.flatMap((s) =>
      s.points.map((p) => ({
        seri: s.key,
        periode: MONTH_LONG[p.month - 1],
        rate: formatPct(p.rate),
        bookings: formatInt(p.bookings * scale),
        canceled: formatInt(p.canceled * scale),
        catatan: p.smallSample ? 'Sampel kecil (< 30)' : '',
      }))
    );
    renderDataTable(
      chrome.tableEl,
      'Cancellation Rate bulanan (tumpuk tahun)',
      [
        { key: 'seri', label: 'Tahun' },
        { key: 'periode', label: 'Bulan' },
        { key: 'rate', label: 'Cancellation Rate', numeric: true },
        { key: 'bookings', label: 'Booking', numeric: true },
        { key: 'canceled', label: 'Batal', numeric: true },
        { key: 'catatan', label: 'Catatan' },
      ],
      tableRows
    );
  }

  function renderLegend(series, hasSmall) {
    const items = series
      .map(
        (s) => `
        <span class="legend-item">
          <span class="legend-line ${s.dash ? 'dashed' : ''}" style="color:${s.color};" aria-hidden="true"></span>
          <span>${s.key}</span>
        </span>
      `
      )
      .join('');
    const smallItem = hasSmall
      ? `<span class="legend-item"><span class="legend-hollow" aria-hidden="true"></span><span>Sampel kecil (&lt; 30 booking)</span></span>`
      : '';
    chrome.legendEl.innerHTML = items + smallItem;
  }

  function drawLineChart({ xDomain, xTickFormat, xAccessor, series, scale, ariaLabel, tooltipTitle }) {
    chrome.chartEl.innerHTML = '';
    const width = Math.max(320, chrome.chartEl.clientWidth || 640);
    const height = 290;
    const margin = { top: 14, right: 62, bottom: 38, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3
      .select(chrome.chartEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr('aria-label', ariaLabel);

    svg.append('title').text('Tren Cancellation Rate Bulanan');
    svg.append('desc').text(ariaLabel);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scalePoint().domain(xDomain).range([0, innerW]).padding(0.3);
    const maxRate = d3.max(series.flatMap((s) => s.points.map((p) => p.rate))) || 0.6;
    const yMax = Math.min(1, Math.max(0.5, Math.ceil(maxRate * 10) / 10 + 0.05));
    const y = d3.scaleLinear().domain([0, yMax]).range([innerH, 0]).nice();

    // Grid horizontal
    g.append('g')
      .attr('class', 'grid-lines')
      .call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat(''));

    // Sumbu
    const xAxis = d3
      .axisBottom(x)
      .tickSizeOuter(0)
      .tickFormat((d, i) => xTickFormat(d, i, xDomain));

    g.append('g')
      .attr('class', 'axis')
      .attr('transform', `translate(0,${innerH})`)
      .call(xAxis);

    g.append('g')
      .attr('class', 'axis')
      .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${Math.round(d * 100)}%`));

    // Garis crosshair vertikal saat hover/fokus titik
    const crosshair = g
      .append('line')
      .attr('class', 'crosshair-line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .style('opacity', 0);

    // Garis seri + label langsung di ujung garis
    const lineGen = d3
      .line()
      .x((d) => x(xAccessor(d)))
      .y((d) => y(d.rate));

    const endLabels = [];
    for (const s of series) {
      g.append('path')
        .datum(s.points)
        .attr('fill', 'none')
        .attr('stroke', s.color)
        .attr('stroke-width', 2.4)
        .attr('stroke-dasharray', s.dash || null)
        .attr('d', lineGen);

      if (s.points.length > 0) {
        const lastPt = s.points[s.points.length - 1];
        endLabels.push({
          text: s.key.replace(' Hotel', ''),
          color: s.color,
          x: x(xAccessor(lastPt)) + 8,
          y: y(lastPt.rate),
        });
      }

      // Titik interaktif (berongga bila bookings < 30)
      g.selectAll(null)
        .data(s.points)
        .join('circle')
        .attr('class', 'chart-interactive')
        .attr('tabindex', 0)
        .attr('role', 'graphics-symbol')
        .attr('aria-label', (p) => {
          const base = `${tooltipTitle(s, p)}: Cancellation Rate ${formatPct(p.rate)}, ${formatInt(p.bookings * scale)} booking`;
          return p.smallSample ? `${base} (sampel kecil)` : base;
        })
        .attr('cx', (p) => x(xAccessor(p)))
        .attr('cy', (p) => y(p.rate))
        .attr('r', (p) => (p.smallSample ? 4.8 : 3.8))
        .attr('fill', (p) => (p.smallSample ? '#FDFCF9' : s.color))
        .attr('stroke', (p) => (p.smallSample ? s.color : '#FDFCF9'))
        .attr('stroke-width', (p) => (p.smallSample ? 2.2 : 1.5))
        .on('mouseenter', function (event, p) {
          d3.select(this).attr('r', 6.5);
          crosshair.attr('x1', x(xAccessor(p))).attr('x2', x(xAccessor(p))).style('opacity', 1);
          showPointTooltip(s, p, event);
        })
        .on('mousemove', (event) => moveTooltip(event))
        .on('mouseleave', function (event, p) {
          d3.select(this).attr('r', p.smallSample ? 4.8 : 3.8);
          crosshair.style('opacity', 0);
          hideTooltip();
        })
        .on('focus', function (event, p) {
          d3.select(this).attr('r', 6.5);
          crosshair.attr('x1', x(xAccessor(p))).attr('x2', x(xAccessor(p))).style('opacity', 1);
          showPointTooltip(s, p, this);
        })
        .on('blur', function (event, p) {
          d3.select(this).attr('r', p.smallSample ? 4.8 : 3.8);
          crosshair.style('opacity', 0);
          hideTooltip();
        });
    }

    // Hindari tabrakan label ujung garis bila berdekatan
    endLabels.sort((a, b) => a.y - b.y);
    for (let i = 1; i < endLabels.length; i++) {
      if (endLabels[i].y - endLabels[i - 1].y < 14) {
        endLabels[i].y = endLabels[i - 1].y + 14;
      }
    }
    g.selectAll('text.end-label')
      .data(endLabels)
      .join('text')
      .attr('class', 'end-label')
      .attr('x', (d) => d.x)
      .attr('y', (d) => Math.max(10, Math.min(innerH - 4, d.y)))
      .attr('dy', '0.35em')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .attr('fill', (d) => d.color)
      .text((d) => d.text);

    function showPointTooltip(s, p, target) {
      const html = buildTooltipHtml(
        tooltipTitle(s, p),
        [
          ['Cancellation Rate', formatPct(p.rate)],
          ['Jumlah booking', formatInt(p.bookings * scale)],
          ['Booking batal', formatInt(p.canceled * scale)],
        ],
        p.smallSample ? 'Sampel kecil (< 30 booking); persentase lebih rentan berfluktuasi.' : null
      );
      showTooltip(html, target);
    }
  }

  return { render };
}

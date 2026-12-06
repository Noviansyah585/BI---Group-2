import * as d3 from 'd3';
import { initPanelChrome, renderDataTable, renderEmptyState } from '../components/panelChrome.js';
import { buildTooltipHtml, hideTooltip, moveTooltip, showTooltip } from '../components/tooltip.js';
import { formatInt, formatPct } from '../utils/format.js';
import { COLORS, makeCancelRateColorScale, transitionMs } from '../utils/palette.js';

export function createV2Panel(panelEl, { onSelectSegment, onResetFilters }) {
  let dimension = 'segment'; // 'segment' | 'channel'
  let lastArgs = null;

  const controlsHtml = `
    <div class="segmented-control" role="group" aria-label="Dimensi perbandingan V2">
      <button type="button" data-dim="segment" aria-pressed="true">Segmen pasar</button>
      <button type="button" data-dim="channel" aria-pressed="false">Saluran distribusi</button>
    </div>
  `;

  const chrome = initPanelChrome(panelEl, {
    id: 'v2',
    title: 'Cancellation Rate per Segmen Pasar',
    subtitle: 'Satuan: persen (%) · Klik batang segmen untuk memfilter (klik lagi untuk reset)',
    note: 'Sumber: cube.json. Label jumlah booking ditampilkan agar persentase dari sampel kecil tidak menyesatkan.',
    controlsHtml,
  });

  const dimBtns = panelEl.querySelectorAll('[data-dim]');
  dimBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-dim');
      if (next === dimension) return;
      dimension = next;
      dimBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-dim') === dimension)));
      if (lastArgs) render(...lastArgs);
    });
  });

  function render(filteredRows, meta, activeFilters) {
    lastArgs = [filteredRows, meta, activeFilters];
    const scale = meta?.scale ?? 1;
    const isSegmentMode = dimension === 'segment';

    panelEl.querySelector('.panel-title').textContent = isSegmentMode
      ? 'Cancellation Rate per Segmen Pasar'
      : 'Cancellation Rate per Saluran Distribusi';

    chrome.subtitleEl.textContent = isSegmentMode
      ? activeFilters.segment !== 'ALL'
        ? `Filter segmen aktif: ${activeFilters.segment} · Klik batang untuk mereset filter segmen`
        : 'Satuan: persen (%) · Urut menurun · Klik batang untuk menyetel filter segmen'
      : 'Satuan: persen (%) · Urut menurun berdasarkan saluran distribusi pada filter aktif';

    if (!filteredRows.length) {
      chrome.legendEl.innerHTML = '';
      renderEmptyState(
        chrome.chartEl,
        'Tidak ada data segmen atau saluran untuk kombinasi filter aktif.',
        onResetFilters
      );
      renderDataTable(chrome.tableEl, 'Data V2', [], []);
      return;
    }

    const grouped = new Map();
    for (const r of filteredRows) {
      const key = isSegmentMode ? r.segment : r.channel;
      const cur = grouped.get(key) || { name: key, bookings: 0, canceled: 0 };
      cur.bookings += r.bookings;
      cur.canceled += r.canceled;
      grouped.set(key, cur);
    }

    const items = Array.from(grouped.values())
      .map((d) => ({
        ...d,
        rate: d.bookings > 0 ? d.canceled / d.bookings : 0,
        bookingsScaled: d.bookings * scale,
        canceledScaled: d.canceled * scale,
      }))
      .sort((a, b) => d3.descending(a.rate, b.rate) || d3.descending(a.bookings, b.bookings));

    const maxRate = d3.max(items, (d) => d.rate) || 0.6;
    const rateColor = makeCancelRateColorScale(Math.max(0.65, maxRate));

    chrome.legendEl.innerHTML = `
      <span class="legend-item">
        <span class="legend-swatch" style="background:${COLORS.canceled};" aria-hidden="true"></span>
        <span>Intensitas warna mengikuti tingkat Cancellation Rate</span>
      </span>
    `;

    drawBars(items, rateColor, isSegmentMode, activeFilters.segment);

    renderDataTable(
      chrome.tableEl,
      isSegmentMode ? 'Cancellation Rate per Segmen Pasar' : 'Cancellation Rate per Saluran Distribusi',
      [
        { key: 'name', label: isSegmentMode ? 'Segmen' : 'Saluran' },
        { key: 'rateFmt', label: 'Cancellation Rate', numeric: true },
        { key: 'bookingsFmt', label: 'Booking', numeric: true },
        { key: 'canceledFmt', label: 'Batal', numeric: true },
      ],
      items.map((d) => ({
        name: d.name,
        rateFmt: formatPct(d.rate),
        bookingsFmt: formatInt(d.bookingsScaled),
        canceledFmt: formatInt(d.canceledScaled),
      }))
    );
  }

  function drawBars(items, rateColor, isSegmentMode, activeSegment) {
    chrome.chartEl.innerHTML = '';
    const width = Math.max(300, chrome.chartEl.clientWidth || 480);
    const barH = 28;
    const margin = { top: 8, right: 128, bottom: 32, left: 108 };
    const innerH = Math.max(190, items.length * (barH + 8));
    const height = innerH + margin.top + margin.bottom;
    const innerW = Math.max(110, width - margin.left - margin.right);

    const svg = d3
      .select(chrome.chartEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr(
        'aria-label',
        isSegmentMode
          ? 'Grafik batang horizontal Cancellation Rate per segmen pasar'
          : 'Grafik batang horizontal Cancellation Rate per saluran distribusi'
      );

    svg.append('title').text(isSegmentMode ? 'Cancellation Rate per Segmen Pasar' : 'Cancellation Rate per Saluran Distribusi');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const maxRate = d3.max(items, (d) => d.rate) || 0.6;
    const xMax = Math.min(1, Math.max(0.5, Math.ceil(maxRate * 10) / 10 + 0.05));
    const x = d3.scaleLinear().domain([0, xMax]).range([0, innerW]).nice();
    const y = d3
      .scaleBand()
      .domain(items.map((d) => d.name))
      .range([0, innerH])
      .padding(0.24);

    // Grid vertikal
    g.append('g')
      .attr('class', 'grid-lines')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(4).tickSize(-innerH).tickFormat(''));

    // Sumbu
    g.append('g')
      .attr('class', 'axis')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(4).tickFormat((d) => `${Math.round(d * 100)}%`));

    g.append('g').attr('class', 'axis').call(d3.axisLeft(y).tickSize(0).tickPadding(8));

    // Jalur latar halus agar proporsi batang terbaca langsung
    g.selectAll('rect.v2-track')
      .data(items)
      .join('rect')
      .attr('class', 'v2-track')
      .attr('x', 0)
      .attr('y', (d) => y(d.name))
      .attr('width', innerW)
      .attr('height', y.bandwidth())
      .attr('rx', 3)
      .attr('fill', '#F3EFE6');

    // Batang dengan transisi halus (menghormati prefers-reduced-motion)
    const bars = g
      .selectAll('rect.v2-bar')
      .data(items)
      .join('rect')
      .attr('class', (d) =>
        `v2-bar chart-interactive${isSegmentMode && activeSegment === d.name ? ' bar-active' : ''}`
      )
      .attr('tabindex', 0)
      .attr('role', isSegmentMode ? 'button' : 'graphics-symbol')
      .attr('aria-pressed', isSegmentMode ? (d) => String(activeSegment === d.name) : null)
      .attr(
        'aria-label',
        (d) =>
          `${d.name}: Cancellation Rate ${formatPct(d.rate)}, ${formatInt(d.bookingsScaled)} booking${
            isSegmentMode ? '. Tekan Enter untuk filter segmen.' : ''
          }`
      )
      .attr('x', 0)
      .attr('y', (d) => y(d.name))
      .attr('width', 0)
      .attr('height', y.bandwidth())
      .attr('rx', 3)
      .attr('fill', (d) => rateColor(d.rate));

    bars
      .transition()
      .duration(transitionMs(260))
      .ease(d3.easeCubicOut)
      .attr('width', (d) => Math.max(2, x(d.rate)));

    bars
      .on('mouseenter', function (event, d) {
        d3.select(this).attr('opacity', 0.86);
        showBarTooltip(d, event);
      })
      .on('mousemove', (event) => moveTooltip(event))
      .on('mouseleave', function () {
        d3.select(this).attr('opacity', 1);
        hideTooltip();
      })
      .on('focus', function (event, d) {
        d3.select(this).attr('opacity', 0.86);
        showBarTooltip(d, this);
      })
      .on('blur', function () {
        d3.select(this).attr('opacity', 1);
        hideTooltip();
      })
      .on('click', (event, d) => {
        if (isSegmentMode) {
          hideTooltip();
          onSelectSegment(d.name);
        }
      })
      .on('keydown', (event, d) => {
        if (isSegmentMode && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          hideTooltip();
          onSelectSegment(d.name);
        }
      });

    // Label persen + jumlah booking di samping tiap batang
    g.selectAll('text.bar-label')
      .data(items)
      .join('text')
      .attr('class', 'bar-label')
      .attr('x', (d) => x(d.rate) + 6)
      .attr('y', (d) => y(d.name) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('font-size', '11px')
      .attr('fill', COLORS.inkPrimary)
      .text((d) => `${formatPct(d.rate)} (n=${formatInt(d.bookingsScaled)})`);

    function showBarTooltip(d, target) {
      const note = isSegmentMode
        ? activeSegment === d.name
          ? 'Klik batang ini untuk mereset filter segmen.'
          : 'Klik batang untuk memfilter seluruh dashboard ke segmen ini.'
        : null;
      const html = buildTooltipHtml(
        d.name,
        [
          ['Cancellation Rate', formatPct(d.rate)],
          ['Jumlah booking', formatInt(d.bookingsScaled)],
          ['Booking batal', formatInt(d.canceledScaled)],
        ],
        note
      );
      showTooltip(html, target);
    }
  }

  return { render };
}

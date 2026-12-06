import * as d3 from 'd3';
import { initPanelChrome, renderDataTable, renderEmptyState } from '../components/panelChrome.js';
import { buildTooltipHtml, hideTooltip, moveTooltip, showTooltip } from '../components/tooltip.js';
import {
  formatCompactNumber,
  formatInt,
  formatPct,
  formatYmLabel,
  formatYmShort,
} from '../utils/format.js';
import { COLORS } from '../utils/palette.js';

export function createV6Panel(panelEl, { onResetFilters }) {
  let chartMode = 'stacked'; // 'stacked' | 'lines'
  let lastArgs = null;

  const controlsHtml = `
    <div class="segmented-control" role="group" aria-label="Mode tampilan pendapatan V6">
      <button type="button" data-v6mode="stacked" aria-pressed="true">Area bertumpuk</button>
      <button type="button" data-v6mode="lines" aria-pressed="false">Dua garis</button>
    </div>
  `;

  const chrome = initPanelChrome(panelEl, {
    id: 'v6',
    title: 'Realized Revenue vs Pendapatan Hilang per Bulan',
    subtitle: 'Satuan: satuan mata uang dataset · Cakupan parsial: 2015 hanya Jul–Des dan 2017 hanya Jan–Agu',
    note: 'Sumber: cube.json. Catatan cakupan: 2015 hanya Jul–Des dan 2017 hanya Jan–Agu. Nilai uang dalam satuan mata uang dataset.',
    controlsHtml,
  });

  chrome.legendEl.innerHTML = `
    <span class="legend-item"><span class="legend-swatch" style="background:${COLORS.checkOut};"></span><span>Realized Revenue (Check-Out)</span></span>
    <span class="legend-item"><span class="legend-swatch" style="background:${COLORS.canceled};"></span><span>Pendapatan Hilang (Batal)</span></span>
  `;

  const modeBtns = panelEl.querySelectorAll('[data-v6mode]');
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-v6mode');
      if (next === chartMode) return;
      chartMode = next;
      modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-v6mode') === chartMode)));
      if (lastArgs) render(...lastArgs);
    });
  });

  function render(filteredRows, meta) {
    lastArgs = [filteredRows, meta];
    const scale = meta?.scale ?? 1;

    if (!filteredRows.length) {
      renderEmptyState(
        chrome.chartEl,
        'Tidak ada data pendapatan bulanan untuk kombinasi filter aktif.',
        onResetFilters
      );
      renderDataTable(chrome.tableEl, 'Data V6', [], []);
      return;
    }

    const byYm = new Map();
    for (const r of filteredRows) {
      const cur = byYm.get(r.ym) || { ym: r.ym, realized: 0, lost: 0 };
      cur.realized += r.rev_realized;
      cur.lost += r.rev_lost;
      byYm.set(r.ym, cur);
    }

    const data = Array.from(byYm.values())
      .sort((a, b) => a.ym.localeCompare(b.ym))
      .map((d) => {
        const realized = d.realized * scale;
        const lost = d.lost * scale;
        const potential = realized + lost;
        return {
          ym: d.ym,
          realized,
          lost,
          potential,
          lostShare: potential > 0 ? lost / potential : 0,
        };
      });

    drawChart(data);

    renderDataTable(
      chrome.tableEl,
      'Realized Revenue vs Pendapatan Hilang per Bulan (satuan mata uang dataset)',
      [
        { key: 'ym', label: 'Bulan (ym)' },
        { key: 'realizedFmt', label: 'Realized Revenue', numeric: true },
        { key: 'lostFmt', label: 'Pendapatan Hilang', numeric: true },
        { key: 'potentialFmt', label: 'Total Potensi', numeric: true },
        { key: 'lostShareFmt', label: 'Porsi Hilang', numeric: true },
      ],
      data.map((d) => ({
        ym: d.ym,
        realizedFmt: formatInt(d.realized),
        lostFmt: formatInt(d.lost),
        potentialFmt: formatInt(d.potential),
        lostShareFmt: formatPct(d.lostShare),
      }))
    );
  }

  function drawChart(data) {
    chrome.chartEl.innerHTML = '';
    const width = Math.max(320, chrome.chartEl.clientWidth || 1000);
    const height = 290;
    const margin = { top: 24, right: 24, bottom: 38, left: 66 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3
      .select(chrome.chartEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr('aria-label', 'Grafik Realized Revenue dibanding Pendapatan Hilang per bulan kedatangan');

    svg.append('title').text('Realized Revenue vs Pendapatan Hilang per Bulan');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scalePoint().domain(data.map((d) => d.ym)).range([0, innerW]).padding(0.2);
    const maxY =
      chartMode === 'stacked'
        ? d3.max(data, (d) => d.potential) || 1
        : d3.max(data, (d) => Math.max(d.realized, d.lost)) || 1;
    const y = d3.scaleLinear().domain([0, maxY * 1.12]).range([innerH, 0]).nice();

    g.append('g')
      .attr('class', 'grid-lines')
      .call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat(''));

    const xAxis = d3
      .axisBottom(x)
      .tickSizeOuter(0)
      .tickFormat((ym, i) => {
        if (data.length <= 12) return formatYmShort(ym);
        return i % 2 === 0 || i === data.length - 1 ? formatYmShort(ym) : '';
      });

    g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerH})`).call(xAxis);
    g.append('g')
      .attr('class', 'axis')
      .call(d3.axisLeft(y).ticks(5).tickFormat((d) => formatCompactNumber(d)));

    // Anotasi eksplisit cakupan parsial 2015 & 2017 di dalam grafik
    g.append('text')
      .attr('x', innerW)
      .attr('y', -8)
      .attr('text-anchor', 'end')
      .attr('font-size', '11px')
      .attr('fill', COLORS.inkSecondary)
      .text('Catatan cakupan: 2015 hanya Jul–Des · 2017 hanya Jan–Agu');

    if (chartMode === 'stacked') {
      const stack = d3.stack().keys(['realized', 'lost']);
      const layers = stack(data);
      const area = d3
        .area()
        .x((d) => x(d.data.ym))
        .y0((d) => y(d[0]))
        .y1((d) => y(d[1]));

      const colorMap = { realized: COLORS.checkOut, lost: COLORS.canceled };
      for (const layer of layers) {
        g.append('path')
          .datum(layer)
          .attr('fill', colorMap[layer.key])
          .attr('fill-opacity', 0.28)
          .attr('stroke', colorMap[layer.key])
          .attr('stroke-width', 2)
          .attr('d', area);
      }
    } else {
      const lineRealized = d3
        .line()
        .x((d) => x(d.ym))
        .y((d) => y(d.realized));
      const lineLost = d3
        .line()
        .x((d) => x(d.ym))
        .y((d) => y(d.lost));

      g.append('path')
        .datum(data)
        .attr('fill', 'none')
        .attr('stroke', COLORS.checkOut)
        .attr('stroke-width', 2.4)
        .attr('d', lineRealized);

      g.append('path')
        .datum(data)
        .attr('fill', 'none')
        .attr('stroke', COLORS.canceled)
        .attr('stroke-width', 2.4)
        .attr('d', lineLost);
    }

    // Crosshair vertikal + titik ganda saat menelusuri bulan
    const crosshair = g
      .append('line')
      .attr('class', 'crosshair-line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .style('opacity', 0);

    const focusRealized = g
      .append('circle')
      .attr('r', 5.5)
      .attr('fill', COLORS.checkOut)
      .attr('stroke', '#FDFCF9')
      .attr('stroke-width', 2)
      .style('opacity', 0)
      .attr('pointer-events', 'none');

    // Titik interaktif per bulan (dapat difokus keyboard)
    const dotY = (d) => (chartMode === 'stacked' ? y(d.potential) : y(Math.max(d.realized, d.lost)));

    g.selectAll('circle.v6-pt')
      .data(data)
      .join('circle')
      .attr('class', 'v6-pt chart-interactive')
      .attr('tabindex', 0)
      .attr('role', 'graphics-symbol')
      .attr(
        'aria-label',
        (d) =>
          `${formatYmLabel(d.ym)}: Realized Revenue ${formatInt(d.realized)}, Pendapatan Hilang ${formatInt(
            d.lost
          )} satuan mata uang dataset`
      )
      .attr('cx', (d) => x(d.ym))
      .attr('cy', dotY)
      .attr('r', 4.2)
      .attr('fill', COLORS.canceled)
      .attr('stroke', '#FDFCF9')
      .attr('stroke-width', 1.5)
      .on('mouseenter', function (event, d) {
        d3.select(this).attr('r', 6.2);
        crosshair.attr('x1', x(d.ym)).attr('x2', x(d.ym)).style('opacity', 1);
        focusRealized.attr('cx', x(d.ym)).attr('cy', y(d.realized)).style('opacity', 1);
        showRevTooltip(d, event);
      })
      .on('mousemove', (event) => moveTooltip(event))
      .on('mouseleave', function () {
        d3.select(this).attr('r', 4.2);
        crosshair.style('opacity', 0);
        focusRealized.style('opacity', 0);
        hideTooltip();
      })
      .on('focus', function (event, d) {
        d3.select(this).attr('r', 6.2);
        crosshair.attr('x1', x(d.ym)).attr('x2', x(d.ym)).style('opacity', 1);
        focusRealized.attr('cx', x(d.ym)).attr('cy', y(d.realized)).style('opacity', 1);
        showRevTooltip(d, this);
      })
      .on('blur', function () {
        d3.select(this).attr('r', 4.2);
        crosshair.style('opacity', 0);
        focusRealized.style('opacity', 0);
        hideTooltip();
      });

    function showRevTooltip(d, target) {
      const html = buildTooltipHtml(
        `${formatYmLabel(d.ym)} (satuan mata uang dataset)`,
        [
          ['Realized Revenue', formatInt(d.realized)],
          ['Pendapatan Hilang', formatInt(d.lost)],
          ['Total Potensi', formatInt(d.potential)],
          ['Porsi Hilang', formatPct(d.lostShare)],
        ]
      );
      showTooltip(html, target);
    }
  }

  return { render };
}

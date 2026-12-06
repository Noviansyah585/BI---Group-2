import * as d3 from 'd3';
import { initPanelChrome, renderDataTable, renderEmptyState } from '../components/panelChrome.js';
import { buildTooltipHtml, hideTooltip, moveTooltip, showTooltip } from '../components/tooltip.js';
import { formatCompactNumber, formatDec1, formatInt, MONTH_LONG, MONTH_SHORT } from '../utils/format.js';
import { COLORS } from '../utils/palette.js';

const MONTHS = d3.range(1, 13);

export function createV7Panel(panelEl, { onResetFilters }) {
  const chrome = initPanelChrome(panelEl, {
    id: 'v7',
    title: 'Volume Booking & ADR per Bulan Kalender',
    subtitle: 'Batang = rata-rata volume per tahun aktif · Garis = ADR rata-rata (satuan mata uang dataset)',
    note: 'Sumber: cube.json. Karena jumlah tahun per bulan tidak sama (Jul–Agu ada 3 tahun, bulan lain 2 tahun), volume dibagi jumlah tahun berbeda yang memiliki data pada bulan tersebut. Pola deskriptif tanpa klaim harga optimal.',
  });

  chrome.legendEl.innerHTML = `
    <span class="legend-item"><span class="legend-swatch" style="background:${COLORS.volumeBar};"></span><span>Rata-rata booking / tahun aktif</span></span>
    <span class="legend-item"><span class="legend-line" style="color:${COLORS.adrLine};"></span><span>ADR rata-rata (Check-Out, ADR &gt; 0)</span></span>
  `;

  function render(filteredRows, meta) {
    const scale = meta?.scale ?? 1;

    if (!filteredRows.length) {
      renderEmptyState(
        chrome.chartEl,
        'Tidak ada data musiman volume dan ADR untuk kombinasi filter aktif.',
        onResetFilters
      );
      renderDataTable(chrome.tableEl, 'Data V7', [], []);
      return;
    }

    const byMonth = new Map(
      MONTHS.map((m) => [
        m,
        { month: m, bookings: 0, years: new Set(), adrSum: 0, adrN: 0 },
      ])
    );

    for (const r of filteredRows) {
      const entry = byMonth.get(r.month);
      if (!entry) continue;
      entry.bookings += r.bookings;
      if (r.bookings > 0) entry.years.add(r.year);
      entry.adrSum += r.adr_sum_co;
      entry.adrN += r.adr_n_co;
    }

    const data = MONTHS.map((m) => {
      const e = byMonth.get(m);
      const yearCount = e.years.size;
      return {
        month: m,
        label: MONTH_LONG[m - 1],
        short: MONTH_SHORT[m - 1],
        yearCount,
        yearsList: Array.from(e.years).sort((a, b) => a - b).join(', '),
        totalBookings: e.bookings * scale,
        avgVolume: yearCount > 0 ? (e.bookings * scale) / yearCount : 0,
        adr: e.adrN > 0 ? e.adrSum / e.adrN : null,
      };
    });

    drawCombo(data);

    renderDataTable(
      chrome.tableEl,
      'Rata-rata Volume Booking per Tahun Aktif dan ADR per Bulan Kalender',
      [
        { key: 'label', label: 'Bulan' },
        { key: 'yearCount', label: 'Tahun aktif', numeric: true },
        { key: 'avgVolumeFmt', label: 'Rata-rata Booking/Thn', numeric: true },
        { key: 'totalBookingsFmt', label: 'Total Booking', numeric: true },
        { key: 'adrFmt', label: 'ADR Rata-rata', numeric: true },
      ],
      data.map((d) => ({
        label: d.label,
        yearCount: d.yearCount,
        avgVolumeFmt: d.yearCount > 0 ? formatInt(d.avgVolume) : '—',
        totalBookingsFmt: formatInt(d.totalBookings),
        adrFmt: d.adr != null ? formatDec1(d.adr) : '—',
      }))
    );
  }

  function drawCombo(data) {
    chrome.chartEl.innerHTML = '';
    const width = Math.max(300, chrome.chartEl.clientWidth || 460);
    const height = 290;
    const margin = { top: 24, right: 54, bottom: 34, left: 54 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3
      .select(chrome.chartEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr('aria-label', 'Grafik kombinasi rata-rata volume booking dan ADR per bulan kalender');

    svg.append('title').text('Volume Booking & ADR per Bulan Kalender');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Label sumbu atas kiri & kanan agar sumbu ganda langsung terbaca
    g.append('text')
      .attr('class', 'axis-title')
      .attr('x', 0)
      .attr('y', -9)
      .attr('text-anchor', 'start')
      .text('Booking/thn');

    g.append('text')
      .attr('class', 'axis-title')
      .attr('x', innerW)
      .attr('y', -9)
      .attr('text-anchor', 'end')
      .style('fill', COLORS.adrLine)
      .text('ADR rata-rata');

    const x = d3.scaleBand().domain(MONTHS).range([0, innerW]).padding(0.24);
    const maxVol = d3.max(data, (d) => d.avgVolume) || 100;
    const maxAdr = d3.max(data, (d) => d.adr || 0) || 150;

    const yVol = d3.scaleLinear().domain([0, maxVol * 1.15]).range([innerH, 0]).nice();
    const yAdr = d3.scaleLinear().domain([0, maxAdr * 1.15]).range([innerH, 0]).nice();

    g.append('g')
      .attr('class', 'grid-lines')
      .call(d3.axisLeft(yVol).ticks(5).tickSize(-innerW).tickFormat(''));

    g.append('g')
      .attr('class', 'axis')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).tickFormat((m) => MONTH_SHORT[m - 1]));

    g.append('g')
      .attr('class', 'axis')
      .call(d3.axisLeft(yVol).ticks(5).tickFormat((d) => formatCompactNumber(d)));

    g.append('g')
      .attr('class', 'axis')
      .attr('transform', `translate(${innerW},0)`)
      .call(d3.axisRight(yAdr).ticks(5).tickFormat((d) => formatInt(d)))
      .call((s) => s.selectAll('text').style('fill', COLORS.adrLine));

    // Batang volume rata-rata per tahun aktif
    g.selectAll('rect.v7-bar')
      .data(data)
      .join('rect')
      .attr('class', 'v7-bar chart-interactive')
      .attr('tabindex', 0)
      .attr('role', 'graphics-symbol')
      .attr(
        'aria-label',
        (d) =>
          `${d.label}: rata-rata ${formatInt(d.avgVolume)} booking per tahun (${d.yearCount} tahun), ADR ${
            d.adr != null ? formatDec1(d.adr) : 'tidak tersedia'
          }`
      )
      .attr('x', (d) => x(d.month))
      .attr('y', (d) => yVol(d.avgVolume))
      .attr('width', x.bandwidth())
      .attr('height', (d) => Math.max(0, innerH - yVol(d.avgVolume)))
      .attr('rx', 2)
      .attr('fill', COLORS.volumeBar)
      .on('mouseenter', function (event, d) {
        d3.select(this).attr('fill', COLORS.volumeBarHover);
        showComboTooltip(d, event);
      })
      .on('mousemove', (event) => moveTooltip(event))
      .on('mouseleave', function () {
        d3.select(this).attr('fill', COLORS.volumeBar);
        hideTooltip();
      })
      .on('focus', function (event, d) {
        d3.select(this).attr('fill', COLORS.volumeBarHover);
        showComboTooltip(d, this);
      })
      .on('blur', function () {
        d3.select(this).attr('fill', COLORS.volumeBar);
        hideTooltip();
      });

    // Garis ADR + penanda puncak ADR musiman
    const adrPoints = data.filter((d) => d.adr != null);
    const peakAdr = adrPoints.length ? adrPoints.reduce((best, cur) => (cur.adr > best.adr ? cur : best), adrPoints[0]) : null;
    const lineAdr = d3
      .line()
      .x((d) => x(d.month) + x.bandwidth() / 2)
      .y((d) => yAdr(d.adr));

    g.append('path')
      .datum(adrPoints)
      .attr('fill', 'none')
      .attr('stroke', COLORS.adrLine)
      .attr('stroke-width', 2.4)
      .attr('d', lineAdr);

    g.selectAll('circle.v7-dot')
      .data(adrPoints)
      .join('circle')
      .attr('class', 'v7-dot')
      .attr('cx', (d) => x(d.month) + x.bandwidth() / 2)
      .attr('cy', (d) => yAdr(d.adr))
      .attr('r', (d) => (peakAdr && d.month === peakAdr.month ? 5.2 : 3.6))
      .attr('fill', COLORS.adrLine)
      .attr('stroke', '#FDFCF9')
      .attr('stroke-width', (d) => (peakAdr && d.month === peakAdr.month ? 2 : 1.4))
      .attr('pointer-events', 'none');

    if (peakAdr) {
      g.append('text')
        .attr('x', x(peakAdr.month) + x.bandwidth() / 2)
        .attr('y', Math.max(10, yAdr(peakAdr.adr) - 9))
        .attr('text-anchor', 'middle')
        .attr('font-size', '10.5px')
        .attr('font-weight', '700')
        .attr('fill', COLORS.adrLine)
        .text(`Puncak ${formatDec1(peakAdr.adr)}`);
    }

    function showComboTooltip(d, target) {
      showTooltip(
        buildTooltipHtml(
          d.label,
          [
            ['Rata-rata booking / tahun', d.yearCount > 0 ? formatInt(d.avgVolume) : '—'],
            ['Total booking gabungan', formatInt(d.totalBookings)],
            ['Jumlah tahun aktif', d.yearCount > 0 ? `${d.yearCount} tahun (${d.yearsList})` : '0'],
            ['ADR rata-rata', d.adr != null ? `${formatDec1(d.adr)} satuan mata uang` : '—'],
          ],
          'Volume dinormalkan dengan membagi total booking terhadap jumlah tahun berbeda yang memiliki data pada bulan ini.'
        ),
        target
      );
    }
  }

  return { render };
}

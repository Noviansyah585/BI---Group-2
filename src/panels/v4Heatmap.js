import * as d3 from 'd3';
import { initPanelChrome, renderDataTable, renderEmptyState } from '../components/panelChrome.js';
import { buildTooltipHtml, hideTooltip, moveTooltip, showTooltip } from '../components/tooltip.js';
import { formatInt, formatPct, MONTH_LONG, MONTH_SHORT } from '../utils/format.js';
import { COLORS, contrastTextColor, makeCancelRateColorScale } from '../utils/palette.js';

const MONTHS = d3.range(1, 13);
const ALL_YEARS = [2015, 2016, 2017];

export function createV4Panel(panelEl, { onResetFilters, onSelectHotelYear }) {
  const chrome = initPanelChrome(panelEl, {
    id: 'v4',
    title: 'Heatmap Musiman Cancellation Rate',
    subtitle: 'Baris = tahun · Kolom = bulan 1–12 · Klik sel untuk filter Hotel & Tahun (klik lagi untuk reset)',
    note: 'Sumber: cube.json. Sel berpola arsiran abu-abu menandakan tidak ada data pada bulan tersebut (mis. Jan–Jun 2015 dan Sep–Des 2017).',
  });

  function render(filteredRows, meta, activeFilters) {
    const scale = meta?.scale ?? 1;

    if (!filteredRows.length) {
      chrome.legendEl.innerHTML = '';
      renderEmptyState(
        chrome.chartEl,
        'Tidak ada data heatmap untuk kombinasi filter aktif.',
        onResetFilters
      );
      renderDataTable(chrome.tableEl, 'Data V4', [], []);
      return;
    }

    const hotels =
      activeFilters.hotel !== 'ALL'
        ? [activeFilters.hotel]
        : ['City Hotel', 'Resort Hotel'].filter((h) => filteredRows.some((r) => r.hotel === h));

    const years =
      activeFilters.year !== 'ALL' ? [Number(activeFilters.year)] : ALL_YEARS;

    // Agregasi per (hotel, year, month)
    const lookup = new Map();
    let maxRate = 0.5;
    for (const r of filteredRows) {
      const k = `${r.hotel}|${r.year}|${r.month}`;
      const cur = lookup.get(k) || { bookings: 0, canceled: 0 };
      cur.bookings += r.bookings;
      cur.canceled += r.canceled;
      lookup.set(k, cur);
    }

    const datasets = hotels.map((hotel) => {
      const cells = [];
      for (const year of years) {
        for (const month of MONTHS) {
          const hit = lookup.get(`${hotel}|${year}|${month}`);
          if (hit && hit.bookings > 0) {
            const rate = hit.canceled / hit.bookings;
            if (rate > maxRate) maxRate = rate;
            cells.push({
              hotel,
              year,
              month,
              hasData: true,
              bookings: hit.bookings * scale,
              canceled: hit.canceled * scale,
              rate,
            });
          } else {
            cells.push({
              hotel,
              year,
              month,
              hasData: false,
              bookings: 0,
              canceled: 0,
              rate: null,
            });
          }
        }
      }
      return { hotel, cells };
    });

    const colorScale = makeCancelRateColorScale(Math.min(1, Math.max(0.65, maxRate)));
    renderLegend(colorScale);
    drawHeatmaps(datasets, years, colorScale);

    const tableRows = datasets.flatMap((ds) =>
      ds.cells
        .filter((c) => c.hasData)
        .map((c) => ({
          hotel: c.hotel,
          tahun: c.year,
          bulan: MONTH_LONG[c.month - 1],
          rate: formatPct(c.rate),
          bookings: formatInt(c.bookings),
          canceled: formatInt(c.canceled),
        }))
    );

    renderDataTable(
      chrome.tableEl,
      'Heatmap Cancellation Rate per Hotel, Tahun, dan Bulan',
      [
        { key: 'hotel', label: 'Hotel' },
        { key: 'tahun', label: 'Tahun', numeric: true },
        { key: 'bulan', label: 'Bulan' },
        { key: 'rate', label: 'Cancellation Rate', numeric: true },
        { key: 'bookings', label: 'Booking', numeric: true },
        { key: 'canceled', label: 'Batal', numeric: true },
      ],
      tableRows
    );
  }

  function renderLegend(colorScale) {
    const stops = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = colorScale.domain()[0] + t * (colorScale.domain()[1] - colorScale.domain()[0]);
      return colorScale(val);
    });
    const maxPct = Math.round(colorScale.domain()[1] * 100);
    chrome.legendEl.innerHTML = `
      <span class="legend-item">
        <span>0%</span>
        <span style="display:inline-block;width:110px;height:11px;border-radius:3px;border:1px solid var(--border-default);background:linear-gradient(90deg, ${stops.join(', ')});" aria-hidden="true"></span>
        <span>${maxPct}%+</span>
      </span>
      <span class="legend-item">
        <span class="legend-hatch" aria-hidden="true"></span>
        <span>Tidak ada data</span>
      </span>
    `;
  }

  function drawHeatmaps(datasets, years, colorScale) {
    chrome.chartEl.innerHTML = '';
    const wrapper = d3.select(chrome.chartEl).append('div').attr('class', 'heatmap-stack');
    const width = Math.max(340, chrome.chartEl.clientWidth || 620);
    const margin = { top: 28, right: 10, bottom: 10, left: 48 };
    const cellH = 34;
    const innerW = width - margin.left - margin.right;
    const innerH = years.length * cellH;
    const height = innerH + margin.top + margin.bottom;

    datasets.forEach((ds, idx) => {
      const patternId = `v4-hatch-${idx}`;
      const svg = wrapper
        .append('svg')
        .attr('viewBox', `0 0 ${width} ${height}`)
        .attr('width', width)
        .attr('height', height)
        .attr('role', 'img')
        .attr('aria-label', `Heatmap Cancellation Rate untuk ${ds.hotel}`);

      svg.append('title').text(`Heatmap Cancellation Rate — ${ds.hotel}`);

      // Pola arsiran untuk sel tanpa data
      const defs = svg.append('defs');
      const pat = defs
        .append('pattern')
        .attr('id', patternId)
        .attr('width', 7)
        .attr('height', 7)
        .attr('patternUnits', 'userSpaceOnUse')
        .attr('patternTransform', 'rotate(45)');
      pat.append('rect').attr('width', 7).attr('height', 7).attr('fill', COLORS.emptyCell);
      pat.append('line').attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 7).attr('stroke', '#D4D1C7').attr('stroke-width', 2);

      // Judul hotel per sub-heatmap
      svg
        .append('text')
        .attr('x', margin.left)
        .attr('y', 13)
        .attr('font-size', '12px')
        .attr('font-weight', '700')
        .attr('fill', COLORS.hotels[ds.hotel] || COLORS.inkPrimary)
        .text(ds.hotel);

      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const x = d3.scaleBand().domain(MONTHS).range([0, innerW]).padding(0.06);
      const y = d3.scaleBand().domain(years).range([0, innerH]).padding(0.1);

      // Label bulan di atas
      g.append('g')
        .attr('class', 'axis')
        .attr('transform', 'translate(0,-3)')
        .call(d3.axisTop(x).tickSize(0).tickFormat((m) => MONTH_SHORT[m - 1]))
        .call((s) => s.select('.domain').remove());

      // Label tahun di kiri
      g.append('g')
        .attr('class', 'axis')
        .call(d3.axisLeft(y).tickSize(0).tickPadding(8))
        .call((s) => s.select('.domain').remove());

      const showCellText = x.bandwidth() >= 34;

      const cellG = g
        .selectAll('g.hm-cell')
        .data(ds.cells)
        .join('g')
        .attr('class', 'hm-cell');

      cellG
        .append('rect')
        .attr('class', 'chart-interactive')
        .attr('tabindex', 0)
        .attr('role', 'graphics-symbol')
        .attr('aria-label', (c) =>
          c.hasData
            ? `${c.hotel}, ${MONTH_LONG[c.month - 1]} ${c.year}: Cancellation Rate ${formatPct(c.rate)} (${formatInt(c.bookings)} booking)`
            : `${c.hotel}, ${MONTH_LONG[c.month - 1]} ${c.year}: tidak ada data`
        )
        .attr('x', (c) => x(c.month))
        .attr('y', (c) => y(c.year))
        .attr('width', x.bandwidth())
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', (c) => (c.hasData ? colorScale(c.rate) : `url(#${patternId})`))
        .attr('stroke', (c) => (c.hasData ? 'rgba(26,29,33,0.08)' : '#D4D1C7'))
        .attr('stroke-width', 1)
        .on('mouseenter', function (event, c) {
          d3.select(this).attr('stroke', COLORS.inkPrimary).attr('stroke-width', 1.8);
          showCellTooltip(c, event);
        })
        .on('mousemove', (event) => moveTooltip(event))
        .on('mouseleave', function (event, c) {
          d3.select(this)
            .attr('stroke', c.hasData ? 'rgba(26,29,33,0.08)' : '#D4D1C7')
            .attr('stroke-width', 1);
          hideTooltip();
        })
        .on('focus', function (event, c) {
          d3.select(this).attr('stroke', COLORS.inkPrimary).attr('stroke-width', 1.8);
          showCellTooltip(c, this);
        })
        .on('blur', function (event, c) {
          d3.select(this)
            .attr('stroke', c.hasData ? 'rgba(26,29,33,0.08)' : '#D4D1C7')
            .attr('stroke-width', 1);
          hideTooltip();
        })
        .on('click', (event, c) => {
          if (c.hasData && onSelectHotelYear) {
            hideTooltip();
            onSelectHotelYear(c.hotel, c.year);
          }
        })
        .on('keydown', (event, c) => {
          if (c.hasData && onSelectHotelYear && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            hideTooltip();
            onSelectHotelYear(c.hotel, c.year);
          }
        });

      if (showCellText) {
        cellG
          .filter((c) => c.hasData)
          .append('text')
          .attr('x', (c) => x(c.month) + x.bandwidth() / 2)
          .attr('y', (c) => y(c.year) + y.bandwidth() / 2)
          .attr('dy', '0.35em')
          .attr('text-anchor', 'middle')
          .attr('pointer-events', 'none')
          .attr('font-size', '10.5px')
          .attr('font-weight', '600')
          .attr('fill', (c) => contrastTextColor(colorScale(c.rate)))
          .text((c) => `${Math.round(c.rate * 100)}%`);
      }
    });

    function showCellTooltip(c, target) {
      if (!c.hasData) {
        showTooltip(
          buildTooltipHtml(
            `${c.hotel} · ${MONTH_LONG[c.month - 1]} ${c.year}`,
            [['Status', 'Tidak ada data pada filter aktif']],
            'Cakupan dataset: 2015-07 sampai 2017-08.'
          ),
          target
        );
        return;
      }
      showTooltip(
        buildTooltipHtml(
          `${c.hotel} · ${MONTH_LONG[c.month - 1]} ${c.year}`,
          [
            ['Cancellation Rate', formatPct(c.rate)],
            ['Jumlah booking', formatInt(c.bookings)],
            ['Booking batal', formatInt(c.canceled)],
          ],
          'Klik sel untuk memfilter dashboard ke hotel & tahun ini.'
        ),
        target
      );
    }
  }

  return { render };
}

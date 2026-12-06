import * as d3 from 'd3';
import { initPanelChrome, renderDataTable, renderEmptyState } from '../components/panelChrome.js';
import { buildTooltipHtml, hideTooltip, moveTooltip, showTooltip } from '../components/tooltip.js';
import { formatBinLabel, formatBinTick, formatInt, formatPct } from '../utils/format.js';
import { COLORS } from '../utils/palette.js';

const ALL_BINS = d3.range(0, 390, 30); // 0, 30, 60, ..., 360

export function createV3Panel(panelEl, { onResetFilters }) {
  const chrome = initPanelChrome(panelEl, {
    id: 'v3',
    title: 'Sebaran Lead Time: Batal vs Tidak Batal',
    subtitle: 'Satuan: persen (%) dinormalkan per kelompok · Lebar bin 30 hari · Garis penanda 90 hari',
    note: 'Sumber: leadtime_bins.json. Setiap kelompok (Batal dan Tidak Batal) dijumlahkan menjadi 100% agar bentuk sebaran dapat dibandingkan langsung.',
  });

  chrome.legendEl.innerHTML = `
    <span class="legend-item">
      <span class="legend-swatch" style="background:${COLORS.checkOut};" aria-hidden="true"></span>
      <span>Tidak Batal (Check-Out)</span>
    </span>
    <span class="legend-item">
      <span class="legend-swatch" style="background:${COLORS.canceled};" aria-hidden="true"></span>
      <span>Batal (termasuk No-Show)</span>
    </span>
    <span class="legend-item">
      <span class="legend-line dashed" style="color:${COLORS.refLine};" aria-hidden="true"></span>
      <span>Batas 90 hari</span>
    </span>
  `;

  function render(filteredBins, meta) {
    const scale = meta?.scale ?? 1;

    if (!filteredBins.length) {
      renderEmptyState(
        chrome.chartEl,
        'Tidak ada data sebaran lead time untuk kombinasi filter aktif.',
        onResetFilters
      );
      renderDataTable(chrome.tableEl, 'Data V3', [], []);
      return;
    }

    const byBin = new Map(ALL_BINS.map((b) => [b, { bin_start: b, canceled: 0, notCanceled: 0 }]));
    let totalCanceled = 0;
    let totalNotCanceled = 0;

    for (const r of filteredBins) {
      const entry = byBin.get(r.bin_start);
      if (!entry) continue;
      if (r.canceled === 1) {
        entry.canceled += r.count;
        totalCanceled += r.count;
      } else {
        entry.notCanceled += r.count;
        totalNotCanceled += r.count;
      }
    }

    const data = ALL_BINS.map((b) => {
      const row = byBin.get(b);
      return {
        bin_start: b,
        label: formatBinLabel(b),
        canceledCount: row.canceled * scale,
        notCanceledCount: row.notCanceled * scale,
        canceledPct: totalCanceled > 0 ? row.canceled / totalCanceled : 0,
        notCanceledPct: totalNotCanceled > 0 ? row.notCanceled / totalNotCanceled : 0,
      };
    });

    drawHistogram(data);

    renderDataTable(
      chrome.tableEl,
      'Sebaran Lead Time (bin 30 hari, dinormalkan per kelompok)',
      [
        { key: 'label', label: 'Rentang Lead Time' },
        { key: 'notCanceledPctFmt', label: 'Tidak Batal (%)', numeric: true },
        { key: 'notCanceledCntFmt', label: 'Tidak Batal (n)', numeric: true },
        { key: 'canceledPctFmt', label: 'Batal (%)', numeric: true },
        { key: 'canceledCntFmt', label: 'Batal (n)', numeric: true },
      ],
      data.map((d) => ({
        label: d.label,
        notCanceledPctFmt: formatPct(d.notCanceledPct),
        notCanceledCntFmt: formatInt(d.notCanceledCount),
        canceledPctFmt: formatPct(d.canceledPct),
        canceledCntFmt: formatInt(d.canceledCount),
      }))
    );
  }

  function drawHistogram(data) {
    chrome.chartEl.innerHTML = '';
    const width = Math.max(320, chrome.chartEl.clientWidth || 540);
    const height = 290;
    const margin = { top: 22, right: 16, bottom: 42, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3
      .select(chrome.chartEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr('aria-label', 'Histogram sebaran lead time booking batal dibanding tidak batal dengan batas 90 hari');

    svg.append('title').text('Sebaran Lead Time: Batal vs Tidak Batal');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x0 = d3.scaleBand().domain(ALL_BINS).range([0, innerW]).paddingInner(0.16).paddingOuter(0.06);
    const x1 = d3.scaleBand().domain(['notCanceled', 'canceled']).range([0, x0.bandwidth()]).padding(0.08);
    const maxPct = d3.max(data, (d) => Math.max(d.canceledPct, d.notCanceledPct)) || 0.4;
    const y = d3.scaleLinear().domain([0, Math.min(1, maxPct * 1.14)]).range([innerH, 0]).nice();

    const x60End = x0(60) + x0.bandwidth();
    const x90Start = x0(90);
    const refX = (x60End + x90Start) / 2;

    // Area arsir hangat halus untuk zona lead time panjang (> 90 hari)
    g.append('rect')
      .attr('x', refX)
      .attr('y', 0)
      .attr('width', Math.max(0, innerW - refX))
      .attr('height', innerH)
      .attr('fill', 'rgba(213, 94, 0, 0.055)')
      .attr('pointer-events', 'none');

    g.append('g')
      .attr('class', 'grid-lines')
      .call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat(''));

    // Sorotan kolom bin saat hover/fokus
    const colHighlight = g
      .append('rect')
      .attr('y', 0)
      .attr('height', innerH)
      .attr('width', x0.bandwidth() + 4)
      .attr('rx', 3)
      .attr('fill', 'rgba(22, 32, 42, 0.055)')
      .style('opacity', 0)
      .attr('pointer-events', 'none');

    g.append('g')
      .attr('class', 'axis')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x0).tickFormat((b) => formatBinTick(b)));

    g.append('g')
      .attr('class', 'axis')
      .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${Math.round(d * 100)}%`));

    g.append('text')
      .attr('class', 'axis-title')
      .attr('x', innerW / 2)
      .attr('y', innerH + 34)
      .attr('text-anchor', 'middle')
      .text('Lead time awal bin (hari)');

    // Grup batang per bin
    const binGroups = g
      .selectAll('g.bin-group')
      .data(data)
      .join('g')
      .attr('class', 'bin-group')
      .attr('transform', (d) => `translate(${x0(d.bin_start)},0)`);

    const subBars = [
      { key: 'notCanceled', field: 'notCanceledPct', color: COLORS.checkOut, label: 'Tidak Batal' },
      { key: 'canceled', field: 'canceledPct', color: COLORS.canceled, label: 'Batal' },
    ];

    for (const sb of subBars) {
      binGroups
        .append('rect')
        .attr('class', 'chart-interactive')
        .attr('tabindex', 0)
        .attr('role', 'graphics-symbol')
        .attr(
          'aria-label',
          (d) => `${d.label}, ${sb.label}: ${formatPct(d[sb.field])}`
        )
        .attr('x', x1(sb.key))
        .attr('y', (d) => y(d[sb.field]))
        .attr('width', x1.bandwidth())
        .attr('height', (d) => Math.max(0, innerH - y(d[sb.field])))
        .attr('rx', 2)
        .attr('fill', sb.color)
        .on('mouseenter', function (event, d) {
          d3.select(this).attr('opacity', 0.84);
          colHighlight.attr('x', x0(d.bin_start) - 2).style('opacity', 1);
          showBinTooltip(d, event);
        })
        .on('mousemove', (event) => moveTooltip(event))
        .on('mouseleave', function () {
          d3.select(this).attr('opacity', 1);
          colHighlight.style('opacity', 0);
          hideTooltip();
        })
        .on('focus', function (event, d) {
          d3.select(this).attr('opacity', 0.84);
          colHighlight.attr('x', x0(d.bin_start) - 2).style('opacity', 1);
          showBinTooltip(d, this);
        })
        .on('blur', function () {
          d3.select(this).attr('opacity', 1);
          colHighlight.style('opacity', 0);
          hideTooltip();
        });
    }

    // Garis penanda 90 hari jatuh tepat di antara bin 60 dan bin 90
    g.append('line')
      .attr('x1', refX)
      .attr('x2', refX)
      .attr('y1', -6)
      .attr('y2', innerH)
      .attr('stroke', COLORS.refLine)
      .attr('stroke-width', 1.6)
      .attr('stroke-dasharray', '4,3');

    g.append('text')
      .attr('x', refX + 5)
      .attr('y', -8)
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .attr('fill', COLORS.refLine)
      .text('Zona lead time panjang (> 90 hari) →');

    function showBinTooltip(d, target) {
      const html = buildTooltipHtml(
        `Lead Time: ${d.label}`,
        [
          ['Tidak Batal (%)', formatPct(d.notCanceledPct)],
          ['Tidak Batal (booking)', formatInt(d.notCanceledCount)],
          ['Batal (%)', formatPct(d.canceledPct)],
          ['Batal (booking)', formatInt(d.canceledCount)],
        ],
        d.bin_start >= 90 ? 'Masuk kategori lead time panjang (≥ 90 hari pada batas bin).' : null
      );
      showTooltip(html, target);
    }
  }

  return { render };
}

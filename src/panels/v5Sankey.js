import * as d3 from 'd3';
import { sankey as d3Sankey, sankeyLinkHorizontal } from 'd3-sankey';
import { initPanelChrome, renderDataTable, renderEmptyState } from '../components/panelChrome.js';
import { buildTooltipHtml, hideTooltip, moveTooltip, showTooltip } from '../components/tooltip.js';
import { formatInt, formatPct } from '../utils/format.js';
import { COLORS, hotelColor } from '../utils/palette.js';

export function createV5Panel(panelEl, { onResetFilters }) {
  const chrome = initPanelChrome(panelEl, {
    id: 'v5',
    title: 'Alur Status Akhir Booking',
    subtitle: 'Total Booking → Hotel → Status (Check-Out, Canceled tanpa No-Show, No-Show)',
    note: 'Sumber: cube.json. Canceled (tanpa No-Show) = total canceled dikurangi No-Show.',
  });

  chrome.legendEl.innerHTML = `
    <span class="legend-item"><span class="legend-swatch" style="background:${COLORS.checkOut};"></span><span>Check-Out</span></span>
    <span class="legend-item"><span class="legend-swatch" style="background:${COLORS.canceled};"></span><span>Canceled (tanpa No-Show)</span></span>
    <span class="legend-item"><span class="legend-swatch" style="background:${COLORS.noShow};"></span><span>No-Show</span></span>
  `;

  function render(filteredRows, meta, activeFilters) {
    const scale = meta?.scale ?? 1;

    if (!filteredRows.length) {
      renderEmptyState(
        chrome.chartEl,
        'Tidak ada data alur status booking untuk kombinasi filter aktif.',
        onResetFilters
      );
      renderDataTable(chrome.tableEl, 'Data V5', [], []);
      return;
    }

    const byHotel = new Map();
    for (const r of filteredRows) {
      const cur = byHotel.get(r.hotel) || {
        hotel: r.hotel,
        bookings: 0,
        checkOut: 0,
        canceledOnly: 0,
        noShow: 0,
      };
      cur.bookings += r.bookings;
      cur.checkOut += r.check_out;
      cur.canceledOnly += Math.max(0, r.canceled - r.no_show);
      cur.noShow += r.no_show;
      byHotel.set(r.hotel, cur);
    }

    const hotelStats = Array.from(byHotel.values()).sort((a, b) => a.hotel.localeCompare(b.hotel));
    const grandTotal = d3.sum(hotelStats, (d) => d.bookings) * scale;

    const nodes = [{ id: 'Total Booking', color: COLORS.total, stage: 0 }];
    const links = [];
    const statusDefs = [
      { id: 'Check-Out', field: 'checkOut', color: COLORS.checkOut },
      { id: 'Canceled (tanpa No-Show)', field: 'canceledOnly', color: COLORS.canceled },
      { id: 'No-Show', field: 'noShow', color: COLORS.noShow },
    ];

    const usedStatuses = new Set();
    for (const hs of hotelStats) {
      nodes.push({ id: hs.hotel, color: hotelColor(hs.hotel), stage: 1 });
      if (hs.bookings > 0) {
        links.push({
          source: 'Total Booking',
          target: hs.hotel,
          value: hs.bookings * scale,
          color: hotelColor(hs.hotel),
        });
      }
      for (const st of statusDefs) {
        const val = hs[st.field] * scale;
        if (val > 0) {
          usedStatuses.add(st.id);
          links.push({
            source: hs.hotel,
            target: st.id,
            value: val,
            color: st.color,
          });
        }
      }
    }

    for (const st of statusDefs) {
      if (usedStatuses.has(st.id)) {
        nodes.push({ id: st.id, color: st.color, stage: 2 });
      }
    }

    chrome.subtitleEl.textContent =
      activeFilters.hotel !== 'ALL'
        ? `Menampilkan ${activeFilters.hotel} → Status Akhir (Check-Out, Canceled tanpa No-Show, No-Show)`
        : 'Total Booking → Hotel → Status Akhir (Check-Out, Canceled tanpa No-Show, No-Show)';

    drawSankey(nodes, links, grandTotal);

    const tableRows = [];
    for (const hs of hotelStats) {
      for (const st of statusDefs) {
        const val = hs[st.field] * scale;
        tableRows.push({
          hotel: hs.hotel,
          status: st.id,
          jumlah: formatInt(val),
          porsiHotel: formatPct(hs.bookings > 0 ? hs[st.field] / hs.bookings : 0),
          porsiTotal: formatPct(grandTotal > 0 ? val / grandTotal : 0),
        });
      }
    }

    renderDataTable(
      chrome.tableEl,
      'Alur Status Akhir Booking per Hotel',
      [
        { key: 'hotel', label: 'Hotel' },
        { key: 'status', label: 'Status Akhir' },
        { key: 'jumlah', label: 'Booking', numeric: true },
        { key: 'porsiHotel', label: 'Porsi di Hotel', numeric: true },
        { key: 'porsiTotal', label: 'Porsi Total', numeric: true },
      ],
      tableRows
    );
  }

  function drawSankey(rawNodes, rawLinks, grandTotal) {
    chrome.chartEl.innerHTML = '';
    const width = Math.max(320, chrome.chartEl.clientWidth || 540);
    const height = 290;
    const margin = { top: 14, right: 16, bottom: 14, left: 16 };

    const svg = d3
      .select(chrome.chartEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr('aria-label', 'Diagram Sankey alur Total Booking ke Hotel lalu ke Check-Out, Canceled tanpa No-Show, dan No-Show');

    svg.append('title').text('Alur Status Akhir Booking');

    const layout = d3Sankey()
      .nodeId((d) => d.id)
      .nodeWidth(16)
      .nodePadding(24)
      .extent([
        [margin.left, margin.top],
        [width - margin.right, height - margin.bottom],
      ]);

    const graph = layout({
      nodes: rawNodes.map((d) => ({ ...d })),
      links: rawLinks.map((d) => ({ ...d })),
    });

    // Tautan (aliran) dengan sorotan jalur terhubung
    const linkSel = svg
      .append('g')
      .attr('fill', 'none')
      .selectAll('path')
      .data(graph.links)
      .join('path')
      .attr('class', 'chart-interactive')
      .attr('tabindex', 0)
      .attr('role', 'graphics-symbol')
      .attr(
        'aria-label',
        (d) =>
          `Aliran ${d.source.id} ke ${d.target.id}: ${formatInt(d.value)} booking (${formatPct(
            grandTotal > 0 ? d.value / grandTotal : 0
          )})`
      )
      .attr('d', sankeyLinkHorizontal())
      .attr('stroke', (d) => d.color)
      .attr('stroke-opacity', 0.36)
      .attr('stroke-width', (d) => Math.max(1.5, d.width))
      .on('mouseenter', function (event, d) {
        linkSel.attr('stroke-opacity', (l) => (l === d ? 0.72 : 0.14));
        showLinkTooltip(d, event);
      })
      .on('mousemove', (event) => moveTooltip(event))
      .on('mouseleave', function () {
        linkSel.attr('stroke-opacity', 0.36);
        hideTooltip();
      })
      .on('focus', function (event, d) {
        linkSel.attr('stroke-opacity', (l) => (l === d ? 0.72 : 0.14));
        showLinkTooltip(d, this);
      })
      .on('blur', function () {
        linkSel.attr('stroke-opacity', 0.36);
        hideTooltip();
      });

    // Simpul (node) dengan sorotan jalur masuk/keluar
    const nodeG = svg
      .append('g')
      .selectAll('g')
      .data(graph.nodes)
      .join('g');

    nodeG
      .append('rect')
      .attr('class', 'chart-interactive')
      .attr('tabindex', 0)
      .attr('role', 'graphics-symbol')
      .attr(
        'aria-label',
        (d) =>
          `${d.id}: ${formatInt(d.value)} booking (${formatPct(grandTotal > 0 ? d.value / grandTotal : 0)})`
      )
      .attr('x', (d) => d.x0)
      .attr('y', (d) => d.y0)
      .attr('height', (d) => Math.max(3, d.y1 - d.y0))
      .attr('width', (d) => d.x1 - d.x0)
      .attr('rx', 2)
      .attr('fill', (d) => d.color)
      .on('mouseenter', (event, d) => {
        linkSel.attr('stroke-opacity', (l) =>
          l.source.id === d.id || l.target.id === d.id ? 0.68 : 0.12
        );
        showNodeTooltip(d, event);
      })
      .on('mousemove', (event) => moveTooltip(event))
      .on('mouseleave', () => {
        linkSel.attr('stroke-opacity', 0.36);
        hideTooltip();
      })
      .on('focus', function (event, d) {
        linkSel.attr('stroke-opacity', (l) =>
          l.source.id === d.id || l.target.id === d.id ? 0.68 : 0.12
        );
        showNodeTooltip(d, this);
      })
      .on('blur', () => {
        linkSel.attr('stroke-opacity', 0.36);
        hideTooltip();
      });

    // Label simpul dengan halo putih agar terbaca jelas di atas aliran dan tidak bertabrakan pada simpul tipis
    nodeG.each(function (d) {
      const sel = d3.select(this);
      const isLeftSide = d.x0 < width / 2;
      const xPos = isLeftSide ? d.x1 + 8 : d.x0 - 8;
      const anchor = isLeftSide ? 'start' : 'end';
      const midY = (d.y1 + d.y0) / 2;
      const nodeH = d.y1 - d.y0;
      const share = formatPct(grandTotal > 0 ? d.value / grandTotal : 0);

      if (nodeH < 22) {
        sel
          .append('text')
          .attr('x', xPos)
          .attr('y', midY)
          .attr('dy', '0.35em')
          .attr('text-anchor', anchor)
          .attr('font-size', '11px')
          .attr('font-weight', '600')
          .attr('fill', COLORS.inkPrimary)
          .style('paint-order', 'stroke')
          .style('stroke', 'rgba(255,255,255,0.92)')
          .style('stroke-width', '3.5px')
          .style('stroke-linejoin', 'round')
          .text(`${d.id}: ${formatInt(d.value)} (${share})`);
      } else {
        sel
          .append('text')
          .attr('x', xPos)
          .attr('y', midY - 6)
          .attr('text-anchor', anchor)
          .attr('font-size', '11.5px')
          .attr('font-weight', '600')
          .attr('fill', COLORS.inkPrimary)
          .style('paint-order', 'stroke')
          .style('stroke', 'rgba(255,255,255,0.92)')
          .style('stroke-width', '3.5px')
          .style('stroke-linejoin', 'round')
          .text(d.id);

        sel
          .append('text')
          .attr('x', xPos)
          .attr('y', midY + 9)
          .attr('text-anchor', anchor)
          .attr('font-size', '11px')
          .attr('fill', COLORS.inkSecondary)
          .style('paint-order', 'stroke')
          .style('stroke', 'rgba(255,255,255,0.92)')
          .style('stroke-width', '3px')
          .style('stroke-linejoin', 'round')
          .text(`${formatInt(d.value)} (${share})`);
      }
    });

    function showLinkTooltip(d, target) {
      const html = buildTooltipHtml(`${d.source.id} → ${d.target.id}`, [
        ['Jumlah booking', formatInt(d.value)],
        ['Porsi dari sumber', formatPct(d.source.value > 0 ? d.value / d.source.value : 0)],
        ['Porsi dari total', formatPct(grandTotal > 0 ? d.value / grandTotal : 0)],
      ]);
      showTooltip(html, target);
    }

    function showNodeTooltip(d, target) {
      const html = buildTooltipHtml(d.id, [
        ['Jumlah booking', formatInt(d.value)],
        ['Porsi dari total', formatPct(grandTotal > 0 ? d.value / grandTotal : 0)],
      ]);
      showTooltip(html, target);
    }
  }

  return { render };
}

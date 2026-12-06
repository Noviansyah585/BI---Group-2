import * as d3 from 'd3';
import { initPanelChrome, renderDataTable, renderEmptyState } from '../components/panelChrome.js';
import { buildTooltipHtml, escapeHtml, hideTooltip, moveTooltip, showTooltip } from '../components/tooltip.js';
import { formatInt, formatPct } from '../utils/format.js';
import { contrastTextColor, makeCancelRateColorScale } from '../utils/palette.js';

const MAJOR_SHARE_THRESHOLD = 0.02; // Segmen >= 2% masuk treemap utama; < 2% dirinci di panel kanan

export function createV11Panel(panelEl, { onSelectSegment, onResetFilters }) {
  const chrome = initPanelChrome(panelEl, {
    id: 'v11',
    title: 'Treemap Porsi Booking & Risiko Pembatalan per Segmen',
    subtitle: 'Kiri: treemap segmen utama (porsi ≥ 2%) · Kanan: rincian seluruh segmen termasuk segmen kecil · Klik untuk filter',
    note: 'Sumber: cube.json. Skala warna dikunci 0%–70%+ agar sampel sangat kecil (mis. Undefined) tidak merusak kontras warna segmen utama.',
  });

  function render(filteredRows, meta, activeFilters) {
    const scale = meta?.scale ?? 1;

    if (!filteredRows.length) {
      chrome.legendEl.innerHTML = '';
      renderEmptyState(
        chrome.chartEl,
        'Tidak ada data segmen untuk treemap pada kombinasi filter aktif.',
        onResetFilters
      );
      renderDataTable(chrome.tableEl, 'Data V11', [], []);
      return;
    }

    const bySeg = new Map();
    let totalBookings = 0;
    for (const r of filteredRows) {
      const cur = bySeg.get(r.segment) || { name: r.segment, bookings: 0, canceled: 0 };
      cur.bookings += r.bookings;
      cur.canceled += r.canceled;
      totalBookings += r.bookings;
      bySeg.set(r.segment, cur);
    }

    const items = Array.from(bySeg.values())
      .filter((d) => d.bookings > 0)
      .map((d) => ({
        name: d.name,
        bookings: d.bookings * scale,
        canceled: d.canceled * scale,
        share: totalBookings > 0 ? d.bookings / totalBookings : 0,
        rate: d.bookings > 0 ? d.canceled / d.bookings : 0,
      }))
      .sort((a, b) => d3.descending(a.bookings, b.bookings));

    // Kunci skala warna 0%–70%+ dengan clamp agar outlier sampel mikro tidak memudarkan warna
    const colorScale = makeCancelRateColorScale(0.7).clamp(true);

    const stops = [0, 0.25, 0.5, 0.75, 1].map((t) => colorScale(t * 0.7));
    chrome.legendEl.innerHTML = `
      <span class="legend-item">
        <span>Cancellation Rate: 0%</span>
        <span style="display:inline-block;width:110px;height:11px;border-radius:3px;border:1px solid var(--border-default);background:linear-gradient(90deg, ${stops.join(', ')});" aria-hidden="true"></span>
        <span>70%+</span>
      </span>
      <span class="legend-item"><span>Luas kotak sebanding dengan jumlah booking</span></span>
    `;

    drawSplitView(items, colorScale, activeFilters.segment);

    renderDataTable(
      chrome.tableEl,
      'Porsi Booking dan Cancellation Rate per Segmen Pasar',
      [
        { key: 'name', label: 'Segmen Pasar' },
        { key: 'bookingsFmt', label: 'Booking', numeric: true },
        { key: 'shareFmt', label: 'Porsi Volume', numeric: true },
        { key: 'canceledFmt', label: 'Batal', numeric: true },
        { key: 'rateFmt', label: 'Cancellation Rate', numeric: true },
      ],
      items.map((d) => ({
        name: d.name,
        bookingsFmt: formatInt(d.bookings),
        shareFmt: formatPct(d.share),
        canceledFmt: formatInt(d.canceled),
        rateFmt: formatPct(d.rate),
      }))
    );
  }

  function drawSplitView(items, colorScale, activeSegment) {
    chrome.chartEl.innerHTML = '';

    const majorItems = items.filter((d) => d.share >= MAJOR_SHARE_THRESHOLD);
    const treemapItems = majorItems.length > 0 ? majorItems : items;
    const minorCount = items.length - treemapItems.length;

    const layout = document.createElement('div');
    layout.className = 'v11-layout';

    const treemapBox = document.createElement('div');
    treemapBox.className = 'v11-treemap-box';

    const sideBox = document.createElement('div');
    sideBox.className = 'v11-side';
    sideBox.innerHTML = `
      <div class="v11-side-head">
        <span>Semua Segmen (${items.length})</span>
        <span>${minorCount > 0 ? `${minorCount} segmen &lt; 2%` : 'Porsi · Batal'}</span>
      </div>
      <ul class="v11-side-list">
        ${items
          .map(
            (d) => `
          <li>
            <button type="button" class="v11-side-btn" data-seg="${escapeHtml(d.name)}" aria-pressed="${String(activeSegment === d.name)}">
              <span class="v11-side-swatch" style="background:${colorScale(d.rate)};" aria-hidden="true"></span>
              <span>
                <span class="v11-side-name">${escapeHtml(d.name)}</span>
                <span class="v11-side-meta">${escapeHtml(formatInt(d.bookings))} booking · ${escapeHtml(formatPct(d.share))}</span>
              </span>
              <span class="v11-side-rate">${escapeHtml(formatPct(d.rate))}</span>
            </button>
          </li>`
          )
          .join('')}
      </ul>
    `;

    layout.appendChild(treemapBox);
    layout.appendChild(sideBox);
    chrome.chartEl.appendChild(layout);

    // Gambar treemap dengan lebar aktual kontainer kiri
    const width = Math.max(300, treemapBox.clientWidth || 720);
    const height = 286;

    const root = d3
      .hierarchy({ name: 'root', children: treemapItems })
      .sum((d) => d.bookings || 0)
      .sort((a, b) => b.value - a.value);

    d3.treemap().size([width, height]).padding(4).round(true)(root);

    const svg = d3
      .select(treemapBox)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr('aria-label', 'Treemap porsi jumlah booking segmen utama dengan warna tingkat Cancellation Rate');

    svg.append('title').text('Treemap Porsi Booking & Cancellation Rate per Segmen');

    const leaves = root.leaves();
    const defs = svg.append('defs');
    leaves.forEach((d, i) => {
      defs
        .append('clipPath')
        .attr('id', `v11-clip-${i}`)
        .append('rect')
        .attr('width', Math.max(0, d.x1 - d.x0 - 6))
        .attr('height', Math.max(0, d.y1 - d.y0 - 6))
        .attr('x', 3)
        .attr('y', 3)
        .attr('rx', 3);
    });

    const tiles = svg
      .selectAll('g.tm-tile')
      .data(leaves)
      .join('g')
      .attr('class', 'tm-tile')
      .attr('transform', (d) => `translate(${d.x0},${d.y0})`);

    const rectSel = tiles
      .append('rect')
      .attr('class', (d) =>
        `chart-interactive${activeSegment === d.data.name ? ' bar-active' : ''}`
      )
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-pressed', (d) => String(activeSegment === d.data.name))
      .attr(
        'aria-label',
        (d) =>
          `${d.data.name}: ${formatInt(d.data.bookings)} booking (${formatPct(d.data.share)}), Cancellation Rate ${formatPct(
            d.data.rate
          )}. Tekan Enter untuk filter segmen.`
      )
      .attr('width', (d) => Math.max(0, d.x1 - d.x0))
      .attr('height', (d) => Math.max(0, d.y1 - d.y0))
      .attr('rx', 5)
      .attr('fill', (d) => colorScale(d.data.rate))
      .attr('stroke', (d) => (activeSegment === d.data.name ? '#16202A' : 'rgba(22,32,42,0.16)'))
      .attr('stroke-width', (d) => (activeSegment === d.data.name ? 2.4 : 1))
      .on('mouseenter', function (event, d) {
        highlightSegment(d.data.name);
        showTileTooltip(d.data, event);
      })
      .on('mousemove', (event) => moveTooltip(event))
      .on('mouseleave', () => {
        clearHighlight();
        hideTooltip();
      })
      .on('focus', function (event, d) {
        highlightSegment(d.data.name);
        showTileTooltip(d.data, this);
      })
      .on('blur', () => {
        clearHighlight();
        hideTooltip();
      })
      .on('click', (event, d) => {
        hideTooltip();
        onSelectSegment(d.data.name);
      })
      .on('keydown', (event, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          hideTooltip();
          onSelectSegment(d.data.name);
        }
      });

    // Label rapi + clipPath agar tidak pernah keluar kotak
    tiles.each(function (d, i) {
      const w = d.x1 - d.x0;
      const h = d.y1 - d.y0;
      if (w < 54 || h < 34) return;

      const fill = colorScale(d.data.rate);
      const ink = contrastTextColor(fill);
      const labelG = d3.select(this).append('g').attr('clip-path', `url(#v11-clip-${i})`);

      labelG
        .append('text')
        .attr('x', 10)
        .attr('y', 22)
        .attr('pointer-events', 'none')
        .attr('font-size', w > 140 ? '13.5px' : '11.5px')
        .attr('font-weight', '700')
        .attr('fill', ink)
        .text(d.data.name);

      if (h >= 54 && w >= 150) {
        labelG
          .append('text')
          .attr('x', 10)
          .attr('y', 40)
          .attr('pointer-events', 'none')
          .attr('font-size', '11.5px')
          .attr('fill', ink)
          .attr('opacity', 0.92)
          .text(`Porsi ${formatPct(d.data.share)} · Batal ${formatPct(d.data.rate)}`);
      } else if (h >= 58 && w >= 56) {
        labelG
          .append('text')
          .attr('x', 10)
          .attr('y', 39)
          .attr('pointer-events', 'none')
          .attr('font-size', '11px')
          .attr('fill', ink)
          .attr('opacity', 0.92)
          .text(formatPct(d.data.share));
        labelG
          .append('text')
          .attr('x', 10)
          .attr('y', 54)
          .attr('pointer-events', 'none')
          .attr('font-size', '10.5px')
          .attr('fill', ink)
          .attr('opacity', 0.85)
          .text(`Batal ${formatPct(d.data.rate)}`);
      }

      if (h >= 76 && w >= 150) {
        labelG
          .append('text')
          .attr('x', 10)
          .attr('y', 58)
          .attr('pointer-events', 'none')
          .attr('font-size', '11px')
          .attr('fill', ink)
          .attr('opacity', 0.85)
          .text(`${formatInt(d.data.bookings)} booking`);
      }
    });

    // Interaksi dua arah daftar kanan <-> treemap kiri
    sideBox.querySelectorAll('.v11-side-btn').forEach((btn) => {
      const segName = btn.getAttribute('data-seg');
      btn.addEventListener('mouseenter', () => highlightSegment(segName));
      btn.addEventListener('mouseleave', () => clearHighlight());
      btn.addEventListener('focus', () => highlightSegment(segName));
      btn.addEventListener('blur', () => clearHighlight());
      btn.addEventListener('click', () => {
        hideTooltip();
        onSelectSegment(segName);
      });
    });

    function highlightSegment(segName) {
      rectSel
        .attr('opacity', (d) => (d.data.name === segName ? 1 : 0.72))
        .attr('stroke', (d) =>
          d.data.name === segName || activeSegment === d.data.name ? '#16202A' : 'rgba(22,32,42,0.16)'
        )
        .attr('stroke-width', (d) =>
          d.data.name === segName || activeSegment === d.data.name ? 2.2 : 1
        );
    }

    function clearHighlight() {
      rectSel
        .attr('opacity', 1)
        .attr('stroke', (d) => (activeSegment === d.data.name ? '#16202A' : 'rgba(22,32,42,0.16)'))
        .attr('stroke-width', (d) => (activeSegment === d.data.name ? 2.4 : 1));
    }

    function showTileTooltip(d, target) {
      const note =
        activeSegment === d.name
          ? 'Klik kotak ini untuk mereset filter segmen.'
          : 'Klik kotak untuk memfilter dashboard ke segmen ini.';
      showTooltip(
        buildTooltipHtml(
          d.name,
          [
            ['Jumlah booking', formatInt(d.bookings)],
            ['Porsi volume', formatPct(d.share)],
            ['Booking batal', formatInt(d.canceled)],
            ['Cancellation Rate', formatPct(d.rate)],
          ],
          note
        ),
        target
      );
    }
  }

  return { render };
}

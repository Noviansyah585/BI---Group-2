import * as d3 from 'd3';
import { createPanel } from '../components/panel.js';
import { anchorAt, hideTip, moveTip, showTip, tipHtml } from '../components/tooltip.js';
import { buildEntries, METRIC_ORDER } from '../data/metrics.js';
import { fmtInt } from '../utils/format.js';
import { ACCENT, INK, INK_2 } from '../utils/palette.js';

/**
 * V2: diagram pencar (scatter plot) wilayah Toronto.
 * Sumbu X = jumlah listing (skala logaritmik agar wilayah kecil dan padat terbaca sejajar).
 * Sumbu Y = metrik terpilih (K1, K4, atau K2 Estimasi; bila metrik = Jumlah listing, Y tetap K1 agar kedua sumbu tidak kembar).
 * Garis putus-putus = median X dan median Y untuk menandai kuadran prioritas (kanan atas).
 * Wilayah dengan 1 <= n < 5 disembunyikan sesuai aturan privasi.
 */
export function createScatterPanel(root, { metrics, meta, nbNames, actions }) {
  const controls = `<div class="seg" role="group" aria-label="Metrik sebaran dan peringkat wilayah">${METRIC_ORDER.map(
    (id) => `<button type="button" data-metric="${id}" aria-pressed="false">${metrics[id].tab}</button>`,
  ).join('')}</div>`;

  const panel = createPanel(root, {
    id: 'v2',
    title: 'Sebaran wilayah: jumlah listing vs metrik',
    unit: '',
    controlsHtml: controls,
    source: meta.attribution,
  });
  panel.setScope({
    follows: ['roomType', 'hostSegment'],
    ignores: ['year'],
    extra: 'Setiap titik mewakili satu wilayah (n ≥ ' + meta.parameters.PRIVACY_MIN_CELL_N + '). Klik titik untuk menyaring halaman.',
  });

  panel.root.querySelectorAll('[data-metric]').forEach((b) => {
    b.addEventListener('click', () => actions.setMetric(b.dataset.metric));
  });

  const minN = meta.parameters.PRIVACY_MIN_CELL_N;

  function render({ st, nbAgg }) {
    const activeMetric = metrics[st.metric];
    // Bila metrik adalah "Jumlah listing" (sudah di sumbu X), tampilkan K1 pada sumbu Y
    const yMetric = st.metric === 'count' ? metrics.k1 : activeMetric;

    panel.root.querySelectorAll('[data-metric]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.metric === st.metric));
    });
    panel.setTitle(`Sebaran wilayah: volume listing vs ${yMetric.title.toLowerCase()}`);
    panel.setUnit(`Sumbu X: jumlah listing (skala log) · Sumbu Y: ${yMetric.unit}`);

    const entries = buildEntries(nbNames, nbAgg, yMetric, minN);
    const points = entries
      .filter((e) => e.state === 'value')
      .map((e) => ({
        name: e.name,
        xVal: nbAgg.get(e.name).n_listing,
        yVal: e.value,
        n: e.n,
      }));

    if (!points.length) {
      panel.message(`Tidak ada wilayah dengan data yang cukup (n ≥ ${minN}) pada kombinasi filter ini.`, actions.reset);
      panel.setTable({ caption: 'Sebaran wilayah', columns: [], rows: [] });
      return;
    }

    const body = panel.body;
    body.innerHTML = '';
    const width = Math.max(320, body.clientWidth || 620);
    const height = 396;
    const margin = { top: 20, right: 24, bottom: 42, left: 56 };
    const iw = width - margin.left - margin.right;
    const ih = height - margin.top - margin.bottom;

    const xMin = Math.max(minN, d3.min(points, (d) => d.xVal) || minN);
    const xMax = Math.max(xMin * 2, d3.max(points, (d) => d.xVal) || 100);
    const x = d3.scaleLog().domain([xMin * 0.85, xMax * 1.15]).range([0, iw]).nice();

    const yMaxRaw = d3.max(points, (d) => d.yVal) || 0;
    const yTop = yMaxRaw > 0 ? yMaxRaw * 1.1 : 1;
    const y = d3.scaleLinear().domain([0, yTop]).range([ih, 0]).nice();

    const medX = d3.median(points, (d) => d.xVal);
    const medY = d3.median(points, (d) => d.yVal);

    const svg = d3
      .select(body)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr(
        'aria-label',
        `Diagram pencar ${points.length} wilayah Toronto: sumbu X jumlah listing, sumbu Y ${yMetric.title.toLowerCase()}.`,
      );

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Grid horizontal & vertikal
    g.append('g').attr('class', 'gridline').call(d3.axisLeft(y).ticks(5).tickSize(-iw).tickFormat(''));

    // Latar halus kuadran kanan atas (volume di atas median & metrik di atas median)
    if (yMaxRaw > 0 && medX != null && medY != null) {
      const qx = x(medX);
      const qy = y(medY);
      g.append('rect')
        .attr('x', qx)
        .attr('y', 0)
        .attr('width', Math.max(0, iw - qx))
        .attr('height', Math.max(0, qy))
        .attr('fill', '#e6eef3')
        .attr('opacity', 0.42);

      g.append('text')
        .attr('class', 'lbl-3 lbl-strong')
        .attr('x', iw - 6)
        .attr('y', 13)
        .attr('text-anchor', 'end')
        .attr('fill', ACCENT)
        .text('Volume tinggi & nilai di atas median');

      // Garis referensi median X & median Y
      g.append('line').attr('class', 'crosshair').attr('x1', qx).attr('x2', qx).attr('y1', 0).attr('y2', ih);
      g.append('line').attr('class', 'crosshair').attr('x1', 0).attr('x2', iw).attr('y1', qy).attr('y2', qy);

      g.append('text')
        .attr('class', 'lbl-3')
        .attr('x', qx + 4)
        .attr('y', ih - 5)
        .text(`Median ${fmtInt(medX)}`);
      g.append('text')
        .attr('class', 'lbl-3')
        .attr('x', 4)
        .attr('y', Math.max(11, qy - 5))
        .text(`Median ${yMetric.fmt(medY)}`);
    }

    // Sumbu
    const logTicks = [10, 20, 50, 100, 250, 500, 1000, 2500, 5000].filter(
      (v) => v >= x.domain()[0] && v <= x.domain()[1],
    );
    g.append('g')
      .attr('class', 'axis')
      .attr('transform', `translate(0,${ih})`)
      .call(
        d3
          .axisBottom(x)
          .tickValues(logTicks.length >= 2 ? logTicks : undefined)
          .ticks(5)
          .tickSizeOuter(0)
          .tickFormat((v) => fmtInt(v)),
      );

    g.append('g')
      .attr('class', 'axis')
      .call(
        d3
          .axisLeft(y)
          .ticks(5)
          .tickSizeOuter(0)
          .tickFormat((v) => (yMetric.id === 'k1' || yMetric.id === 'k2' ? `${Math.round(v * 100)}%` : fmtInt(v))),
      );

    g.append('text')
      .attr('class', 'axis-label')
      .attr('x', iw / 2)
      .attr('y', ih + 34)
      .attr('text-anchor', 'middle')
      .text('Jumlah listing per wilayah (skala logaritmik)');

    // Titik wilayah
    const isSel = (name) => st.neighbourhood === name;
    const isHighQuad = (d) => yMaxRaw > 0 && medX != null && medY != null && d.xVal >= medX && d.yVal >= medY;

    const tipFor = (d) =>
      tipHtml(
        d.name,
        [
          ['Jumlah listing', fmtInt(d.xVal)],
          [yMetric.title, yMetric.fmt(d.yVal)],
          ...(yMetric.nWord !== 'listing' ? [[`Dasar (${yMetric.nWord})`, fmtInt(d.n)]] : []),
        ],
        isSel(d.name) ? 'Klik untuk menghapus filter wilayah.' : 'Klik untuk menyaring halaman ke wilayah ini.',
      );

    const dots = g
      .selectAll('circle.dot')
      .data(points)
      .join('circle')
      .attr('class', 'dot hit')
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-pressed', (d) => String(isSel(d.name)))
      .attr('aria-label', (d) => `${d.name}: ${fmtInt(d.xVal)} listing, ${yMetric.title} ${yMetric.fmt(d.yVal)}`)
      .attr('cx', (d) => x(d.xVal))
      .attr('cy', (d) => y(d.yVal))
      .attr('r', (d) => (isSel(d.name) ? 7 : isHighQuad(d) ? 4.8 : 4))
      .attr('fill', (d) => (isSel(d.name) ? INK : isHighQuad(d) ? ACCENT : '#8a949d'))
      .attr('fill-opacity', (d) => (isSel(d.name) ? 1 : isHighQuad(d) ? 0.85 : 0.65))
      .attr('stroke', '#ffffff')
      .attr('stroke-width', (d) => (isSel(d.name) ? 2 : 1))
      .on('pointerenter', (evt, d) => {
        d3.select(evt.currentTarget).attr('r', 7.5).attr('fill-opacity', 1).raise();
        showTip(tipFor(d), evt);
      })
      .on('pointermove', moveTip)
      .on('pointerleave', (evt, d) => {
        const sel = isSel(d.name);
        d3.select(evt.currentTarget)
          .attr('r', sel ? 7 : isHighQuad(d) ? 4.8 : 4)
          .attr('fill-opacity', sel ? 1 : isHighQuad(d) ? 0.85 : 0.65);
        hideTip();
      })
      .on('focus', (evt, d) => {
        d3.select(evt.currentTarget).attr('r', 7.5).attr('fill-opacity', 1).raise();
        showTip(tipFor(d), anchorAt(svg.node(), margin.left + x(d.xVal), margin.top + y(d.yVal)));
      })
      .on('blur', (evt, d) => {
        const sel = isSel(d.name);
        d3.select(evt.currentTarget)
          .attr('r', sel ? 7 : isHighQuad(d) ? 4.8 : 4)
          .attr('fill-opacity', sel ? 1 : isHighQuad(d) ? 0.85 : 0.65);
        hideTip();
      })
      .on('click', (_evt, d) => {
        hideTip();
        actions.pickNeighbourhood(d.name);
      })
      .on('keydown', (evt, d) => {
        if (evt.key === 'Enter' || evt.key === ' ') {
          evt.preventDefault();
          hideTip();
          actions.pickNeighbourhood(d.name);
        }
      });

    dots.filter((d) => isSel(d.name)).raise();

    // Pelabelan langsung untuk maks 4 titik menonjol (wilayah terpilih + volume tertinggi + nilai Y tertinggi)
    const callouts = [];
    const seen = new Set();
    const pushCallout = (d) => {
      if (!d || seen.has(d.name)) return;
      seen.add(d.name);
      callouts.push(d);
    };
    if (st.neighbourhood !== 'ALL') pushCallout(points.find((d) => d.name === st.neighbourhood));
    const byX = points.slice().sort((a, b) => b.xVal - a.xVal);
    const byY = points.slice().sort((a, b) => b.yVal - a.yVal);
    pushCallout(byX[0]);
    pushCallout(byX[1]);
    pushCallout(byY[0]);

    const placed = [];
    for (const d of callouts) {
      const cx = x(d.xVal);
      const cy = y(d.yVal);
      const rightSide = cx < iw * 0.68;
      const lx = rightSide ? cx + 8 : cx - 8;
      let ly = Math.max(14, Math.min(ih - 8, cy - 4));
      if (placed.some((p) => Math.abs(p.ly - ly) < 14 && Math.abs(p.lx - lx) < 120)) continue;
      placed.push({ lx, ly });

      const shortName = d.name.length > 26 ? `${d.name.slice(0, 25)}…` : d.name;
      g.append('text')
        .attr('x', lx)
        .attr('y', ly)
        .attr('text-anchor', rightSide ? 'start' : 'end')
        .attr('font-size', '11px')
        .attr('font-weight', isSel(d.name) ? '700' : '600')
        .attr('fill', isSel(d.name) ? INK : INK_2)
        .attr('pointer-events', 'none')
        .style('paint-order', 'stroke')
        .style('stroke', '#ffffff')
        .style('stroke-width', '3px')
        .text(shortName);
    }

    const hiddenCount = entries.filter((e) => e.state === 'hidden').length;
    const noneCount = entries.filter((e) => e.state === 'none').length;
    const notes = [
      `Menampilkan ${fmtInt(points.length)} wilayah (n ≥ ${minN}).`,
      hiddenCount ? `${fmtInt(hiddenCount)} wilayah disembunyikan karena n < ${minN}.` : '',
      noneCount ? `${fmtInt(noneCount)} wilayah tanpa data pada filter ini.` : '',
      yMaxRaw > 0 && medX != null && medY != null
        ? 'Garis putus-putus menandai median (P50) lintas wilayah aktif, selaras dengan acuan M3 antarwilayah.'
        : '',
      st.metric === 'count' ? 'Karena jumlah listing sudah di sumbu X, sumbu Y menampilkan K1 agar hubungan volume dan intensitas komersial tetap terlihat.' : '',
      yMetric.estimate ? 'Okupansi adalah <b>Estimasi</b>; lihat penjelasan model pada kartu K2.' : '',
      yMetric.id === 'k4' ? 'Median dihitung dari histogram bin kecil (galat paling banyak satu bin).' : '',
    ]
      .filter(Boolean)
      .join(' ');
    panel.setNote(notes);

    panel.setTable({
      caption: `Sebaran wilayah: jumlah listing vs ${yMetric.title.toLowerCase()}`,
      columns: [
        { key: 'name', label: 'Wilayah' },
        { key: 'x', label: 'Listing', numeric: true },
        { key: 'y', label: yMetric.title, numeric: true },
      ],
      rows: entries
        .slice()
        .sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
        .map((e) => ({
          name: e.name,
          x: e.state === 'hidden' ? `n < ${minN}` : fmtInt(nbAgg.get(e.name)?.n_listing ?? 0),
          y: e.state === 'value' ? yMetric.fmt(e.value) : e.state === 'hidden' ? `n < ${minN}, disembunyikan` : 'tidak ada data',
        })),
    });
  }

  return { render };
}

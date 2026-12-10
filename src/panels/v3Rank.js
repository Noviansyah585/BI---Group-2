import * as d3 from 'd3';
import { createPanel } from '../components/panel.js';
import { anchorAt, hideTip, moveTip, showTip, tipHtml } from '../components/tooltip.js';
import { buildEntries } from '../data/metrics.js';
import { fmtInt } from '../utils/format.js';
import { ACCENT, INK } from '../utils/palette.js';

const TOP_N = 15;

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** V3: peringkat 15 wilayah menurut metrik yang sama dengan V2. */
export function createRankPanel(root, { metrics, meta, nbNames, actions }) {
  const panel = createPanel(root, {
    id: 'v3',
    title: 'Peringkat wilayah',
    unit: '',
    source: meta.attribution,
  });
  panel.setScope({
    follows: ['roomType', 'hostSegment'],
    ignores: ['year'],
    extra: 'Metrik mengikuti pilihan di panel sebaran wilayah. Wilayah terpilih diberi tanda.',
  });

  const minN = meta.parameters.PRIVACY_MIN_CELL_N;
  const names = nbNames;

  function render({ st, nbAgg }) {
    const metric = metrics[st.metric];
    panel.setTitle(`${TOP_N} wilayah teratas: ${metric.title.toLowerCase()}`);
    panel.setUnit(`${metric.unit}. Label n = ${metric.nWord} yang mendasari.`);

    const entries = buildEntries(names, nbAgg, metric, minN);
    const shown = entries.filter((e) => e.state === 'value').sort((a, b) => b.value - a.value);
    const top = shown.slice(0, TOP_N);

    if (!top.length) {
      panel.message(`Tidak ada wilayah dengan n ≥ ${minN} pada kombinasi filter ini.`, actions.reset);
      panel.setTable({ caption: 'Peringkat wilayah', columns: [], rows: [] });
      return;
    }

    const body = panel.body;
    body.innerHTML = '';
    const width = Math.max(300, body.clientWidth || 420);
    const compact = width < 440;
    const labelW = compact ? 118 : 168;
    const rightW = compact ? 92 : 112;
    const rowH = 27;
    const height = top.length * rowH + 8;
    const barMax = Math.max(40, width - labelW - rightW);
    const maxVal = d3.max(top, (d) => d.value) || 0;
    const x = d3.scaleLinear().domain([0, maxVal > 0 ? maxVal : 1]).range([0, barMax]);
    const maxChars = Math.floor(labelW / 6.6);

    const svg = d3
      .select(body)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'group')
      .attr('aria-label', `Peringkat ${top.length} wilayah menurut ${metric.title.toLowerCase()}`);

    const rows = svg
      .selectAll('g.row')
      .data(top)
      .join('g')
      .attr('class', 'row hit')
      .attr('transform', (_d, i) => `translate(0,${i * rowH + 4})`)
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-pressed', (d) => String(st.neighbourhood === d.name))
      .attr('aria-label', (d) => `${d.name}: ${metric.fmt(d.value)}, ${fmtInt(d.n)} ${metric.nWord}. Tekan Enter untuk menyaring wilayah.`);

    rows
      .append('rect')
      .attr('x', 0)
      .attr('y', -2)
      .attr('width', width)
      .attr('height', rowH - 2)
      .attr('rx', 3)
      .attr('fill', (d) => (st.neighbourhood === d.name ? '#e6eef3' : 'transparent'));

    rows
      .append('text')
      .attr('class', (d) => `lbl${st.neighbourhood === d.name ? ' lbl-strong' : ''}`)
      .attr('x', 6)
      .attr('y', 14)
      .text((d) => truncate(d.name, maxChars));

    rows
      .append('rect')
      .attr('x', labelW)
      .attr('y', 3)
      .attr('height', 15)
      .attr('rx', 2)
      .attr('width', (d) => Math.max(2, x(d.value)))
      .attr('fill', (d) => (st.neighbourhood === d.name ? INK : ACCENT));

    rows
      .append('text')
      .attr('class', 'lbl lbl-strong')
      .attr('x', (d) => labelW + Math.max(2, x(d.value)) + 6)
      .attr('y', 14)
      .text((d) => metric.fmt(d.value));

    rows
      .append('text')
      .attr('class', 'lbl-3')
      .attr('x', width - 4)
      .attr('text-anchor', 'end')
      .attr('y', 14)
      .text((d) => `n ${fmtInt(d.n)}`);

    const tipFor = (d, rank) =>
      tipHtml(
        d.name,
        [
          ['Peringkat', `${rank} dari ${shown.length} wilayah tampil`],
          [metric.title, metric.fmt(d.value)],
          [`Dasar (${metric.nWord})`, fmtInt(d.n)],
        ],
        st.neighbourhood === d.name ? 'Klik untuk menghapus filter wilayah.' : 'Klik untuk menyaring halaman ke wilayah ini.',
      );

    rows
      .on('pointerenter', (evt, d) => showTip(tipFor(d, top.indexOf(d) + 1), evt))
      .on('pointermove', moveTip)
      .on('pointerleave', hideTip)
      .on('focus', (evt, d) => {
        const i = top.indexOf(d);
        showTip(tipFor(d, i + 1), anchorAt(svg.node(), labelW + x(d.value), i * rowH + 18));
      })
      .on('blur', hideTip)
      .on('click', (_e, d) => {
        hideTip();
        actions.pickNeighbourhood(d.name);
      })
      .on('keydown', (e, d) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          hideTip();
          actions.pickNeighbourhood(d.name);
        }
      });

    // Catatan: wilayah terpilih di luar 15 teratas, dan wilayah yang tidak ditampilkan.
    const notes = [];
    if (st.neighbourhood !== 'ALL') {
      const idx = shown.findIndex((e) => e.name === st.neighbourhood);
      if (idx >= TOP_N) {
        const e = shown[idx];
        notes.push(`Wilayah terpilih <b>${st.neighbourhood}</b> berada di peringkat ${idx + 1} dari ${shown.length} (${metric.fmt(e.value)}, n ${fmtInt(e.n)}).`);
      } else if (idx === -1) {
        notes.push(`Wilayah terpilih <b>${st.neighbourhood}</b> tidak punya data yang cukup (n &lt; ${minN}) pada filter ini.`);
      }
    }
    const omitted = entries.length - shown.length;
    if (omitted > 0) {
      notes.push(`${fmtInt(omitted)} dari ${fmtInt(entries.length)} wilayah tidak masuk peringkat karena tanpa data atau n &lt; ${minN}.`);
    } else {
      notes.push(`Seluruh ${fmtInt(entries.length)} wilayah memenuhi syarat tampil (n ≥ ${minN}).`);
    }
    if (metric.estimate) notes.push('Okupansi adalah <b>Estimasi</b>.');
    panel.setNote(notes.join(' '));

    panel.setTable({
      caption: `${metric.title}: ${TOP_N} wilayah teratas`,
      columns: [
        { key: 'rank', label: 'Peringkat', numeric: true },
        { key: 'name', label: 'Wilayah' },
        { key: 'value', label: metric.title, numeric: true },
        { key: 'n', label: `Dasar (${metric.nWord})`, numeric: true },
      ],
      rows: top.map((e, i) => ({ rank: i + 1, name: e.name, value: metric.fmt(e.value), n: fmtInt(e.n) })),
    });
  }

  return { render };
}

import * as d3 from 'd3';
import { createPanel } from '../components/panel.js';
import { anchorAt, hideTip, moveTip, showTip, tipHtml } from '../components/tooltip.js';
import { isHidden } from '../data/aggregate.js';
import { fmtInt, fmtPct } from '../utils/format.js';
import { inkOn, ROOM_COLOR, ROOM_ORDER, ROOM_TEXT, tint } from '../utils/palette.js';

/**
 * V8: treemap komposisi tipe kamar lalu tipe properti (tanpa donat atau pie).
 * Luas kotak = jumlah listing; warna = tipe kamar (satu warna per tipe kamar).
 */
export function createCompositionPanel(root, { meta, actions }) {
  const minN = meta.parameters.PRIVACY_MIN_CELL_N;
  const panel = createPanel(root, {
    id: 'v8',
    title: 'Komposisi tipe kamar & properti (Sep 2026)',
    unit: 'luas kotak sebanding dengan jumlah listing; warna mengikuti tipe kamar',
    source: meta.attribution,
  });
  panel.setScope({
    follows: ['roomType', 'hostSegment'],
    ignores: ['neighbourhood'],
  });

  function render({ st, property }) {
    if (!property) return;
    panel.syncScope(st);
    const filtered = property.filter(
      (r) =>
        (st.roomType === 'ALL' || r.room_type === st.roomType) &&
        (st.hostSegment === 'ALL' || r.host_segment === st.hostSegment),
    );

    const byRoomProp = new Map();
    let total = 0;
    for (const r of filtered) {
      total += r.n_listing;
      let pm = byRoomProp.get(r.room_type);
      if (!pm) {
        pm = new Map();
        byRoomProp.set(r.room_type, pm);
      }
      const cur = pm.get(r.property_group) || { name: r.property_group, rt: r.room_type, n: 0, kom: 0 };
      cur.n += r.n_listing;
      cur.kom += r.n_komersial;
      pm.set(r.property_group, cur);
    }

    if (total === 0) {
      panel.message('Tidak ada listing pada kombinasi filter ini.', actions.reset);
      panel.setTable({ caption: 'Komposisi tipe kamar & properti', columns: [], rows: [] });
      return;
    }
    if (isHidden(total, minN)) {
      panel.message(`n < ${minN}, disembunyikan. Perluas filter untuk melihat komposisi properti.`, actions.reset);
      panel.setTable({ caption: 'Komposisi tipe kamar & properti', columns: [], rows: [] });
      return;
    }

    const roomChildren = ROOM_ORDER.filter((rt) => byRoomProp.has(rt))
      .map((rt) => ({
        name: rt,
        children: [...byRoomProp.get(rt).values()].sort((a, b) => b.n - a.n),
      }))
      .filter((g) => g.children.length > 0);

    const body = panel.body;
    body.innerHTML = '';

    // Kunci warna tipe kamar di atas treemap
    const keyRow = document.createElement('div');
    keyRow.className = 'keyrow';
    keyRow.style.marginTop = '0';
    keyRow.style.marginBottom = '10px';
    keyRow.innerHTML = roomChildren
      .map((rc) => {
        const rn = d3.sum(rc.children, (c) => c.n);
        return `<span class="key-item"><i class="key-swatch" style="background:${ROOM_COLOR[rc.name]}"></i>${rc.name} (${fmtPct(rn / total)})</span>`;
      })
      .join('');
    body.appendChild(keyRow);

    const width = Math.max(300, body.clientWidth || 620);
    const height = 310;

    const hierarchy = d3
      .hierarchy({ name: 'Toronto', children: roomChildren })
      .sum((d) => d.n || 0)
      .sort((a, b) => b.value - a.value);

    d3
      .treemap()
      .tile(d3.treemapSquarify)
      .size([width, height])
      .paddingOuter(3)
      .paddingTop(18)
      .paddingInner(2)
      .round(true)(hierarchy);

    const svg = d3
      .select(body)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr('aria-label', 'Treemap komposisi tipe kamar dan tipe properti');

    const defs = svg.append('defs');

    // Wadah grup tipe kamar
    const groups = svg
      .selectAll('g.tm-group')
      .data(hierarchy.children || [])
      .join('g')
      .attr('class', 'tm-group');

    groups
      .append('rect')
      .attr('x', (d) => d.x0)
      .attr('y', (d) => d.y0)
      .attr('width', (d) => Math.max(0, d.x1 - d.x0))
      .attr('height', (d) => Math.max(0, d.y1 - d.y0))
      .attr('rx', 3)
      .attr('fill', (d) => tint(ROOM_COLOR[d.data.name], 0.88))
      .attr('stroke', (d) => tint(ROOM_COLOR[d.data.name], 0.45))
      .attr('stroke-width', 1);

    groups
      .filter((d) => d.x1 - d.x0 >= 68 && d.y1 - d.y0 >= 22)
      .append('text')
      .attr('x', (d) => d.x0 + 6)
      .attr('y', (d) => d.y0 + 13)
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('fill', (d) => ROOM_TEXT[d.data.name])
      .text((d) => d.data.name);

    // Daun tipe properti
    const leaves = hierarchy.leaves();
    leaves.forEach((d, i) => {
      defs
        .append('clipPath')
        .attr('id', `v8-clip-${i}`)
        .append('rect')
        .attr('x', 3)
        .attr('y', 2)
        .attr('width', Math.max(0, d.x1 - d.x0 - 6))
        .attr('height', Math.max(0, d.y1 - d.y0 - 4));
    });

    const tileG = svg
      .selectAll('g.tm-leaf')
      .data(leaves)
      .join('g')
      .attr('class', 'tm-leaf')
      .attr('transform', (d) => `translate(${d.x0},${d.y0})`);

    const shadeOf = (d) => {
      const base = ROOM_COLOR[d.data.rt];
      const sibs = d.parent.children || [];
      const rank = sibs.indexOf(d);
      const t = Math.min(0.62, rank * 0.11);
      return tint(base, t);
    };

    const rects = tileG
      .append('rect')
      .attr('class', 'hit')
      .attr('tabindex', 0)
      .attr('role', 'graphics-symbol')
      .attr('aria-label', (d) => `${d.data.rt}, ${d.data.name}: ${fmtInt(d.data.n)} listing (${fmtPct(d.data.n / total)})`)
      .attr('width', (d) => Math.max(0, d.x1 - d.x0))
      .attr('height', (d) => Math.max(0, d.y1 - d.y0))
      .attr('rx', 2)
      .attr('fill', shadeOf)
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1);

    const tipFor = (d) =>
      tipHtml(`${d.data.name}`, [
        ['Tipe kamar', d.data.rt, ROOM_COLOR[d.data.rt]],
        ['Jumlah listing', fmtInt(d.data.n)],
        ['Porsi total', fmtPct(d.data.n / total)],
        ['Berpotensi komersial', fmtPct(d.data.n ? d.data.kom / d.data.n : null)],
      ]);

    rects
      .on('pointerenter', (evt, d) => {
        rects.attr('opacity', (o) => (o === d ? 1 : 0.72));
        showTip(tipFor(d), evt);
      })
      .on('pointermove', moveTip)
      .on('pointerleave', () => {
        rects.attr('opacity', 1);
        hideTip();
      })
      .on('focus', (_evt, d) => {
        rects.attr('opacity', (o) => (o === d ? 1 : 0.72));
        showTip(tipFor(d), anchorAt(svg.node(), (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2));
      })
      .on('blur', () => {
        rects.attr('opacity', 1);
        hideTip();
      });

    // Label rapi terklip
    tileG.each(function (d, i) {
      const w = d.x1 - d.x0;
      const h = d.y1 - d.y0;
      if (w < 68 || h < 28) return;
      const fill = shadeOf(d);
      const ink = inkOn(fill);
      const lg = d3.select(this).append('g').attr('clip-path', `url(#v8-clip-${i})`).attr('pointer-events', 'none');

      const maxChars = Math.max(6, Math.floor((w - 14) / (w > 140 ? 6.8 : 6.2)));
      const shortLbl = d.data.name.length > maxChars ? `${d.data.name.slice(0, maxChars - 1)}…` : d.data.name;

      lg.append('text')
        .attr('x', 7)
        .attr('y', 16)
        .attr('font-size', w > 140 ? '12px' : '11px')
        .attr('font-weight', '600')
        .attr('fill', ink)
        .text(shortLbl);

      if (h >= 42 && w >= 80) {
        lg.append('text')
          .attr('x', 7)
          .attr('y', 32)
          .attr('font-size', '11px')
          .attr('fill', ink)
          .attr('opacity', 0.9)
          .text(`${fmtInt(d.data.n)} (${fmtPct(d.data.n / total)})`);
      }
    });

    panel.setNote(
      'Menampilkan 10 tipe properti terbanyak; kategori properti selebihnya digabung dalam "Lainnya". Klik tombol "Lihat data" untuk melihat rincian semua kombinasi termasuk kotak kecil.',
    );

    const flatRows = leaves
      .slice()
      .sort((a, b) => b.data.n - a.data.n)
      .map((d) => ({
        rt: d.data.rt,
        pg: d.data.name,
        n: fmtInt(d.data.n),
        share: fmtPct(d.data.n / total),
        kom: fmtPct(d.data.n ? d.data.kom / d.data.n : null),
      }));

    panel.setTable({
      caption: 'Komposisi tipe kamar dan kelompok properti',
      columns: [
        { key: 'rt', label: 'Tipe kamar' },
        { key: 'pg', label: 'Kelompok properti' },
        { key: 'n', label: 'Listing', numeric: true },
        { key: 'share', label: 'Porsi', numeric: true },
        { key: 'kom', label: 'Berpotensi komersial', numeric: true },
      ],
      rows: flatRows,
    });
  }

  return { render };
}

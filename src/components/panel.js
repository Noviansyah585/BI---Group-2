import { esc } from './tooltip.js';

const FILTER_NAME = {
  roomType: 'tipe kamar',
  hostSegment: 'segmen host',
  neighbourhood: 'wilayah',
  year: 'tahun',
};

function scopeHtml({ follows = [], ignores = [], extra = '' }) {
  const parts = [];
  if (follows.length) {
    parts.push(`<span><b>Mengikuti filter:</b> ${follows.map((k) => FILTER_NAME[k]).join(', ')}</span>`);
  }
  if (ignores.length) {
    parts.push(`<span class="scope-off"><b>Tidak terpengaruh filter:</b> ${ignores.map((k) => FILTER_NAME[k]).join(', ')}</span>`);
  }
  if (extra) parts.push(`<span>${esc(extra)}</span>`);
  return parts.join('');
}

/**
 * Kerangka panel standar: judul, satuan, pernyataan cakupan filter, badan grafik,
 * tabel data (Lihat data), catatan, dan baris sumber.
 */
export function createPanel(root, { id, title, unit = '', controlsHtml = '', note = '', source = '' }) {
  root.classList.add('panel');
  root.setAttribute('aria-labelledby', `${id}-title`);
  const tableId = `${id}-table`;
  root.innerHTML = `
    <header class="panel-head">
      <div class="panel-titles">
        <h2 class="panel-title" id="${id}-title">${esc(title)}</h2>
        <p class="panel-unit" data-role="unit">${esc(unit)}</p>
      </div>
      <div class="panel-tools">
        ${controlsHtml}
        <button type="button" class="btn btn-quiet" data-role="toggle-table" aria-expanded="false" aria-controls="${tableId}">Lihat data</button>
      </div>
    </header>
    <p class="panel-scope" data-role="scope"></p>
    <div class="panel-body" data-role="body"></div>
    <div class="panel-table" id="${tableId}" data-role="table" hidden></div>
    <footer class="panel-foot">
      <p class="panel-note" data-role="note">${note}</p>
      <p class="panel-source" data-role="source">${esc(source)}</p>
    </footer>
  `;

  const q = (role) => root.querySelector(`[data-role="${role}"]`);
  const body = q('body');
  const tableEl = q('table');
  const toggle = q('toggle-table');
  let tableSpec = null;
  let tableOpen = false;

  function paintTable() {
    if (!tableOpen) return;
    if (!tableSpec || !tableSpec.rows.length) {
      tableEl.innerHTML = '<p class="table-empty">Tidak ada baris data pada filter aktif.</p>';
      return;
    }
    const { caption, columns, rows } = tableSpec;
    const head = columns.map((c) => `<th scope="col"${c.numeric ? ' class="num"' : ''}>${esc(c.label)}</th>`).join('');
    const bodyRows = rows
      .map(
        (r) =>
          `<tr>${columns
            .map((c) => `<td${c.numeric ? ' class="num"' : ''}>${esc(r[c.key] ?? '—')}</td>`)
            .join('')}</tr>`,
      )
      .join('');
    tableEl.innerHTML = `<table class="data-table"><caption>${esc(caption)}</caption><thead><tr>${head}</tr></thead><tbody>${bodyRows}</tbody></table>`;
  }

  toggle.addEventListener('click', () => {
    tableOpen = !tableOpen;
    toggle.setAttribute('aria-expanded', String(tableOpen));
    toggle.textContent = tableOpen ? 'Sembunyikan data' : 'Lihat data';
    tableEl.hidden = !tableOpen;
    paintTable();
  });

  return {
    root,
    body,
    setUnit: (t) => {
      q('unit').textContent = t;
    },
    setTitle: (t) => {
      root.querySelector('.panel-title').textContent = t;
    },
    setScope: (spec) => {
      q('scope').innerHTML = scopeHtml(spec);
    },
    setNote: (html) => {
      q('note').innerHTML = html;
    },
    setTable: (spec) => {
      tableSpec = spec;
      paintTable();
    },
    message: (text, onReset) => {
      body.innerHTML = `<div class="empty" role="status"><p>${esc(text)}</p>${
        onReset ? '<button type="button" class="btn" data-act="reset">Reset filter</button>' : ''
      }</div>`;
      const btn = body.querySelector('[data-act="reset"]');
      if (btn && onReset) btn.addEventListener('click', onReset);
      tableSpec = null;
      paintTable();
    },
  };
}

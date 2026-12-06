import { escapeHtml } from './tooltip.js';

const TABLE_ICON = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><line x1="1.5" y1="6.5" x2="14.5" y2="6.5"/><line x1="6" y1="6.5" x2="6" y2="13.5"/></svg>`;

/**
 * Membangun kerangka panel standar: judul, subjudul/satuan, kontrol opsional,
 * tombol "Lihat data" (tabel aksesibel inline), area legenda, kanvas grafik, dan catatan sumber.
 */
export function initPanelChrome(panelEl, { id, title, subtitle, note, controlsHtml = '' }) {
  const tableId = `${id}-data-table`;
  panelEl.innerHTML = `
    <div class="panel-head">
      <div class="panel-title-group">
        <h2 class="panel-title">${escapeHtml(title)}</h2>
        <p class="panel-subtitle">${escapeHtml(subtitle)}</p>
      </div>
      <div class="panel-controls">
        ${controlsHtml}
        <button type="button" class="btn-data" aria-expanded="false" aria-controls="${tableId}">
          ${TABLE_ICON}
          <span>Lihat data</span>
        </button>
      </div>
    </div>
    <div class="panel-legend" data-role="legend"></div>
    <div class="panel-chart" data-role="chart"></div>
    <div class="panel-table-wrap" id="${tableId}" data-role="table" hidden></div>
    <p class="panel-note" data-role="note">${escapeHtml(note)}</p>
  `;

  const btnData = panelEl.querySelector('.btn-data');
  const tableWrap = panelEl.querySelector('[data-role="table"]');
  btnData.addEventListener('click', () => {
    const next = btnData.getAttribute('aria-expanded') !== 'true';
    btnData.setAttribute('aria-expanded', String(next));
    tableWrap.hidden = !next;
    btnData.querySelector('span').textContent = next ? 'Sembunyikan data' : 'Lihat data';
  });

  return {
    panelEl,
    legendEl: panelEl.querySelector('[data-role="legend"]'),
    chartEl: panelEl.querySelector('[data-role="chart"]'),
    tableEl: tableWrap,
    noteEl: panelEl.querySelector('[data-role="note"]'),
    subtitleEl: panelEl.querySelector('.panel-subtitle'),
  };
}

/**
 * Merender tabel data semantik di dalam kontainer "Lihat data".
 * columns: [{ key, label, numeric?: boolean, format?: fn }]
 */
export function renderDataTable(tableEl, caption, columns, rows) {
  if (!rows || rows.length === 0) {
    tableEl.innerHTML = `<p style="margin:0;color:var(--ink-muted);font-size:0.8125rem;">Tidak ada baris data pada filter aktif.</p>`;
    return;
  }
  const thead = columns
    .map((c) => `<th scope="col" class="${c.numeric ? 'num' : ''}">${escapeHtml(c.label)}</th>`)
    .join('');
  const tbody = rows
    .map((row) => {
      const cells = columns
        .map((c) => {
          const val = c.format ? c.format(row[c.key], row) : row[c.key];
          return `<td class="${c.numeric ? 'num' : ''}">${escapeHtml(val ?? '—')}</td>`;
        })
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  tableEl.innerHTML = `
    <table class="data-table">
      <caption style="text-align:left;font-weight:600;color:var(--ink-secondary);margin-bottom:6px;">${escapeHtml(caption)}</caption>
      <thead><tr>${thead}</tr></thead>
      <tbody>${tbody}</tbody>
    </table>
  `;
}

export function renderEmptyState(chartEl, message, onReset) {
  chartEl.innerHTML = `
    <div class="empty-state" role="status">
      <p>${escapeHtml(message)}</p>
      ${onReset ? '<button type="button" class="btn-secondary" data-action="reset">Reset filter</button>' : ''}
    </div>
  `;
  if (onReset) {
    const btn = chartEl.querySelector('[data-action="reset"]');
    if (btn) btn.addEventListener('click', onReset);
  }
}

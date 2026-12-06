/**
 * Tooltip global berposisi fixed agar tidak terpotong oleh kontainer panel,
 * mendukung pointer (hover/move) maupun fokus keyboard (Tab / Escape).
 */

let tooltipEl = null;

function ensureTooltip() {
  if (tooltipEl) return tooltipEl;
  tooltipEl = document.createElement('div');
  tooltipEl.className = 'chart-tooltip';
  tooltipEl.setAttribute('role', 'tooltip');
  tooltipEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tooltipEl);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideTooltip();
  });

  return tooltipEl;
}

function positionTooltip(clientX, clientY) {
  const el = ensureTooltip();
  const pad = 14;
  const rect = el.getBoundingClientRect();
  let x = clientX + pad;
  let y = clientY - rect.height / 2;

  if (x + rect.width > window.innerWidth - 10) {
    x = clientX - rect.width - pad;
  }
  if (x < 10) x = 10;
  if (y < 10) y = 10;
  if (y + rect.height > window.innerHeight - 10) {
    y = window.innerHeight - rect.height - 10;
  }

  el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
}

export function showTooltip(html, eventOrElement) {
  const el = ensureTooltip();
  el.innerHTML = html;
  el.classList.add('visible');
  el.setAttribute('aria-hidden', 'false');

  if (eventOrElement && typeof eventOrElement.clientX === 'number') {
    positionTooltip(eventOrElement.clientX, eventOrElement.clientY);
  } else if (eventOrElement && typeof eventOrElement.getBoundingClientRect === 'function') {
    const r = eventOrElement.getBoundingClientRect();
    positionTooltip(r.left + r.width / 2, r.top);
  }
}

export function moveTooltip(event) {
  if (!tooltipEl || !tooltipEl.classList.contains('visible')) return;
  positionTooltip(event.clientX, event.clientY);
}

export function hideTooltip() {
  if (!tooltipEl) return;
  tooltipEl.classList.remove('visible');
  tooltipEl.setAttribute('aria-hidden', 'true');
}

export function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildTooltipHtml(title, rows, note = null) {
  const body = rows
    .map(
      ([label, value]) =>
        `<div class="tooltip-row"><span class="tooltip-label">${escapeHtml(label)}</span><span class="tooltip-val">${escapeHtml(value)}</span></div>`
    )
    .join('');
  const noteHtml = note ? `<div class="tooltip-note">${escapeHtml(note)}</div>` : '';
  return `<div class="tooltip-title">${escapeHtml(title)}</div>${body}${noteHtml}`;
}

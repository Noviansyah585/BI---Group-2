/**
 * Tooltip tunggal berposisi fixed (tidak terpotong kontainer panel).
 * Bisa dipicu pointer maupun fokus keyboard (anchorAt mengubah koordinat SVG menjadi koordinat layar).
 */
let el = null;

function ensure() {
  if (el) return el;
  el = document.createElement('div');
  el.className = 'tip';
  el.setAttribute('role', 'tooltip');
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideTip();
  });
  return el;
}

function place(clientX, clientY) {
  const t = ensure();
  const gap = 14;
  const r = t.getBoundingClientRect();
  let x = clientX + gap;
  let y = clientY - r.height / 2;
  if (x + r.width > window.innerWidth - 8) x = clientX - r.width - gap;
  x = Math.max(8, x);
  y = Math.max(8, Math.min(y, window.innerHeight - r.height - 8));
  t.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
}

export function showTip(html, anchor) {
  const t = ensure();
  t.innerHTML = html;
  t.classList.add('on');
  t.setAttribute('aria-hidden', 'false');
  if (anchor && typeof anchor.clientX === 'number') {
    place(anchor.clientX, anchor.clientY);
  } else if (anchor && anchor.getBoundingClientRect) {
    const b = anchor.getBoundingClientRect();
    place(b.left + b.width / 2, b.top + b.height / 2);
  }
}

export function moveTip(evt) {
  if (el && el.classList.contains('on')) place(evt.clientX, evt.clientY);
}

export function hideTip() {
  if (!el) return;
  el.classList.remove('on');
  el.setAttribute('aria-hidden', 'true');
}

/** Koordinat layar untuk titik (x, y) di dalam elemen SVG, dipakai saat fokus keyboard. */
export function anchorAt(svgNode, x, y) {
  const b = svgNode.getBoundingClientRect();
  return { clientX: b.left + x, clientY: b.top + y };
}

export function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** rows: [[label, value, swatchColor?]] */
export function tipHtml(title, rows = [], note = '') {
  const body = rows
    .map(([label, value, swatch]) => {
      const dot = swatch ? `<i class="tip-dot" style="background:${swatch}"></i>` : '';
      return `<div class="tip-row"><span class="tip-k">${dot}${esc(label)}</span><span class="tip-v">${esc(value)}</span></div>`;
    })
    .join('');
  return `<div class="tip-title">${esc(title)}</div>${body}${note ? `<div class="tip-note">${esc(note)}</div>` : ''}`;
}

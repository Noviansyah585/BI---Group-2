import { esc, showTip, hideTip, tipHtml } from '../components/tooltip.js';
import { isHidden } from '../data/aggregate.js';
import { fmtCompact, fmtDec1, fmtInt, fmtPct, fmtSigned } from '../utils/format.js';

const TARGET_KEY = {
  k1: 'k1_commercial_share',
  k2: 'k2_est_occupancy',
  k3: 'k3_est_revenue_total',
  k4: 'k4_median_price',
  k5: 'k5_avg_availability',
  k6: 'k6_no_license_share',
};

function modelExplanation(meta) {
  const p = meta.parameters;
  const [lo, hi] = p.REVIEW_RATE_SENSITIVITY;
  return {
    title: 'Model estimasi (asumsi Inside Airbnb)',
    rows: [
      ['Perkiraan pemesanan', `ulasan 12 bulan ÷ ${p.REVIEW_RATE}`],
      ['Lama inap', `maks(${p.DEFAULT_STAY} malam, minimum_nights)`],
      ['Okupansi', `pemesanan × lama inap ÷ 365, maks ${fmtPct(p.OCC_CAP)}`],
      ['Pendapatan', `okupansi × 365 × harga (0 < harga ≤ ${fmtDec1(p.PRICE_CAP)})`],
      ['Ringkasan K3', 'Total & rata-rata per listing dari kubus aditif (sum ÷ n)'],
      ['Sensitivitas', `tingkat ulasan ${lo} sampai ${hi}`],
    ],
    note: 'Okupansi dan pendapatan tidak teramati; ini perkiraan berbasis asumsi, bukan fakta.',
  };
}

/**
 * V0: enam KPI. Hasil (K1–K3) lalu Pendorong (K4–K6).
 * `now` = nilai dalam filter, `all` = seluruh Toronto sebagai pembanding.
 */
export function renderKpi(el, { now, all, filtered, meta }) {
  const minN = meta.parameters.PRIVACY_MIN_CELL_N;
  const cur = meta.currency_label;
  const targets = meta.targets || {};
  const hidden = isHidden(now.n, minN);
  const empty = now.n === 0;

  const targetLine = (key, fmt) => {
    const v = targets[TARGET_KEY[key]];
    return v == null ? 'Target C3 (Opsi B: M3 antarwilayah) — menunggu konfirmasi asdos' : `Target: ${fmt(v)}`;
  };

  const pointDelta = (a, b) => (a == null || b == null ? null : (a - b) * 100);
  const baseLine = (txt, deltaTxt) =>
    `<p class="kpi-line kpi-base">Seluruh Toronto <b>${txt}</b>${filtered && deltaTxt ? ` · ${deltaTxt}` : ''}</p>`;

  const items = [
    {
      key: 'k1',
      kind: 'Hasil',
      name: 'K1 Proporsi listing berpotensi komersial',
      value: fmtPct(now.k1).replace('%', ''),
      unit: '%',
      lines: [
        `${fmtInt(now.nKomersial)} dari ${fmtInt(now.n)} listing`,
        `Rumah utuh dengan host ≥ ${meta.parameters.HOST_MULTI_THRESHOLD} listing`,
      ],
      base: baseLine(fmtPct(all.k1), `${fmtSigned(pointDelta(now.k1, all.k1))} poin`),
      target: targetLine('k1', fmtPct),
    },
    {
      key: 'k2',
      kind: 'Hasil',
      estimate: true,
      name: 'K2 Okupansi',
      value: fmtPct(now.k2).replace('%', ''),
      unit: '%',
      lines: [
        `Rentang sensitivitas ${fmtPct(now.k2Low)} sampai ${fmtPct(now.k2High)}`,
        'Perkiraan dari ulasan 12 bulan terakhir',
      ],
      base: baseLine(fmtPct(all.k2), `${fmtSigned(pointDelta(now.k2, all.k2))} poin`),
      target: targetLine('k2', fmtPct),
    },
    {
      key: 'k3',
      kind: 'Hasil',
      estimate: true,
      name: 'K3 Pendapatan tahunan',
      value: fmtCompact(now.k3Total),
      unit: cur,
      lines: [
        `Rata-rata ${fmtCompact(now.k3Mean)} per listing (kubus aditif)`,
        `Dari ${fmtInt(now.nRevenue)} listing berharga valid`,
      ],
      base: baseLine(
        fmtCompact(all.k3Total),
        all.k3Total ? `porsi ${fmtPct((now.k3Total || 0) / all.k3Total)}` : '',
      ),
      target: targetLine('k3', fmtCompact),
    },
    {
      key: 'k4',
      kind: 'Pendorong',
      name: 'K4 Median harga per malam',
      value: fmtDec1(now.k4),
      unit: `${cur} / malam`,
      lines: [
        `Dari ${fmtInt(now.nPrice)} listing berharga valid`,
        `Harga tayang · aproksimasi bin ${meta.parameters.PRICE_BIN_WIDTH} (galat maks 1 bin)`,
      ],
      base: baseLine(fmtDec1(all.k4), `${fmtSigned(now.k4 != null && all.k4 != null ? now.k4 - all.k4 : null)}`),
      target: targetLine('k4', fmtDec1),
    },
    {
      key: 'k5',
      kind: 'Pendorong',
      name: 'K5 Ketersediaan 365 hari',
      value: fmtDec1(now.k5),
      unit: 'hari / tahun',
      lines: ['Rata-rata hari dibuka untuk sewa', 'Terpesan dan diblokir host tidak terbedakan'],
      base: baseLine(fmtDec1(all.k5), `${fmtSigned(now.k5 != null && all.k5 != null ? now.k5 - all.k5 : null)} hari`),
      target: targetLine('k5', fmtDec1),
    },
    {
      key: 'k6',
      kind: 'Pendorong',
      name: 'K6 Tanpa nomor lisensi tercantum',
      value: fmtPct(now.k6).replace('%', ''),
      unit: '%',
      lines: [`${fmtInt(now.nTanpaLisensi)} dari ${fmtInt(now.n)} listing`, 'Indikator kelengkapan data'],
      base: baseLine(fmtPct(all.k6), `${fmtSigned(pointDelta(now.k6, all.k6))} poin`),
      target: targetLine('k6', fmtPct),
    },
  ];

  el.innerHTML = items
    .map((it) => {
      const estimateChip = it.estimate
        ? `<span class="est-tag"><span class="est-chip">Estimasi</span><button type="button" class="info-btn" data-info="${it.key}" aria-label="Penjelasan model estimasi ${it.key.toUpperCase()}">i</button></span>`
        : '';

      let valueHtml;
      let lines;
      let base = it.base;
      if (empty) {
        valueHtml = '<p class="kpi-value is-muted">Tidak ada listing<br />pada filter ini</p>';
        lines = '';
        base = '';
      } else if (hidden) {
        valueHtml = `<p class="kpi-value is-muted">n &lt; ${minN},<br />disembunyikan</p>`;
        lines = '<p class="kpi-line">Agregat di bawah batas privasi</p>';
        base = '';
      } else {
        valueHtml = `<p class="kpi-value">${esc(it.value)}<small>${esc(it.unit)}</small></p>`;
        lines = it.lines.map((l) => `<p class="kpi-line">${esc(l)}</p>`).join('');
      }

      return `
        <article class="kpi-item" aria-label="${esc(it.name)}">
          <div class="kpi-head">
            <h3 class="kpi-name">${esc(it.name)}</h3>
            <span class="kpi-kind">${it.kind}</span>
          </div>
          ${estimateChip}
          ${valueHtml}
          ${lines}
          ${base}
          <p class="kpi-target">${esc(it.target)}</p>
        </article>`;
    })
    .join('');

  el.querySelectorAll('.info-btn').forEach((btn) => {
    const show = () => {
      const m = modelExplanation(meta);
      showTip(tipHtml(m.title, m.rows, m.note), btn);
    };
    btn.addEventListener('mouseenter', show);
    btn.addEventListener('focus', show);
    btn.addEventListener('mouseleave', hideTip);
    btn.addEventListener('blur', hideTip);
  });
}

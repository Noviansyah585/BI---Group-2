import { escapeHtml } from '../components/tooltip.js';
import { formatCompactNumber, formatDec1, formatInt, formatPct } from '../utils/format.js';
import { COLORS } from '../utils/palette.js';

function formatTargetLine(targetValue, formatter, unitSuffix = '') {
  if (targetValue == null) {
    return 'Baseline/target belum ditetapkan';
  }
  return `Target: ${formatter(targetValue)}${unitSuffix}`;
}

function renderKpiCell(c) {
  const meterHtml =
    c.meterPct != null
      ? `<div class="kpi-meter" aria-hidden="true"><div class="kpi-meter-fill" style="width:${Math.max(0, Math.min(100, c.meterPct)).toFixed(1)}%;background:${c.dot};"></div></div>`
      : '';

  return `
    <div class="kpi-cell">
      <div class="kpi-header">
        <h3 class="kpi-title">${escapeHtml(c.title)}</h3>
        <span class="kpi-dot" style="background:${c.dot};" aria-hidden="true"></span>
      </div>
      <div class="kpi-value">${escapeHtml(c.value)}</div>
      <div class="kpi-unit">${escapeHtml(c.unit)}</div>
      ${meterHtml}
      <div class="kpi-sub">${escapeHtml(c.sub)}</div>
      <div class="kpi-target">${escapeHtml(c.target)}</div>
    </div>
  `;
}

export function renderV0KpiCards(containerEl, kpis, meta) {
  const targets = meta?.targets || {};
  const hasData = kpis.bookingsRaw > 0;
  const totalPotentialRev = kpis.pendapatanHilang + kpis.realizedRevenue;
  const lostRevShare = totalPotentialRev > 0 ? (kpis.pendapatanHilang / totalPotentialRev) * 100 : null;
  const realizedRevShare = totalPotentialRev > 0 ? (kpis.realizedRevenue / totalPotentialRev) * 100 : null;

  const outcomeCards = [
    {
      title: 'Cancellation Rate',
      dot: COLORS.canceled,
      value: hasData ? formatPct(kpis.cancellationRate) : '—',
      unit: 'persen dari total booking',
      meterPct: hasData && kpis.cancellationRate != null ? kpis.cancellationRate * 100 : null,
      sub: hasData
        ? `${formatInt(kpis.canceledScaled)} batal dari ${formatInt(kpis.bookingsScaled)} booking`
        : 'Tidak ada booking pada filter aktif',
      target: formatTargetLine(targets.cancellation_rate, formatPct),
    },
    {
      title: 'Pendapatan Hilang',
      dot: COLORS.canceled,
      value: hasData ? formatCompactNumber(kpis.pendapatanHilang) : '—',
      unit: 'satuan mata uang dataset',
      meterPct: hasData ? lostRevShare : null,
      sub: hasData
        ? `Eksak: ${formatInt(kpis.pendapatanHilang)}${lostRevShare != null ? ` (${formatPct(lostRevShare / 100)} potensi)` : ''}`
        : 'Tidak ada booking pada filter aktif',
      target: formatTargetLine(targets.pendapatan_hilang, formatCompactNumber),
    },
    {
      title: 'Realized Revenue',
      dot: COLORS.checkOut,
      value: hasData ? formatCompactNumber(kpis.realizedRevenue) : '—',
      unit: 'satuan mata uang dataset',
      meterPct: hasData ? realizedRevShare : null,
      sub: hasData
        ? `Eksak: ${formatInt(kpis.realizedRevenue)} (${formatInt(kpis.checkOutScaled)} Check-Out)`
        : 'Tidak ada booking pada filter aktif',
      target: formatTargetLine(targets.realized_revenue, formatCompactNumber),
    },
  ];

  const driverCards = [
    {
      title: 'Rata-rata Lead Time',
      dot: COLORS.hotels['City Hotel'],
      value: hasData && kpis.leadTimeAll != null ? `${formatDec1(kpis.leadTimeAll)} hari` : '—',
      unit: 'jarak pesan ke kedatangan',
      meterPct: null,
      sub: hasData
        ? `Batal: ${kpis.leadTimeCanceled != null ? `${formatDec1(kpis.leadTimeCanceled)} hr` : '—'} · Tidak batal: ${kpis.leadTimeNotCanceled != null ? `${formatDec1(kpis.leadTimeNotCanceled)} hr` : '—'}`
        : 'Tidak ada booking pada filter aktif',
      target: formatTargetLine(targets.lead_time_avg, formatDec1, ' hari'),
    },
    {
      title: 'Average Daily Rate (ADR)',
      dot: COLORS.hotels['Resort Hotel'],
      value: hasData && kpis.adr != null ? formatDec1(kpis.adr) : '—',
      unit: 'satuan mata uang dataset / malam',
      meterPct: null,
      sub: hasData
        ? `Dari ${formatInt(kpis.adrNCoScaled)} booking Check-Out (ADR > 0)`
        : 'Tidak ada booking pada filter aktif',
      target: formatTargetLine(targets.adr, formatDec1),
    },
    {
      title: 'Lead Time Panjang (> 90 hr)',
      dot: COLORS.noShow,
      value: hasData ? formatPct(kpis.leadLongShare) : '—',
      unit: 'proporsi booking > 90 hari',
      meterPct: hasData && kpis.leadLongShare != null ? kpis.leadLongShare * 100 : null,
      sub: hasData
        ? `${formatInt(kpis.leadLongScaled)} dari ${formatInt(kpis.bookingsScaled)} booking`
        : 'Tidak ada booking pada filter aktif',
      target: formatTargetLine(targets.lead_long_share, formatPct),
    },
  ];

  containerEl.innerHTML = `
    <div class="kpi-group">
      <div class="kpi-group-head">
        <span>Indikator Hasil (Outcome)</span>
        <span>Pembatalan &amp; Pendapatan</span>
      </div>
      <div class="kpi-group-cells">
        ${outcomeCards.map(renderKpiCell).join('')}
      </div>
    </div>
    <div class="kpi-group">
      <div class="kpi-group-head">
        <span>Indikator Pendorong (Driver)</span>
        <span>Lead Time &amp; Tarif Harian</span>
      </div>
      <div class="kpi-group-cells">
        ${driverCards.map(renderKpiCell).join('')}
      </div>
    </div>
  `;
}

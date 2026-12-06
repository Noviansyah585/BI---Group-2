"""Menghasilkan data contoh (mock) sesuai docs/DATA_CONTRACT.md.

Menulis tiga berkas JSON ke public/data/:
  - meta.json (is_mock = true)
  - cube.json (hotel x year x month x segment x channel)
  - leadtime_bins.json (hotel x year x segment x canceled x bin)

Pemakaian:
    python scripts/make_mock_data.py --out public/data --seed 2026
"""
import argparse
import json
import math
import random
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

HOTELS = ["City Hotel", "Resort Hotel"]
SEGMENTS = [
    "Online TA",
    "Offline TA/TO",
    "Groups",
    "Direct",
    "Corporate",
    "Complementary",
    "Aviation",
    "Undefined",
]
CHANNELS = ["TA/TO", "Direct", "Corporate", "GDS", "Undefined"]

# Rentang historis 26 bulan: 2015-07 sampai 2017-08
PERIODS = (
    [(2015, m) for m in range(7, 13)]
    + [(2016, m) for m in range(1, 13)]
    + [(2017, m) for m in range(1, 9)]
)

# Musiman bulanan sintetis (indeks relatif permintaan & ADR)
SEASON_DEMAND = {
    1: 0.68, 2: 0.78, 3: 0.92, 4: 1.04, 5: 1.12, 6: 1.10,
    7: 1.24, 8: 1.32, 9: 1.06, 10: 1.00, 11: 0.74, 12: 0.76,
}
SEASON_ADR = {
    1: 0.74, 2: 0.78, 3: 0.85, 4: 0.96, 5: 1.04, 6: 1.12,
    7: 1.28, 8: 1.38, 9: 1.08, 10: 0.92, 11: 0.80, 12: 0.84,
}

# Profil sintetis per segmen: (bobot volume, tingkat batal dasar, rata-rata lead time, channel dominan)
SEGMENT_PROFILE = {
    "Online TA":     (0.45, 0.36, 108, [("TA/TO", 0.92), ("Direct", 0.04), ("GDS", 0.04)]),
    "Offline TA/TO": (0.20, 0.33, 124, [("TA/TO", 0.90), ("Corporate", 0.06), ("Direct", 0.04)]),
    "Groups":        (0.16, 0.58, 168, [("TA/TO", 0.72), ("Direct", 0.14), ("Corporate", 0.14)]),
    "Direct":        (0.11, 0.16,  56, [("Direct", 0.91), ("TA/TO", 0.07), ("Corporate", 0.02)]),
    "Corporate":     (0.05, 0.19,  32, [("Corporate", 0.86), ("Direct", 0.10), ("TA/TO", 0.04)]),
    "Complementary": (0.014, 0.13, 28, [("Direct", 0.65), ("Corporate", 0.20), ("TA/TO", 0.15)]),
    "Aviation":      (0.010, 0.22, 18, [("Corporate", 0.85), ("Direct", 0.15)]),
    "Undefined":     (0.006, 0.48, 45, [("Undefined", 0.70), ("TA/TO", 0.30)]),
}

BIN_STARTS = list(range(0, 390, 30))  # 0, 30, 60, ..., 360


def sample_lead_time(rng: random.Random, mean_days: float, is_canceled: bool) -> int:
    # Distribusi miring kanan (gamma-like) dengan lead time batal lebih panjang
    target = mean_days * (1.38 if is_canceled else 0.76)
    shape = 1.45 if is_canceled else 1.20
    val = rng.gammavariate(shape, max(5.0, target / shape))
    return max(0, min(620, int(round(val))))


def bin_for_lead_time(days: int) -> int:
    if days >= 360:
        return 360
    return (days // 30) * 30


def generate_mock_data(seed: int) -> tuple[dict, list[dict], list[dict]]:
    rng = random.Random(seed)
    cube_rows: list[dict] = []
    # Akumulator bin: (hotel, year, segment, canceled, bin_start) -> count
    bin_counts: dict[tuple[str, int, str, int, int], int] = defaultdict(int)
    total_bookings = 0

    for hotel in HOTELS:
        hotel_base = 2850 if hotel == "City Hotel" else 1480
        hotel_cancel_mult = 1.12 if hotel == "City Hotel" else 0.76
        hotel_adr_base = 104.0 if hotel == "City Hotel" else 91.0

        for year, month in PERIODS:
            ym = f"{year}-{month:02d}"
            year_mult = {2015: 0.94, 2016: 1.02, 2017: 1.08}[year]
            year_cancel_shift = {2015: 0.01, 2016: -0.01, 2017: 0.03}[year]
            month_volume = hotel_base * SEASON_DEMAND[month] * year_mult

            for segment in SEGMENTS:
                vol_w, base_cr, base_lt, chan_weights = SEGMENT_PROFILE[segment]

                # Sebagian kombinasi segmen langka sengaja kosong meniru data asli
                if segment == "Aviation" and hotel == "Resort Hotel":
                    continue
                if segment == "Undefined" and rng.random() < 0.58:
                    continue
                if segment == "Complementary" and rng.random() < 0.12:
                    continue

                seg_expected = month_volume * vol_w * rng.uniform(0.84, 1.18)
                seg_total = int(round(seg_expected))
                if seg_total <= 0:
                    continue

                # Sebar ke channel yang relevan (sebagian kombinasi channel kosong)
                raw_shares = [w * rng.uniform(0.8, 1.2) for _, w in chan_weights]
                s_sum = sum(raw_shares)
                remaining = seg_total
                alloc: list[tuple[str, int]] = []
                for idx, (ch, _) in enumerate(chan_weights):
                    if idx == len(chan_weights) - 1:
                        n_ch = remaining
                    else:
                        n_ch = min(remaining, int(round(seg_total * raw_shares[idx] / s_sum)))
                        remaining -= n_ch
                    if n_ch > 0:
                        alloc.append((ch, n_ch))

                for channel, bookings in alloc:
                    # Peluang batal per sel
                    ch_adj = 0.03 if channel == "TA/TO" else (-0.04 if channel == "Direct" else 0.0)
                    p_cancel = base_cr * hotel_cancel_mult + year_cancel_shift + ch_adj + rng.uniform(-0.04, 0.04)
                    p_cancel = max(0.03, min(0.85, p_cancel))

                    canceled = sum(1 for _ in range(bookings) if rng.random() < p_cancel)
                    check_out = bookings - canceled
                    # Sebagian kecil pembatalan adalah No-Show (~2.5%-4.5% dari canceled)
                    no_show = sum(1 for _ in range(canceled) if rng.random() < 0.032)

                    lead_sum_all = 0
                    lead_sum_canceled = 0
                    lead_long = 0

                    # Generate lead time konsisten antara cube & leadtime_bins
                    for _ in range(canceled):
                        lt = sample_lead_time(rng, base_lt, True)
                        lead_sum_all += lt
                        lead_sum_canceled += lt
                        if lt > 90:
                            lead_long += 1
                        bin_counts[(hotel, year, segment, 1, bin_for_lead_time(lt))] += 1

                    for _ in range(check_out):
                        lt = sample_lead_time(rng, base_lt, False)
                        lead_sum_all += lt
                        if lt > 90:
                            lead_long += 1
                        bin_counts[(hotel, year, segment, 0, bin_for_lead_time(lt))] += 1

                    # Simulasi ADR & pendapatan (satuan mata uang dataset)
                    adr_mean = hotel_adr_base * SEASON_ADR[month]
                    if segment == "Complementary":
                        adr_mean *= 0.08
                    elif segment == "Groups":
                        adr_mean *= 0.84
                    elif segment == "Corporate":
                        adr_mean *= 0.90
                    elif segment == "Online TA":
                        adr_mean *= 1.08

                    avg_nights = 2.8 if hotel == "City Hotel" else 4.1
                    rev_lost = 0.0
                    for _ in range(canceled):
                        adr_val = max(0.0, rng.gauss(adr_mean, adr_mean * 0.18))
                        if adr_val > 1000:
                            adr_val = 0.0
                        nights = max(0, int(round(rng.expovariate(1.0 / avg_nights))))
                        if nights == 0 and rng.random() < 0.985:
                            nights = 1
                        rev_lost += adr_val * nights

                    rev_realized = 0.0
                    adr_sum_co = 0.0
                    adr_n_co = 0
                    for _ in range(check_out):
                        if segment == "Complementary" and rng.random() < 0.82:
                            adr_val = 0.0
                        else:
                            adr_val = max(0.0, rng.gauss(adr_mean, adr_mean * 0.18))
                        if adr_val > 1000:
                            adr_val = 0.0
                        nights = max(0, int(round(rng.expovariate(1.0 / avg_nights))))
                        if nights == 0 and rng.random() < 0.985:
                            nights = 1
                        rev_realized += adr_val * nights
                        if adr_val > 0:
                            adr_sum_co += adr_val
                            adr_n_co += 1

                    cube_rows.append({
                        "hotel": hotel,
                        "year": year,
                        "month": month,
                        "ym": ym,
                        "segment": segment,
                        "channel": channel,
                        "bookings": bookings,
                        "canceled": canceled,
                        "no_show": no_show,
                        "check_out": check_out,
                        "lead_sum_all": lead_sum_all,
                        "lead_sum_canceled": lead_sum_canceled,
                        "lead_long": lead_long,
                        "rev_lost": round(rev_lost, 2),
                        "rev_realized": round(rev_realized, 2),
                        "adr_sum_co": round(adr_sum_co, 2),
                        "adr_n_co": adr_n_co,
                    })
                    total_bookings += bookings

    bins_rows = [
        {
            "hotel": hotel,
            "year": year,
            "segment": segment,
            "canceled": canceled,
            "bin_start": bin_start,
            "count": count,
        }
        for (hotel, year, segment, canceled, bin_start), count in sorted(bin_counts.items())
        if count > 0
    ]

    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "is_mock": True,
        "sampled": False,
        "scale": 1,
        "source_rows": total_bookings,
        "rows_used": total_bookings,
        "period": {"from": "2015-07", "to": "2017-08"},
        "targets": {
            "cancellation_rate": None,
            "pendapatan_hilang": None,
            "realized_revenue": None,
            "lead_time_avg": None,
            "adr": None,
            "lead_long_share": None,
        },
        "notes": [
            f"DATA CONTOH (MOCK) sintetis dibuat dengan seed={seed} oleh scripts/make_mock_data.py.",
            "Meniru struktur kontrak data: 2 hotel, 26 bulan (2015-07 sampai 2017-08), 8 segmen, 5 saluran.",
            "Angka bukan data asli; jalankan Prompt 2 (scripts/build_data.py) untuk menghubungkan data asli.",
        ],
    }

    return meta, cube_rows, bins_rows


def main() -> None:
    parser = argparse.ArgumentParser(description="Buat data mock JSON sesuai docs/DATA_CONTRACT.md")
    parser.add_argument("--out", default="public/data", help="Direktori keluaran JSON")
    parser.add_argument("--seed", type=int, default=2026, help="Seed acak untuk reprodusibilitas")
    args = parser.parse_args()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    meta, cube, bins = generate_mock_data(args.seed)

    (out_dir / "meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (out_dir / "cube.json").write_text(json.dumps(cube, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    (out_dir / "leadtime_bins.json").write_text(json.dumps(bins, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

    total_bytes = sum((out_dir / name).stat().st_size for name in ("meta.json", "cube.json", "leadtime_bins.json"))
    print(f"[make_mock_data] Selesai -> {out_dir}")
    print(f"  Total bookings mock : {meta['rows_used']:,}")
    print(f"  Baris cube.json     : {len(cube):,}")
    print(f"  Baris leadtime_bins : {len(bins):,}")
    print(f"  Ukuran total JSON   : {total_bytes / 1024:.1f} KB")


if __name__ == "__main__":
    main()

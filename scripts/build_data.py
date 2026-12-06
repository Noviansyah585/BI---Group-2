"""Pipeline data asli (Prompt 2) sesuai docs/DATA_CONTRACT.md dan docs/PRD.md.

Membaca CSV hotel booking, menerapkan aturan pembersihan terdokumentasi tanpa
membuang baris, menghasilkan:
  - public/data/meta.json (is_mock = false)
  - public/data/cube.json
  - public/data/leadtime_bins.json
  - docs/cleaning-log.md

Pemakaian:
    python scripts/build_data.py --input DATA/hotel_bookings.csv --population-size 119390 --out public/data
"""
import argparse
import csv
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

MONTH_TO_NUM = {
    "January": 1,
    "February": 2,
    "March": 3,
    "April": 4,
    "May": 5,
    "June": 6,
    "July": 7,
    "August": 8,
    "September": 9,
    "October": 10,
    "November": 11,
    "December": 12,
}


def is_missing(val: str | None) -> bool:
    if val is None:
        return True
    s = val.strip()
    return s == "" or s.upper() in {"NULL", "NA", "NAN", "NONE"}


def bin_for_lead_time(days: int) -> int:
    if days >= 360:
        return 360
    if days < 0:
        return 0
    return (days // 30) * 30


def write_cleaning_log(log_path: Path, stats: dict, input_path: Path) -> None:
    log_path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# Cleaning Log: Pipeline Data Hotel Booking",
        "",
        f"- Sumber CSV: `{input_path}`",
        f"- Dibuat pada: `{stats['generated_at']}`",
        f"- Baris dibaca: **{stats['rows_used']:,}** | Baris dibuang: **0**",
        "",
        "## Ringkasan Aturan Pembersihan dan Dampak",
        "",
        "| Kolom / Aspek | Temuan (jumlah baris) | Keputusan | Alasan |",
        "|---|---:|---|---|",
        f"| Baris duplikat penuh | {stats['duplicate_rows']:,} | Tidak dihapus | Tidak ada kolom ID booking unik sehingga baris identik dapat mewakili reservasi terpisah |",
        f"| `adr < 0` | {stats['adr_neg']:,} | Nilai booking = 0; dikeluarkan dari `adr_sum_co` & `adr_n_co` | Harga negatif tidak valid untuk pendapatan maupun rata-rata ADR |",
        f"| `adr > 1000` (ekstrem) | {stats['adr_gt_1000']:,} | Nilai booking = 0; dikeluarkan dari `adr_sum_co` & `adr_n_co` | Outlier ekstrem (mis. 5.400) mendistorsi KPI uang dan ADR |",
        f"| `adr == 0` | {stats['adr_zero']:,} | Nilai booking = 0; dikeluarkan dari `adr_sum_co` & `adr_n_co` | Tarif nol tidak dihitung dalam rata-rata ADR sesuai kontrak |",
        f"| Nol malam menginap (`weekend + week == 0`) | {stats['zero_nights']:,} | Tetap dihitung sebagai booking; nilai booking = 0 | Tetap merupakan catatan reservasi historis |",
        f"| Tanpa tamu (`adults + children + babies == 0`) | {stats['zero_guests']:,} | Tetap dihitung sebagai booking | Dicatat sebagai anomali data tanpa menghapus baris |",
        f"| `company` kosong / NULL | {stats['company_missing']:,} | Tidak dipakai sebagai dimensi | Mayoritas kosong sehingga tidak dimasukkan ke kubus |",
        f"| `agent` kosong / NULL | {stats['agent_missing']:,} | Tidak dipakai sebagai dimensi | Di luar lingkup dimensi kubus kontrak data |",
        f"| `country` kosong / NULL | {stats['country_missing']:,} | Tidak dipakai di kubus saat ini | Panel peta negara berada di luar lingkup Must & Should |",
        f"| `children` kosong / NA | {stats['children_missing']:,} | Tidak dipakai di kubus (diperlakukan 0 saat cek tamu) | Tidak memengaruhi enam KPI utama |",
        "",
        "## Verifikasi Total Populasi",
        "",
        f"- Total bookings: **{stats['total_bookings']:,}**",
        f"- Check-Out: **{stats['total_check_out']:,}**",
        f"- Canceled (`is_canceled = 1`): **{stats['total_canceled']:,}** "
        f"({stats['total_canceled_only']:,} Canceled + {stats['total_no_show']:,} No-Show)",
        f"- Cancellation Rate: **{stats['cancellation_rate_pct']:.2f}%**",
        "",
    ]
    log_path.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Bangun public/data/*.json dari CSV asli sesuai kontrak data")
    parser.add_argument("--input", default="data/raw/hotels.csv", help="Path berkas CSV mentah")
    parser.add_argument("--population-size", type=int, default=119390, help="Jumlah baris populasi penuh")
    parser.add_argument("--out", default="public/data", help="Direktori keluaran JSON")
    parser.add_argument("--cleaning-log", default="docs/cleaning-log.md", help="Path log pembersihan")
    args = parser.parse_args()

    input_path = Path(args.input)
    if not input_path.is_file():
        print(f"[build_data] Berkas input tidak ditemukan: {input_path}", file=sys.stderr)
        sys.exit(1)

    cube_acc: dict[tuple, dict] = {}
    bins_acc: dict[tuple, int] = defaultdict(int)
    seen_rows: Counter[tuple[str, ...]] = Counter()

    stats = {
        "rows_used": 0,
        "adr_neg": 0,
        "adr_gt_1000": 0,
        "adr_zero": 0,
        "zero_nights": 0,
        "zero_guests": 0,
        "company_missing": 0,
        "agent_missing": 0,
        "country_missing": 0,
        "children_missing": 0,
        "total_bookings": 0,
        "total_canceled": 0,
        "total_canceled_only": 0,
        "total_no_show": 0,
        "total_check_out": 0,
    }

    yms: set[str] = set()

    with input_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for raw in reader:
            stats["rows_used"] += 1
            seen_rows[tuple(raw.values())] += 1

            # Cek kolom yang tidak dipakai untuk catatan cleaning log
            if is_missing(raw.get("company")):
                stats["company_missing"] += 1
            if is_missing(raw.get("agent")):
                stats["agent_missing"] += 1
            if is_missing(raw.get("country")):
                stats["country_missing"] += 1
            children_missing = is_missing(raw.get("children"))
            if children_missing:
                stats["children_missing"] += 1

            hotel = raw["hotel"].strip()
            is_canceled = int(raw["is_canceled"])
            lead_time = int(float(raw["lead_time"]))
            year = int(raw["arrival_date_year"])
            month = MONTH_TO_NUM[raw["arrival_date_month"].strip()]
            ym = f"{year}-{month:02d}"
            yms.add(ym)

            weekend_n = int(float(raw["stays_in_weekend_nights"]))
            week_n = int(float(raw["stays_in_week_nights"]))
            nights = weekend_n + week_n
            if nights == 0:
                stats["zero_nights"] += 1

            adults = int(float(raw["adults"]))
            children = 0 if children_missing else int(float(raw["children"]))
            babies = int(float(raw["babies"]))
            if adults + children + babies == 0:
                stats["zero_guests"] += 1

            segment = raw["market_segment"].strip()
            channel = raw["distribution_channel"].strip()
            status = raw["reservation_status"].strip()
            adr = float(raw["adr"])

            # Aturan pembersihan ADR
            if adr < 0:
                stats["adr_neg"] += 1
                valid_adr_for_value = False
                valid_adr_for_mean = False
            elif adr > 1000:
                stats["adr_gt_1000"] += 1
                valid_adr_for_value = False
                valid_adr_for_mean = False
            elif adr == 0:
                stats["adr_zero"] += 1
                valid_adr_for_value = False
                valid_adr_for_mean = False
            else:
                valid_adr_for_value = True
                valid_adr_for_mean = True

            booking_val = (adr * nights) if valid_adr_for_value else 0.0

            is_no_show = 1 if status == "No-Show" else 0
            is_check_out = 1 if status == "Check-Out" else 0
            if status == "Canceled":
                stats["total_canceled_only"] += 1

            stats["total_bookings"] += 1
            stats["total_canceled"] += is_canceled
            stats["total_no_show"] += is_no_show
            stats["total_check_out"] += is_check_out

            grain = (hotel, year, month, ym, segment, channel)
            cell = cube_acc.get(grain)
            if cell is None:
                cell = {
                    "hotel": hotel,
                    "year": year,
                    "month": month,
                    "ym": ym,
                    "segment": segment,
                    "channel": channel,
                    "bookings": 0,
                    "canceled": 0,
                    "no_show": 0,
                    "check_out": 0,
                    "lead_sum_all": 0,
                    "lead_sum_canceled": 0,
                    "lead_long": 0,
                    "rev_lost": 0.0,
                    "rev_realized": 0.0,
                    "adr_sum_co": 0.0,
                    "adr_n_co": 0,
                }
                cube_acc[grain] = cell

            cell["bookings"] += 1
            cell["canceled"] += is_canceled
            cell["no_show"] += is_no_show
            cell["check_out"] += is_check_out
            cell["lead_sum_all"] += lead_time
            if is_canceled == 1:
                cell["lead_sum_canceled"] += lead_time
                cell["rev_lost"] += booking_val
            if lead_time > 90:
                cell["lead_long"] += 1
            if is_check_out == 1:
                cell["rev_realized"] += booking_val
                if valid_adr_for_mean:
                    cell["adr_sum_co"] += adr
                    cell["adr_n_co"] += 1

            bins_acc[(hotel, year, segment, is_canceled, bin_for_lead_time(lead_time))] += 1

    # Hitung duplikat penuh (baris berlebih di luar kemunculan pertama)
    stats["duplicate_rows"] = sum(cnt - 1 for cnt in seen_rows.values() if cnt > 1)
    stats["cancellation_rate_pct"] = (
        stats["total_canceled"] / stats["total_bookings"] * 100.0
        if stats["total_bookings"]
        else 0.0
    )

    # Pemeriksaan angka acuan data penuh sesuai Prompt 2
    if stats["rows_used"] == 119390:
        expected = {
            "total_bookings": 119390,
            "total_canceled": 44224,
            "total_canceled_only": 43017,
            "total_no_show": 1207,
            "total_check_out": 75166,
            "cr_2dec": 37.04,
        }
        actual = {
            "total_bookings": stats["total_bookings"],
            "total_canceled": stats["total_canceled"],
            "total_canceled_only": stats["total_canceled_only"],
            "total_no_show": stats["total_no_show"],
            "total_check_out": stats["total_check_out"],
            "cr_2dec": round(stats["cancellation_rate_pct"], 2),
        }
        if actual != expected:
            print("[build_data] GAGAL: angka data penuh tidak cocok dengan acuan Prompt 2!", file=sys.stderr)
            print(f"  Expected: {expected}", file=sys.stderr)
            print(f"  Actual  : {actual}", file=sys.stderr)
            sys.exit(1)

    cube_rows = []
    for grain in sorted(cube_acc.keys()):
        row = cube_acc[grain]
        row["rev_lost"] = round(row["rev_lost"], 2)
        row["rev_realized"] = round(row["rev_realized"], 2)
        row["adr_sum_co"] = round(row["adr_sum_co"], 2)
        cube_rows.append(row)

    bins_rows = [
        {
            "hotel": h,
            "year": y,
            "segment": seg,
            "canceled": c,
            "bin_start": b,
            "count": cnt,
        }
        for (h, y, seg, c, b), cnt in sorted(bins_acc.items())
        if cnt > 0
    ]

    sampled = stats["rows_used"] < args.population_size
    scale = (args.population_size / stats["rows_used"]) if sampled else 1
    generated_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    stats["generated_at"] = generated_at

    period_from = min(yms) if yms else "2015-07"
    period_to = max(yms) if yms else "2017-08"

    meta = {
        "generated_at": generated_at,
        "is_mock": False,
        "sampled": sampled,
        "scale": scale,
        "source_rows": args.population_size,
        "rows_used": stats["rows_used"],
        "period": {"from": period_from, "to": period_to},
        "targets": {
            "cancellation_rate": None,
            "pendapatan_hilang": None,
            "realized_revenue": None,
            "lead_time_avg": None,
            "adr": None,
            "lead_long_share": None,
        },
        "notes": [
            f"Data asli dari {input_path.name}: {stats['rows_used']:,} baris dibaca, 0 baris dibuang.",
            f"Aturan ADR: {stats['adr_neg']} baris adr < 0, {stats['adr_gt_1000']} baris adr > 1000, dan {stats['adr_zero']:,} baris adr = 0 diberi nilai booking 0 dan dikeluarkan dari rata-rata ADR.",
            f"Booking nol malam: {stats['zero_nights']:,} baris (tetap dihitung, nilai 0). Baris duplikat penuh: {stats['duplicate_rows']:,} baris (tidak dihapus).",
            f"Kolom tidak dipakai: company ({stats['company_missing']:,} kosong), agent ({stats['agent_missing']:,} kosong), country ({stats['country_missing']:,} kosong), children ({stats['children_missing']:,} kosong).",
        ],
    }

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (out_dir / "cube.json").write_text(json.dumps(cube_rows, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    (out_dir / "leadtime_bins.json").write_text(json.dumps(bins_rows, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

    write_cleaning_log(Path(args.cleaning_log), stats, input_path)

    total_bytes = sum((out_dir / name).stat().st_size for name in ("meta.json", "cube.json", "leadtime_bins.json"))
    print(f"[build_data] Selesai -> {out_dir}")
    print(f"  Total bookings    : {stats['total_bookings']:,}")
    print(f"  Check-Out         : {stats['total_check_out']:,}")
    print(f"  Canceled (total)  : {stats['total_canceled']:,} ({stats['total_canceled_only']:,} Canceled + {stats['total_no_show']:,} No-Show)")
    print(f"  Cancellation Rate : {stats['cancellation_rate_pct']:.2f}%")
    print(f"  Baris cube.json   : {len(cube_rows):,} | leadtime_bins.json: {len(bins_rows):,}")
    print(f"  Ukuran total JSON : {total_bytes / 1024:.1f} KB")
    print(f"  Cleaning log      : {args.cleaning_log}")


if __name__ == "__main__":
    main()

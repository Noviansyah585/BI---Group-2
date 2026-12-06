"""Validator kontrak data untuk public/data/{meta,cube,leadtime_bins}.json.

Memeriksa skema, tipe data, non-negatif, domain nilai, serta seluruh invarian
pada docs/DATA_CONTRACT.md. Keluar dengan kode != 0 bila ada pelanggaran.
"""
import argparse
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

VALID_HOTELS = {"City Hotel", "Resort Hotel"}
VALID_YEARS = {2015, 2016, 2017}
VALID_SEGMENTS = {
    "Online TA",
    "Offline TA/TO",
    "Groups",
    "Direct",
    "Corporate",
    "Complementary",
    "Aviation",
    "Undefined",
}
VALID_CHANNELS = {"TA/TO", "Direct", "Corporate", "GDS", "Undefined"}
VALID_BINS = set(range(0, 390, 30))
TARGET_KEYS = {
    "cancellation_rate",
    "pendapatan_hilang",
    "realized_revenue",
    "lead_time_avg",
    "adr",
    "lead_long_share",
}


def is_int(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def is_num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def validate(data_dir: Path) -> list[str]:
    errors: list[str] = []
    required_files = ["meta.json", "cube.json", "leadtime_bins.json"]
    for fname in required_files:
        if not (data_dir / fname).is_file():
            errors.append(f"Berkas wajib tidak ditemukan: {data_dir / fname}")
    if errors:
        return errors

    total_bytes = sum((data_dir / f).stat().st_size for f in required_files)
    if total_bytes > 10 * 1024 * 1024:
        errors.append(f"Ukuran total JSON ({total_bytes} B) melampaui batas 10 MB")

    meta = json.loads((data_dir / "meta.json").read_text(encoding="utf-8"))
    cube = json.loads((data_dir / "cube.json").read_text(encoding="utf-8"))
    bins = json.loads((data_dir / "leadtime_bins.json").read_text(encoding="utf-8"))

    # --- Validasi meta.json ---
    if not isinstance(meta, dict):
        errors.append("meta.json harus berupa objek JSON")
    else:
        for k in ("generated_at", "is_mock", "sampled", "scale", "source_rows", "rows_used", "period", "targets", "notes"):
            if k not in meta:
                errors.append(f"meta.json kekurangan kunci wajib: {k}")
        if not isinstance(meta.get("generated_at"), str):
            errors.append("meta.generated_at harus string ISO-8601")
        if not isinstance(meta.get("is_mock"), bool):
            errors.append("meta.is_mock harus boolean")
        if not isinstance(meta.get("sampled"), bool):
            errors.append("meta.sampled harus boolean")
        if not is_num(meta.get("scale")) or meta["scale"] <= 0:
            errors.append("meta.scale harus angka > 0")
        if not is_int(meta.get("source_rows")) or meta["source_rows"] < 0:
            errors.append("meta.source_rows harus int >= 0")
        if not is_int(meta.get("rows_used")) or meta["rows_used"] < 0:
            errors.append("meta.rows_used harus int >= 0")
        period = meta.get("period")
        if not isinstance(period, dict) or not isinstance(period.get("from"), str) or not isinstance(period.get("to"), str):
            errors.append("meta.period harus objek {from, to} bertipe string")
        targets = meta.get("targets")
        if not isinstance(targets, dict):
            errors.append("meta.targets harus objek")
        else:
            missing_t = TARGET_KEYS - set(targets.keys())
            if missing_t:
                errors.append(f"meta.targets kekurangan kunci: {sorted(missing_t)}")
            for tk, tv in targets.items():
                if tv is not None and not is_num(tv):
                    errors.append(f"meta.targets.{tk} harus null atau angka")
        if not isinstance(meta.get("notes"), list) or not all(isinstance(x, str) for x in meta["notes"]):
            errors.append("meta.notes harus larik string")

    # --- Validasi cube.json ---
    cube_combo = defaultdict(int)  # (hotel, year, segment, canceled_flag) -> count
    seen_grain = set()
    total_bookings = 0
    total_canceled = 0
    total_no_show = 0
    total_check_out = 0

    if not isinstance(cube, list):
        errors.append("cube.json harus berupa larik objek")
    else:
        for i, row in enumerate(cube):
            if not isinstance(row, dict):
                errors.append(f"cube[{i}] bukan objek")
                continue
            h = row.get("hotel")
            y = row.get("year")
            m = row.get("month")
            ym = row.get("ym")
            seg = row.get("segment")
            ch = row.get("channel")

            if h not in VALID_HOTELS:
                errors.append(f"cube[{i}].hotel tidak valid: {h!r}")
            if not is_int(y) or y not in VALID_YEARS:
                errors.append(f"cube[{i}].year tidak valid: {y!r}")
            if not is_int(m) or not (1 <= m <= 12):
                errors.append(f"cube[{i}].month tidak valid: {m!r}")
            elif is_int(y) and ym != f"{y}-{m:02d}":
                errors.append(f"cube[{i}].ym ({ym!r}) tidak cocok dengan year/month ({y}-{m:02d})")
            if seg not in VALID_SEGMENTS:
                errors.append(f"cube[{i}].segment tidak valid: {seg!r}")
            if ch not in VALID_CHANNELS:
                errors.append(f"cube[{i}].channel tidak valid: {ch!r}")

            grain = (h, y, m, seg, ch)
            if grain in seen_grain:
                errors.append(f"cube[{i}] grain duplikat: {grain}")
            seen_grain.add(grain)

            int_fields = ("bookings", "canceled", "no_show", "check_out", "lead_long", "adr_n_co")
            num_fields = ("lead_sum_all", "lead_sum_canceled", "rev_lost", "rev_realized", "adr_sum_co")

            bad_type = False
            for f in int_fields:
                v = row.get(f)
                if not is_int(v) or v < 0:
                    errors.append(f"cube[{i}].{f} harus int >= 0, dapat {v!r}")
                    bad_type = True
            for f in num_fields:
                v = row.get(f)
                if not is_num(v) or v < 0:
                    errors.append(f"cube[{i}].{f} harus angka >= 0, dapat {v!r}")
                    bad_type = True
            if bad_type:
                continue

            if row["bookings"] == 0:
                errors.append(f"cube[{i}].bookings == 0 (kombinasi kosong tidak boleh ditulis)")
            if row["bookings"] != row["check_out"] + row["canceled"]:
                errors.append(f"cube[{i}] melanggar bookings = check_out + canceled")
            if row["canceled"] < row["no_show"]:
                errors.append(f"cube[{i}] melanggar canceled >= no_show")
            if row["lead_long"] > row["bookings"]:
                errors.append(f"cube[{i}] melanggar lead_long <= bookings")
            if row["adr_n_co"] > row["check_out"]:
                errors.append(f"cube[{i}] melanggar adr_n_co <= check_out")
            if row["lead_sum_canceled"] > row["lead_sum_all"] + 1e-6:
                errors.append(f"cube[{i}] melanggar lead_sum_canceled <= lead_sum_all")

            cube_combo[(h, y, seg, 1)] += row["canceled"]
            cube_combo[(h, y, seg, 0)] += row["check_out"]
            total_bookings += row["bookings"]
            total_canceled += row["canceled"]
            total_no_show += row["no_show"]
            total_check_out += row["check_out"]

    # --- Validasi leadtime_bins.json ---
    bins_combo = defaultdict(int)
    seen_bins = set()
    if not isinstance(bins, list):
        errors.append("leadtime_bins.json harus berupa larik objek")
    else:
        for i, row in enumerate(bins):
            if not isinstance(row, dict):
                errors.append(f"leadtime_bins[{i}] bukan objek")
                continue
            h = row.get("hotel")
            y = row.get("year")
            seg = row.get("segment")
            c = row.get("canceled")
            bs = row.get("bin_start")
            cnt = row.get("count")

            if h not in VALID_HOTELS:
                errors.append(f"leadtime_bins[{i}].hotel tidak valid: {h!r}")
            if not is_int(y) or y not in VALID_YEARS:
                errors.append(f"leadtime_bins[{i}].year tidak valid: {y!r}")
            if seg not in VALID_SEGMENTS:
                errors.append(f"leadtime_bins[{i}].segment tidak valid: {seg!r}")
            if not is_int(c) or c not in (0, 1):
                errors.append(f"leadtime_bins[{i}].canceled harus 0 atau 1, dapat {c!r}")
            if not is_int(bs) or bs not in VALID_BINS:
                errors.append(f"leadtime_bins[{i}].bin_start tidak valid: {bs!r}")
            if not is_int(cnt) or cnt < 0:
                errors.append(f"leadtime_bins[{i}].count harus int >= 0, dapat {cnt!r}")
                continue

            bkey = (h, y, seg, c, bs)
            if bkey in seen_bins:
                errors.append(f"leadtime_bins[{i}] grain duplikat: {bkey}")
            seen_bins.add(bkey)
            bins_combo[(h, y, seg, c)] += cnt

    # --- Cross-check cube vs leadtime_bins ---
    all_keys = set(cube_combo.keys()) | set(bins_combo.keys())
    for key in sorted(all_keys):
        c_val = cube_combo.get(key, 0)
        b_val = bins_combo.get(key, 0)
        if c_val != b_val:
            errors.append(
                f"Ketidakcocokan jumlah leadtime_bins vs cube untuk {key}: bins={b_val}, cube={c_val}"
            )

    if isinstance(meta, dict) and is_int(meta.get("rows_used")) and meta["rows_used"] != total_bookings:
        errors.append(
            f"meta.rows_used ({meta['rows_used']}) != jumlah bookings cube ({total_bookings})"
        )

    if not errors:
        cr = (total_canceled / total_bookings * 100) if total_bookings else 0.0
        print("[validate_contract] LULUS SEMUA PEMERIKSAAN KONTRAK DATA")
        print(f"  is_mock           : {meta['is_mock']} | sampled: {meta['sampled']} | scale: {meta['scale']}")
        print(f"  Total bookings    : {total_bookings:,}")
        print(f"  Check-Out         : {total_check_out:,}")
        print(f"  Canceled (total)  : {total_canceled:,} (No-Show: {total_no_show:,})")
        print(f"  Cancellation Rate : {cr:.2f}%")
        print(f"  Baris cube        : {len(cube):,} | Baris leadtime_bins: {len(bins):,}")
        print(f"  Ukuran total JSON : {total_bytes / 1024:.1f} KB (batas 10.240 KB)")

    return errors


def main() -> None:
    parser = argparse.ArgumentParser(description="Validasi kontrak JSON public/data/")
    parser.add_argument("--dir", default="public/data", help="Direktori berkas JSON")
    args = parser.parse_args()

    errs = validate(Path(args.dir))
    if errs:
        print(f"[validate_contract] GAGAL: ditemukan {len(errs)} pelanggaran:", file=sys.stderr)
        for msg in errs[:30]:
            print(f"  - {msg}", file=sys.stderr)
        if len(errs) > 30:
            print(f"  ... dan {len(errs) - 30} lainnya", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()

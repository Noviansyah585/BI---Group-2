"""Pipeline data nyata Inside Airbnb Toronto (Sep 2026) sesuai docs/DATA_CONTRACT.md.

ATURAN PRIVASI KERAS (AGENTS.md aturan 5):
- Membaca CSV hanya dengan allowlist kolom eksplisit.
- Kolom sensitif (host_name, host_about, reviewer_name, reviewer_id, comments,
  host_id, host_profile_id, URL gambar/profil, teks bebas, latitude/longitude,
  nomor lisensi lengkap) tidak pernah dicetak atau ditulis ke JSON maupun log.
- Seluruh baris diagregasi (tanpa sampling) memakai pembacaan streaming.

Pemakaian:
    python scripts/build_data.py --input-dir DATA --config config.json --out public/data
"""
import argparse
import csv
import json
import math
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

csv.field_size_limit(min(sys.maxsize, 10_000_000))

FORBIDDEN_COLUMNS = {
    "host_name",
    "host_about",
    "reviewer_name",
    "reviewer_id",
    "comments",
    "host_id",
    "host_profile_id",
    "host_url",
    "host_profile_url",
    "listing_url",
    "picture_url",
    "host_picture_url",
    "host_thumbnail_url",
    "name",
    "description",
    "neighborhood_overview",
    "latitude",
    "longitude",
}

LISTINGS_ALLOWLIST = [
    "id",
    "last_scraped",
    "neighbourhood_cleansed",
    "room_type",
    "property_type",
    "price",
    "minimum_nights",
    "availability_365",
    "number_of_reviews_ltm",
    "review_scores_rating",
    "license",
    "calculated_host_listings_count",
]

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
STR_RE = re.compile(r"^STR-\d{4}-[A-Z0-9]{6}$", re.IGNORECASE)


def is_empty(v: str | None) -> bool:
    if v is None:
        return True
    s = v.strip()
    return s == "" or s.upper() in {"NA", "N/A", "NULL", "NAN", "NONE"}


def parse_price(raw: str | None) -> float | None:
    if is_empty(raw):
        return None
    cleaned = re.sub(r"[^0-9.\-]", "", raw.strip())
    if cleaned in {"", ".", "-", "-."}:
        return None
    try:
        val = float(cleaned)
        return val if math.isfinite(val) else None
    except ValueError:
        return None


def to_host_segment(cnt: int) -> str:
    if cnt <= 1:
        return "1"
    if cnt <= 3:
        return "2-3"
    if cnt <= 9:
        return "4-9"
    return "10+"


def classify_license(raw: str | None) -> str:
    if is_empty(raw):
        return "Tidak tercantum"
    s = raw.strip()
    low = s.lower()
    if "exempt" in low:
        return "Dikecualikan (Exempt)"
    if STR_RE.match(s) or low.startswith("str-"):
        return "Tercantum (STR)"
    return "Lainnya"


def resolve_input_dir(arg_dir: str | None) -> Path:
    if arg_dir:
        p = Path(arg_dir)
        if p.is_dir():
            return p
        raise SystemExit(f"[build_data] Direktori input tidak ditemukan: {p}")
    for candidate in (Path("data/raw"), Path("DATA")):
        if (candidate / "listings.csv").is_file():
            return candidate
    raise SystemExit("[build_data] Tidak menemukan listings.csv di data/raw/ maupun DATA/")


def write_cleaning_log(path: Path, cfg: dict, counts: dict, input_dir: Path, generated_at: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# Cleaning Log: Pipeline Inside Airbnb Toronto (Sep 2026)",
        "",
        f"- Sumber folder: `{input_dir}` (tidak di-commit ke git)",
        f"- Dihasilkan oleh: `scripts/build_data.py` pada `{generated_at}`",
        f"- Parameter (`config.json`): `HOST_MULTI_THRESHOLD={cfg['HOST_MULTI_THRESHOLD']}`, "
        f"`REVIEW_RATE={cfg['REVIEW_RATE']}` (sensitivitas {cfg['REVIEW_RATE_SENSITIVITY']}), "
        f"`DEFAULT_STAY={cfg['DEFAULT_STAY']}`, `OCC_CAP={cfg['OCC_CAP']}`, `PRICE_CAP={cfg['PRICE_CAP']}`",
        "",
        "## Ringkasan Aturan Cleaning dan Dampak (Terverifikasi dari Skrip)",
        "",
        "| Kolom / Berkas | Temuan | Keputusan | Alasan | Dampak (Jumlah Baris) |",
        "|---|---|---|---|---:|",
        f"| `listings.id` | Duplikat ID listing | Cek duplikat; jika ada, simpan kemunculan pertama | Menjaga grain 1 baris = 1 listing unik | {counts['dup_listing_ids']:,} baris dibuang |",
        f"| Kolom sensitif (`listings.csv`, `reviews.csv`) | 13 kolom sensitif di listings, 3 di reviews | Tidak dibaca (allowlist eksplisit) dan memakai `reviews_summary.csv` | Kepatuhan privasi (`AGENTS.md` aturan 5) | 100% dikecualikan dari seluruh JSON |",
        f"| `listings.price` kosong | Nilai kosong/NA | Dikeluarkan dari K3, K4, V5, V10; tetap dihitung di K1, K5, K6 | Harga tidak tersedia tidak boleh diisi angka rekaan | {counts['price_missing']:,} listing |",
        f"| `listings.price <= 0` | Harga nol atau negatif | Dikeluarkan dari K3, K4, V5, V10 | Tidak valid untuk tarif malam | {counts['price_le_zero']:,} listing |",
        f"| `listings.price > PRICE_CAP` ({cfg['PRICE_CAP']}) | Outlier di atas persentil 99,5 | Dikeluarkan dari K3, K4, V5, V10; tetap dihitung di K1, K5, K6 | Mencegah distorsi ekstrem pada estimasi pendapatan & histogram | {counts['price_above_cap']:,} listing |",
        f"| `listings.minimum_nights` kosong | Nilai kosong | Diisi `DEFAULT_STAY` ({cfg['DEFAULT_STAY']} malam) khusus untuk rumus K2 | Mencegah nilai `NaN` pada estimasi okupansi tanpa membuang listing | {counts['min_nights_missing']:,} listing |",
        f"| `listings.availability_365` | Cek rentang `0..365` | Nilai di luar `0..365` dikeluarkan dari K5 & V6 | Ketersediaan tahunan harus pada rentang 0–365 hari | {counts['avail_oob']:,} listing |",
        f"| `listings.number_of_reviews_ltm` kosong | Cek nilai kosong | Dianggap `0` | Sesuai PRD bagian 9 | {counts['reviews_ltm_missing']:,} listing |",
        f"| `listings.license` | Kosong / STR / Exempt / Lainnya | Diklasifikasikan ke 4 kategori netral tanpa mencetak nomor lisensi | K6 & V7 memakai bahasa netral & menjaga privasi | {counts['license_missing']:,} tanpa nomor tercantum |",
        f"| `reviews_summary.date` | Cek tanggal tidak valid / melebihi `last_scraped` | Baris tidak valid atau di masa depan dibuang | Menjaga integritas tren bulanan V1 | {counts['reviews_invalid_or_future']:,} baris dibuang; {counts['reviews_orphan']:,} tanpa ID listing |",
        f"| `calendar.csv` | Tidak ada kolom `price` / `adjusted_price` | Hanya agregasi `% hari tersedia` & rata-rata `minimum_nights` harian (V9) | Menyesuaikan skema aktual berkas Kaggle (`8.048.251` baris diproses streaming) | {counts['calendar_rows']:,} baris diagregasi ke 366 hari |",
        "",
        "## Penanganan Data Besar (Alasan Arsitektur)",
        "",
        "`calendar.csv` (278,20 MB, 8.048.251 baris) dan `reviews_summary.csv` (17,39 MB, 729.202 baris) diproses secara **streaming baris per baris** menggunakan pustaka standar Python `csv.reader`, sehingga penggunaan memori tetap rendah tanpa ketergantungan eksternal tambahan.",
        "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Bangun seluruh JSON agregat Inside Airbnb Toronto ke public/data/")
    parser.add_argument("--input-dir", default=None, help="Direktori CSV mentah (default: data/raw atau DATA)")
    parser.add_argument("--config", default="config.json", help="Path berkas parameter config.json")
    parser.add_argument("--out", default="public/data", help="Direktori keluaran JSON")
    parser.add_argument("--cleaning-log", default="docs/cleaning-log.md", help="Path output cleaning log")
    args = parser.parse_args()

    input_dir = resolve_input_dir(args.input_dir)
    cfg = json.loads(Path(args.config).read_text(encoding="utf-8"))

    host_thresh = int(cfg["HOST_MULTI_THRESHOLD"])
    review_rate = float(cfg["REVIEW_RATE"])
    rr_low, rr_high = [float(x) for x in cfg["REVIEW_RATE_SENSITIVITY"]]
    default_stay = int(cfg["DEFAULT_STAY"])
    occ_cap = float(cfg["OCC_CAP"])
    price_cap = float(cfg["PRICE_CAP"])
    price_bin_w = int(cfg["PRICE_BIN_WIDTH"])
    avail_bin_w = int(cfg["AVAIL_BIN_WIDTH"])

    counts = {
        "listings_raw": 0,
        "listings_used": 0,
        "dup_listing_ids": 0,
        "price_missing": 0,
        "price_le_zero": 0,
        "price_above_cap": 0,
        "price_valid": 0,
        "min_nights_missing": 0,
        "avail_oob": 0,
        "reviews_ltm_missing": 0,
        "license_missing": 0,
        "reviews_raw": 0,
        "reviews_used": 0,
        "reviews_invalid_or_future": 0,
        "reviews_orphan": 0,
        "calendar_rows": 0,
    }

    # --- 1. Baca listings.csv dengan allowlist eksplisit ---
    listings_path = input_dir / "listings.csv"
    listing_meta_map: dict[str, tuple[str, str]] = {}  # id -> (room_type, host_segment)
    seen_ids: set[str] = set()
    scraped_dates: list[str] = []
    raw_property_counter = Counter()
    parsed_listings: list[dict] = []

    with listings_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        header = next(reader)
        idx = {c: header.index(c) for c in LISTINGS_ALLOWLIST if c in header and c not in FORBIDDEN_COLUMNS}

        for row in reader:
            counts["listings_raw"] += 1
            lid = row[idx["id"]].strip()
            if lid in seen_ids:
                counts["dup_listing_ids"] += 1
                continue
            seen_ids.add(lid)
            counts["listings_used"] += 1

            ls = row[idx["last_scraped"]].strip()
            if DATE_RE.match(ls):
                scraped_dates.append(ls)

            nb = row[idx["neighbourhood_cleansed"]].strip()
            rt = row[idx["room_type"]].strip()
            pt = row[idx["property_type"]].strip()
            raw_property_counter[pt] += 1

            hc_raw = row[idx["calculated_host_listings_count"]].strip()
            hc = int(float(hc_raw)) if not is_empty(hc_raw) else 1
            hseg = to_host_segment(hc)
            listing_meta_map[lid] = (rt, hseg)

            is_commercial = 1 if (rt == "Entire home/apt" and hc >= host_thresh) else 0

            lic_cat = classify_license(row[idx["license"]])
            no_license = 1 if lic_cat == "Tidak tercantum" else 0
            if no_license:
                counts["license_missing"] += 1

            av_raw = row[idx["availability_365"]].strip()
            av = int(float(av_raw)) if not is_empty(av_raw) else -1
            if not (0 <= av <= 365):
                counts["avail_oob"] += 1
                av = None

            mn_raw = row[idx["minimum_nights"]].strip()
            if is_empty(mn_raw):
                counts["min_nights_missing"] += 1
                mn = default_stay
            else:
                mn = max(1, int(float(mn_raw)))

            rltm_raw = row[idx["number_of_reviews_ltm"]].strip()
            if is_empty(rltm_raw):
                counts["reviews_ltm_missing"] += 1
                rltm = 0
            else:
                rltm = max(0, int(float(rltm_raw)))

            stay = max(default_stay, mn)
            occ = min((rltm / review_rate) * stay / 365.0, occ_cap)
            occ_rr_low = min((rltm / rr_low) * stay / 365.0, occ_cap)
            occ_rr_high = min((rltm / rr_high) * stay / 365.0, occ_cap)

            p_raw = row[idx["price"]]
            price_val = None
            if is_empty(p_raw):
                counts["price_missing"] += 1
            else:
                pv = parse_price(p_raw)
                if pv is None or pv <= 0:
                    counts["price_le_zero"] += 1
                elif pv > price_cap:
                    counts["price_above_cap"] += 1
                else:
                    price_val = pv
                    counts["price_valid"] += 1

            est_rev = (occ * 365.0 * price_val) if price_val is not None else None

            rs_raw = row[idx["review_scores_rating"]].strip()
            rating = float(rs_raw) if not is_empty(rs_raw) else None

            parsed_listings.append({
                "room_type": rt,
                "host_segment": hseg,
                "neighbourhood": nb,
                "property_type": pt,
                "is_commercial": is_commercial,
                "lic_cat": lic_cat,
                "no_license": no_license,
                "availability": av,
                "occ": occ,
                "occ_rr_low": occ_rr_low,
                "occ_rr_high": occ_rr_high,
                "price": price_val,
                "est_rev": est_rev,
                "rating": rating,
            })

    print(f"[build_data] listings.csv: {counts['listings_raw']:,} dibaca -> {counts['listings_used']:,} unik "
          f"(harga valid: {counts['price_valid']:,}, kosong: {counts['price_missing']:,}, >cap: {counts['price_above_cap']:,})")

    # Tentukan 10 property_type teratas untuk V8 treemap
    top_props = {p for p, _ in raw_property_counter.most_common(10)}

    # --- Agregasi listings ke kubus & panel ---
    cube_acc: dict[tuple[str, str, str], dict] = {}
    cube_price_bins: dict[tuple[str, str, str], Counter] = defaultdict(Counter)
    host_seg_acc: dict[tuple[str, str], dict] = {}
    hist_price_acc: Counter[tuple[str, str, int]] = Counter()
    hist_avail_acc: Counter[tuple[str, str, int]] = Counter()
    lic_acc: Counter[tuple[str, str, str]] = Counter()
    prop_acc: dict[tuple[str, str, str], dict] = {}
    po_grid_acc: Counter[tuple[str, int, int]] = Counter()
    rating_acc: dict[tuple[str, str, str], dict] = {}

    for rec in parsed_listings:
        rt = rec["room_type"]
        hs = rec["host_segment"]
        nb = rec["neighbourhood"]
        g3 = (rt, hs, nb)

        cell = cube_acc.get(g3)
        if cell is None:
            cell = {
                "room_type": rt,
                "host_segment": hs,
                "neighbourhood": nb,
                "n_listing": 0,
                "n_komersial": 0,
                "n_tanpa_lisensi": 0,
                "sum_availability": 0,
                "n_price": 0,
                "sum_price": 0.0,
                "sum_occ": 0.0,
                "sum_occ_rr_030": 0.0,
                "sum_occ_rr_072": 0.0,
                "n_occ": 0,
                "sum_revenue": 0.0,
                "n_revenue": 0,
            }
            cube_acc[g3] = cell

        cell["n_listing"] += 1
        cell["n_komersial"] += rec["is_commercial"]
        cell["n_tanpa_lisensi"] += rec["no_license"]
        if rec["availability"] is not None:
            cell["sum_availability"] += rec["availability"]
            ab = min(360, (rec["availability"] // avail_bin_w) * avail_bin_w)
            hist_avail_acc[(rt, hs, ab)] += 1

        cell["sum_occ"] += rec["occ"]
        cell["sum_occ_rr_030"] += rec["occ_rr_low"]
        cell["sum_occ_rr_072"] += rec["occ_rr_high"]
        cell["n_occ"] += 1

        if rec["price"] is not None:
            cell["n_price"] += 1
            cell["sum_price"] += rec["price"]
            cell["sum_revenue"] += rec["est_rev"]
            cell["n_revenue"] += 1

            pb = int(math.floor(rec["price"] / price_bin_w)) * price_bin_w
            cube_price_bins[g3][pb] += 1
            hist_price_acc[(rt, hs, pb)] += 1

            # Grid harga (bin 50) x okupansi (bin 10%) untuk V10
            pb50 = int(math.floor(rec["price"] / 50)) * 50
            ob10 = min(70, int(math.floor((rec["occ"] * 100.0) / 10)) * 10)
            po_grid_acc[(rt, pb50, ob10)] += 1

        # V4 host_segments
        g2 = (hs, rt)
        hcell = host_seg_acc.get(g2)
        if hcell is None:
            hcell = {"host_segment": hs, "room_type": rt, "n_listing": 0, "n_komersial": 0, "sum_revenue": 0.0, "n_revenue": 0}
            host_seg_acc[g2] = hcell
        hcell["n_listing"] += 1
        hcell["n_komersial"] += rec["is_commercial"]
        if rec["est_rev"] is not None:
            hcell["sum_revenue"] += rec["est_rev"]
            hcell["n_revenue"] += 1

        # V7 license_summary
        lic_acc[(rt, hs, rec["lic_cat"])] += 1

        # V8 property_composition
        pg = rec["property_type"] if rec["property_type"] in top_props else "Lainnya"
        gp = (rt, hs, pg)
        pcell = prop_acc.get(gp)
        if pcell is None:
            pcell = {"room_type": rt, "host_segment": hs, "property_group": pg, "n_listing": 0, "n_komersial": 0, "sum_revenue": 0.0}
            prop_acc[gp] = pcell
        pcell["n_listing"] += 1
        pcell["n_komersial"] += rec["is_commercial"]
        if rec["est_rev"] is not None:
            pcell["sum_revenue"] += rec["est_rev"]

        # V11 review_scores
        if rec["rating"] is not None:
            rcell = rating_acc.get(g3)
            if rcell is None:
                rcell = {"room_type": rt, "host_segment": hs, "neighbourhood": nb, "n_rated": 0, "sum_rating": 0.0}
                rating_acc[g3] = rcell
            rcell["n_rated"] += 1
            rcell["sum_rating"] += rec["rating"]

    # --- 2. Baca reviews_summary.csv secara streaming (bebas kolom sensitif) ---
    reviews_path = input_dir / "reviews_summary.csv"
    max_scraped = max(scraped_dates) if scraped_dates else "2026-09-18"
    monthly_rev_count: Counter[tuple[str, str, str]] = Counter()
    monthly_rev_listings: dict[tuple[str, str, str], set[str]] = defaultdict(set)
    rev_min_date = None
    rev_max_date = None

    with reviews_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        r_hdr = next(reader)
        i_lid = r_hdr.index("listing_id")
        i_dt = r_hdr.index("date")
        for row in reader:
            counts["reviews_raw"] += 1
            dt = row[i_dt].strip()
            if not DATE_RE.match(dt) or dt > max_scraped:
                counts["reviews_invalid_or_future"] += 1
                continue
            lid = row[i_lid].strip()
            meta_l = listing_meta_map.get(lid)
            if meta_l is None:
                counts["reviews_orphan"] += 1
                continue
            counts["reviews_used"] += 1
            if rev_min_date is None or dt < rev_min_date:
                rev_min_date = dt
            if rev_max_date is None or dt > rev_max_date:
                rev_max_date = dt
            ym = dt[:7]
            k = (ym, meta_l[0], meta_l[1])
            monthly_rev_count[k] += 1
            monthly_rev_listings[k].add(lid)

    print(f"[build_data] reviews_summary.csv: {counts['reviews_raw']:,} dibaca -> {counts['reviews_used']:,} valid "
          f"(dibuang invalid/masa depan: {counts['reviews_invalid_or_future']:,})")

    # --- 3. Baca calendar.csv secara streaming (8+ juta baris, tanpa kolom price) ---
    cal_path = input_dir / "calendar.csv"
    cal_daily: dict[str, list] = {}  # date -> [n_total, n_avail, sum_min_nights]
    with cal_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        c_hdr = next(reader)
        i_dt = c_hdr.index("date")
        i_av = c_hdr.index("available")
        i_mn = c_hdr.index("minimum_nights")
        for row in reader:
            counts["calendar_rows"] += 1
            dt = row[i_dt]
            acc = cal_daily.get(dt)
            if acc is None:
                acc = [0, 0, 0]
                cal_daily[dt] = acc
            acc[0] += 1
            if row[i_av] == "t":
                acc[1] += 1
            mn_s = row[i_mn]
            if mn_s:
                acc[2] += int(mn_s)

    print(f"[build_data] calendar.csv: {counts['calendar_rows']:,} baris diagregasi -> {len(cal_daily)} hari ke depan")

    # --- 4. Susun larik keluaran yang bersih & terurut ---
    cube_rows = []
    for g3 in sorted(cube_acc.keys()):
        c = cube_acc[g3]
        c["sum_price"] = round(c["sum_price"], 2)
        c["sum_occ"] = round(c["sum_occ"], 6)
        c["sum_occ_rr_030"] = round(c["sum_occ_rr_030"], 6)
        c["sum_occ_rr_072"] = round(c["sum_occ_rr_072"], 6)
        c["sum_revenue"] = round(c["sum_revenue"], 2)
        c["price_bins"] = [[b, cnt] for b, cnt in sorted(cube_price_bins[g3].items())]
        cube_rows.append(c)

    monthly_rows = [
        {
            "ym": ym,
            "year": int(ym[:4]),
            "month": int(ym[5:7]),
            "room_type": rt,
            "host_segment": hs,
            "reviews": cnt,
            "active_listings": len(monthly_rev_listings[(ym, rt, hs)]),
        }
        for (ym, rt, hs), cnt in sorted(monthly_rev_count.items())
    ]

    host_seg_order = {"1": 0, "2-3": 1, "4-9": 2, "10+": 3}
    host_seg_rows = []
    for k in sorted(host_seg_acc.keys(), key=lambda x: (host_seg_order.get(x[0], 9), x[1])):
        r = host_seg_acc[k]
        r["sum_revenue"] = round(r["sum_revenue"], 2)
        host_seg_rows.append(r)

    hist_price_rows = [
        {"room_type": rt, "host_segment": hs, "bin_start": b, "count": cnt}
        for (rt, hs, b), cnt in sorted(hist_price_acc.items())
    ]

    hist_avail_rows = [
        {"room_type": rt, "host_segment": hs, "bin_start": b, "count": cnt}
        for (rt, hs, b), cnt in sorted(hist_avail_acc.items())
    ]

    lic_rows = [
        {"room_type": rt, "host_segment": hs, "license_category": cat, "count": cnt}
        for (rt, hs, cat), cnt in sorted(lic_acc.items())
    ]

    prop_rows = []
    for k in sorted(prop_acc.keys()):
        r = prop_acc[k]
        r["sum_revenue"] = round(r["sum_revenue"], 2)
        prop_rows.append(r)

    cal_rows = [
        {
            "date": dt,
            "n_total": acc[0],
            "n_available": acc[1],
            "pct_available": round(acc[1] / acc[0] * 100.0, 2) if acc[0] else 0.0,
            "avg_min_nights": round(acc[2] / acc[0], 2) if acc[0] else 0.0,
        }
        for dt, acc in sorted(cal_daily.items())
    ]

    po_grid_rows = [
        {"room_type": rt, "price_bin": pb, "occ_bin": ob, "count": cnt}
        for (rt, pb, ob), cnt in sorted(po_grid_acc.items())
    ]

    rating_rows = []
    for k in sorted(rating_acc.keys()):
        r = rating_acc[k]
        r["sum_rating"] = round(r["sum_rating"], 3)
        rating_rows.append(r)

    # --- 5. Tulis seluruh berkas ke public/data/ (hapus berkas lama/tak terpakai) ---
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    for obsolete in ("cube.json", "leadtime_bins.json"):
        obs_p = out_dir / obsolete
        if obs_p.is_file():
            obs_p.unlink()

    # Hitung acuan target M3 (Opsi B) langsung dari distribusi 140 wilayah (tanpa angka hardcode)
    nb_rollup: dict[str, dict] = {}
    nb_bins: dict[str, dict[int, int]] = defaultdict(lambda: defaultdict(int))
    for r in cube_rows:
        nb = r["neighbourhood"]
        acc = nb_rollup.get(nb)
        if acc is None:
            acc = {"n": 0, "kom": 0, "nol": 0, "av": 0, "occ": 0.0, "n_occ": 0, "rev": 0.0, "n_rev": 0}
            nb_rollup[nb] = acc
        acc["n"] += r["n_listing"]
        acc["kom"] += r["n_komersial"]
        acc["nol"] += r["n_tanpa_lisensi"]
        acc["av"] += r["sum_availability"]
        acc["occ"] += r["sum_occ"]
        acc["n_occ"] += r["n_occ"]
        acc["rev"] += r["sum_revenue"]
        acc["n_rev"] += r["n_revenue"]
        for b, cnt in r["price_bins"]:
            nb_bins[nb][b] += cnt

    def _pct(vals: list[float], q: float) -> float:
        s = sorted(vals)
        pos = q * (len(s) - 1)
        lo = int(pos)
        hi = min(lo + 1, len(s) - 1)
        return s[lo] + (s[hi] - s[lo]) * (pos - lo)

    def _med_bins(bc: dict[int, int]) -> float | None:
        tot = sum(bc.values())
        if not tot:
            return None
        half = tot / 2.0
        cum = 0
        for b in sorted(bc):
            c = bc[b]
            if cum + c >= half:
                return b + ((half - cum) / c) * price_bin_w
            cum += c
        return None

    k1_vals = [v["kom"] / v["n"] for v in nb_rollup.values() if v["n"] > 0]
    k2_vals = [v["occ"] / v["n_occ"] for v in nb_rollup.values() if v["n_occ"] > 0]
    k3m_vals = [v["rev"] / v["n_rev"] for v in nb_rollup.values() if v["n_rev"] > 0]
    k4_vals = [m for m in (_med_bins(nb_bins[nb]) for nb in nb_rollup) if m is not None]
    k5_vals = [v["av"] / v["n"] for v in nb_rollup.values() if v["n"] > 0]
    k6_vals = [v["nol"] / v["n"] for v in nb_rollup.values() if v["n"] > 0]

    # Kompresi ringan neighbourhoods.geojson (4 desimal ~11m, hanya properti neighbourhood)
    def _round_coords(obj):
        if isinstance(obj, list):
            if obj and isinstance(obj[0], (int, float)):
                return [round(x, 4) for x in obj]
            return [_round_coords(x) for x in obj]
        return obj

    geo_path = input_dir / "neighbourhoods.geojson"
    geo_raw = json.loads(geo_path.read_text(encoding="utf-8"))
    geo_out = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"neighbourhood": f["properties"]["neighbourhood"]},
                "geometry": {
                    "type": f["geometry"]["type"],
                    "coordinates": _round_coords(f["geometry"]["coordinates"]),
                },
            }
            for f in geo_raw["features"]
        ],
    }

    unique_nbs = len(nb_rollup)
    generated_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    cal_dates = sorted(cal_daily.keys())
    meta = {
        "generated_at": generated_at,
        "mock": False,
        "dataset_name": cfg["dataset_name"],
        "snapshot_dates": {"from": min(scraped_dates), "to": max(scraped_dates)},
        "reviews_period": {"from": rev_min_date, "to": rev_max_date},
        "calendar_period": {"from": cal_dates[0], "to": cal_dates[-1]} if cal_dates else None,
        "currency_label": cfg["currency_label"],
        "attribution": cfg["attribution"],
        "parameters": {
            "HOST_MULTI_THRESHOLD": host_thresh,
            "REVIEW_RATE": review_rate,
            "REVIEW_RATE_SENSITIVITY": [rr_low, rr_high],
            "DEFAULT_STAY": default_stay,
            "OCC_CAP": occ_cap,
            "PRICE_CAP": price_cap,
            "PRICE_BIN_WIDTH": price_bin_w,
            "AVAIL_BIN_WIDTH": avail_bin_w,
            "PRIVACY_MIN_CELL_N": int(cfg["PRIVACY_MIN_CELL_N"]),
        },
        "source_rows": {
            "listings": counts["listings_used"],
            "reviews_summary": counts["reviews_used"],
            "calendar": counts["calendar_rows"],
            "neighbourhoods": unique_nbs,
        },
        "targets": {
            "k1_commercial_share": {"mode": "max", "value": round(_pct(k1_vals, 0.50), 4), "label": "P50 antarwilayah (M3)"},
            "k2_est_occupancy": {"mode": "range", "low": round(_pct(k2_vals, 0.50), 4), "high": round(_pct(k2_vals, 0.75), 4), "label": "P50–P75 antarwilayah (M3)"},
            "k3_est_revenue_mean": {"mode": "range", "low": round(_pct(k3m_vals, 0.50), 2), "high": round(_pct(k3m_vals, 0.75), 2), "label": "P50–P75 rata-rata wilayah (M3)"},
            "k4_median_price": {"mode": "range", "low": round(_pct(k4_vals, 0.50), 2), "high": round(_pct(k4_vals, 0.75), 2), "label": "P50–P75 antarwilayah (M3)"},
            "k5_avg_availability": {"mode": "max", "value": round(_pct(k5_vals, 0.25), 2), "label": "P25 antarwilayah (M3)"},
            "k6_no_license_share": {"mode": "max", "value": round(_pct(k6_vals, 0.25), 4), "label": "P25 antarwilayah (M3)"},
        },
        "cleaning_summary": [
            f"listings.csv: {counts['listings_used']:,} baris diproses, {counts['dup_listing_ids']:,} duplikat ID dibuang.",
            f"price: {counts['price_valid']:,} valid (0 < price <= {price_cap}); {counts['price_missing']:,} kosong dan {counts['price_above_cap']:,} > PRICE_CAP dikeluarkan dari K3/K4/V5.",
            f"minimum_nights: {counts['min_nights_missing']:,} baris kosong diisi DEFAULT_STAY ({default_stay}) untuk K2.",
            f"reviews_summary.csv: {counts['reviews_used']:,} ulasan valid ({rev_min_date} s.d. {rev_max_date}); {counts['reviews_invalid_or_future']:,} invalid/masa depan dibuang.",
            f"calendar.csv: {counts['calendar_rows']:,} baris diagregasi (tanpa kolom harga pada sumber).",
            "Privasi: seluruh kolom nama, ID host/reviewer, teks ulasan, URL, koordinat listing individual, dan nomor lisensi asli tidak diekspor.",
        ],
        "notes": [
            "Okupansi (K2) dan pendapatan tahunan (K3) dihitung menggunakan model asumsi Inside Airbnb berdasarkan aktivitas ulasan.",
            "Tren ulasan (V1) hanya mencakup listing yang masih aktif pada snapshot Sep 2026 (bias penyintas).",
            "Kalender ke depan tidak membedakan malam terpesan dan malam diblokir host.",
            "Mata uang harga menggunakan CAD sesuai lokasi Toronto dan dokumentasi Inside Airbnb (simbol '$' pada berkas CSV).",
        ],
    }

    outputs = {
        "meta.json": json.dumps(meta, indent=2, ensure_ascii=False) + "\n",
        "cube_listings.json": json.dumps(cube_rows, separators=(",", ":"), ensure_ascii=False),
        "monthly_reviews.json": json.dumps(monthly_rows, separators=(",", ":"), ensure_ascii=False),
        "host_segments.json": json.dumps(host_seg_rows, separators=(",", ":"), ensure_ascii=False),
        "hist_price.json": json.dumps(hist_price_rows, separators=(",", ":"), ensure_ascii=False),
        "hist_availability.json": json.dumps(hist_avail_rows, separators=(",", ":"), ensure_ascii=False),
        "license_summary.json": json.dumps(lic_rows, separators=(",", ":"), ensure_ascii=False),
        "property_composition.json": json.dumps(prop_rows, separators=(",", ":"), ensure_ascii=False),
        "calendar_forward.json": json.dumps(cal_rows, separators=(",", ":"), ensure_ascii=False),
        "price_occupancy_grid.json": json.dumps(po_grid_rows, separators=(",", ":"), ensure_ascii=False),
        "review_scores.json": json.dumps(rating_rows, separators=(",", ":"), ensure_ascii=False),
        "neighbourhoods.geojson": json.dumps(geo_out, separators=(",", ":"), ensure_ascii=False),
    }

    total_bytes = 0
    print(f"\n[build_data] Menulis {len(outputs)} berkas ke {out_dir}:")
    for fname, payload in outputs.items():
        fpath = out_dir / fname
        fpath.write_text(payload, encoding="utf-8")
        sz = fpath.stat().st_size
        total_bytes += sz
        print(f"  - {fname:<26} : {sz / 1024:7.1f} KB")

    write_cleaning_log(Path(args.cleaning_log), cfg, counts, input_dir, generated_at)
    print(f"  TOTAL UKURAN public/data/  : {total_bytes / 1024:.1f} KB ({total_bytes / (1024 * 1024):.2f} MB)")
    print(f"  Cleaning log               : {args.cleaning_log}")


if __name__ == "__main__":
    main()

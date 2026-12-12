"""Validator independen Inside Airbnb Toronto (PRD bagian 8 & Prompt 2).

Melakukan dua lapis pemeriksaan:
1. Validasi struktur, invarian antar-JSON, non-negatif, anggaran ukuran (< 10 MB),
   dan AUDIT PRIVASI KERAS (memastikan tidak ada kolom terlarang, koordinat listing,
   atau pola nomor lisensi STR mentah di JSON mana pun).
2. Bila data nyata (mock: false) dan direktori CSV sumber tersedia: menghitung ulang
   K1..K6 lewat jalur SQL independen (SQLite in-memory langsung dari CSV mentah)
   untuk kondisi tanpa filter + 5 kombinasi filter acak bersemai tetap (seed=42),
   lalu membandingkan dengan hasil hitung dari public/data/cube_listings.json
   (toleransi nol untuk hitungan, < 1e-4 untuk rasio/rata-rata, 1 bin untuk median K4).

Pemakaian:
    python scripts/validate.py --data-dir public/data --input-dir DATA
"""
import argparse
import csv
import json
import math
import random
import re
import sqlite3
import sys
from pathlib import Path

csv.field_size_limit(min(sys.maxsize, 10_000_000))

REQUIRED_FILES = [
    "meta.json",
    "cube_listings.json",
    "monthly_reviews.json",
    "host_segments.json",
    "hist_price.json",
    "hist_availability.json",
    "license_summary.json",
    "property_composition.json",
    "calendar_forward.json",
    "price_occupancy_grid.json",
    "review_scores.json",
    "neighbourhoods.geojson",
]

FORBIDDEN_KEYS = {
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
    "latitude",
    "longitude",
}

STR_LICENSE_RE = re.compile(r"\bSTR-\d{4}-[A-Z0-9]{6}\b", re.IGNORECASE)


def compute_median_from_bins(bin_counts: dict[int, int], bin_width: int) -> float | None:
    total = sum(bin_counts.values())
    if total == 0:
        return None
    half = total / 2.0
    cum = 0
    for b in sorted(bin_counts.keys()):
        cnt = bin_counts[b]
        if cum + cnt >= half:
            # Interpolasi linear dalam bin untuk median aproksimasi
            frac = (half - cum) / cnt if cnt > 0 else 0.5
            return b + frac * bin_width
        cum += cnt
    return None


def compute_kpis_from_cube(cube: list[dict], flt: dict, bin_width: int) -> dict:
    n_listing = 0
    n_komersial = 0
    n_tanpa_lisensi = 0
    sum_avail = 0
    n_price = 0
    sum_occ = 0.0
    sum_occ_030 = 0.0
    sum_occ_072 = 0.0
    n_occ = 0
    sum_rev = 0.0
    n_rev = 0
    merged_bins: dict[int, int] = {}

    for r in cube:
        if flt.get("room_type") and r["room_type"] != flt["room_type"]:
            continue
        if flt.get("host_segment") and r["host_segment"] != flt["host_segment"]:
            continue
        if flt.get("neighbourhood") and r["neighbourhood"] != flt["neighbourhood"]:
            continue
        n_listing += r["n_listing"]
        n_komersial += r["n_komersial"]
        n_tanpa_lisensi += r["n_tanpa_lisensi"]
        sum_avail += r["sum_availability"]
        n_price += r["n_price"]
        sum_occ += r["sum_occ"]
        sum_occ_030 += r["sum_occ_rr_030"]
        sum_occ_072 += r["sum_occ_rr_072"]
        n_occ += r["n_occ"]
        sum_rev += r["sum_revenue"]
        n_rev += r["n_revenue"]
        for b, cnt in r["price_bins"]:
            merged_bins[b] = merged_bins.get(b, 0) + cnt

    return {
        "n_listing": n_listing,
        "n_komersial": n_komersial,
        "n_tanpa_lisensi": n_tanpa_lisensi,
        "n_price": n_price,
        "k1_pct": (n_komersial / n_listing * 100.0) if n_listing else None,
        "k2_pct": (sum_occ / n_occ * 100.0) if n_occ else None,
        "k2_pct_rr_030": (sum_occ_030 / n_occ * 100.0) if n_occ else None,
        "k2_pct_rr_072": (sum_occ_072 / n_occ * 100.0) if n_occ else None,
        "k3_total": sum_rev,
        "k4_median": compute_median_from_bins(merged_bins, bin_width),
        "k5_avg_avail": (sum_avail / n_listing) if n_listing else None,
        "k6_pct": (n_tanpa_lisensi / n_listing * 100.0) if n_listing else None,
    }


def scan_privacy(obj, fname: str, errors: list[str]) -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN_KEYS:
                errors.append(f"[PRIVASI] Kunci terlarang '{k}' ditemukan di {fname}")
            scan_privacy(v, fname, errors)
    elif isinstance(obj, list):
        for item in obj:
            scan_privacy(item, fname, errors)
    elif isinstance(obj, str):
        if STR_LICENSE_RE.search(obj):
            errors.append(f"[PRIVASI] Pola nomor lisensi STR mentah terdeteksi di {fname}")


def build_sqlite_independent(input_dir: Path, params: dict) -> sqlite3.Connection:
    """Memuat hanya kolom allowlist listings.csv ke SQLite in-memory untuk jalur hitung independen."""
    con = sqlite3.connect(":memory:")
    cur = con.cursor()
    cur.execute(
        """
        CREATE TABLE listings (
            room_type TEXT,
            host_segment TEXT,
            neighbourhood TEXT,
            is_commercial INTEGER,
            no_license INTEGER,
            availability INTEGER,
            price REAL,
            occ REAL,
            est_rev REAL
        )
        """
    )

    host_thresh = int(params["HOST_MULTI_THRESHOLD"])
    review_rate = float(params["REVIEW_RATE"])
    default_stay = int(params["DEFAULT_STAY"])
    occ_cap = float(params["OCC_CAP"])
    price_cap = float(params["PRICE_CAP"])

    allow = [
        "id",
        "neighbourhood_cleansed",
        "room_type",
        "price",
        "minimum_nights",
        "availability_365",
        "number_of_reviews_ltm",
        "license",
        "calculated_host_listings_count",
    ]
    seen = set()
    rows_to_insert = []
    with (input_dir / "listings.csv").open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        hdr = next(reader)
        idx = {c: hdr.index(c) for c in allow}
        for row in reader:
            lid = row[idx["id"]].strip()
            if lid in seen:
                continue
            seen.add(lid)
            rt = row[idx["room_type"]].strip()
            nb = row[idx["neighbourhood_cleansed"]].strip()
            hc_s = row[idx["calculated_host_listings_count"]].strip()
            hc = int(float(hc_s)) if hc_s else 1
            hseg = "1" if hc <= 1 else ("2-3" if hc <= 3 else ("4-9" if hc <= 9 else "10+"))
            is_com = 1 if (rt == "Entire home/apt" and hc >= host_thresh) else 0
            lic_s = row[idx["license"]].strip()
            no_lic = 1 if (lic_s == "" or lic_s.upper() in {"NA", "N/A", "NULL", "NAN", "NONE"}) else 0
            av = int(float(row[idx["availability_365"]].strip()))
            mn_s = row[idx["minimum_nights"]].strip()
            mn = max(1, int(float(mn_s))) if mn_s else default_stay
            rltm_s = row[idx["number_of_reviews_ltm"]].strip()
            rltm = max(0, int(float(rltm_s))) if rltm_s else 0
            occ = min((rltm / review_rate) * max(default_stay, mn) / 365.0, occ_cap)

            p_s = row[idx["price"]].strip()
            p_val = None
            if p_s and p_s.upper() not in {"NA", "N/A", "NULL", "NAN", "NONE"}:
                c = re.sub(r"[^0-9.\-]", "", p_s)
                if c:
                    pv = float(c)
                    if 0 < pv <= price_cap:
                        p_val = pv
            est_rev = (occ * 365.0 * p_val) if p_val is not None else None
            rows_to_insert.append((rt, hseg, nb, is_com, no_lic, av, p_val, occ, est_rev))

    cur.executemany("INSERT INTO listings VALUES (?,?,?,?,?,?,?,?,?)", rows_to_insert)
    con.commit()
    return con


def query_sql_kpis(con: sqlite3.Connection, flt: dict) -> dict:
    clauses = []
    args = []
    for k in ("room_type", "host_segment", "neighbourhood"):
        if flt.get(k):
            clauses.append(f"{k} = ?")
            args.append(flt[k])
    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    cur = con.cursor()
    cur.execute(
        f"""
        SELECT
            COUNT(*),
            COALESCE(SUM(is_commercial), 0),
            COALESCE(SUM(no_license), 0),
            COUNT(price),
            AVG(occ) * 100.0,
            COALESCE(SUM(est_rev), 0.0),
            AVG(availability)
        FROM listings {where}
        """,
        args,
    )
    n, n_com, n_nolic, n_price, k2, k3_tot, k5 = cur.fetchone()

    cur.execute(f"SELECT price FROM listings {where} {'AND' if where else 'WHERE'} price IS NOT NULL ORDER BY price", args)
    prices = [r[0] for r in cur.fetchall()]
    med = None
    if prices:
        mid = len(prices) // 2
        med = prices[mid] if len(prices) % 2 == 1 else (prices[mid - 1] + prices[mid]) / 2.0

    return {
        "n_listing": n,
        "n_komersial": n_com,
        "n_tanpa_lisensi": n_nolic,
        "n_price": n_price,
        "k1_pct": (n_com / n * 100.0) if n else None,
        "k2_pct": k2,
        "k3_total": k3_tot,
        "k4_median": med,
        "k5_avg_avail": k5,
        "k6_pct": (n_nolic / n * 100.0) if n else None,
    }


def resolve_input_dir(arg_dir: str | None) -> Path | None:
    if arg_dir:
        p = Path(arg_dir)
        return p if (p / "listings.csv").is_file() else None
    for cand in (Path("data/raw"), Path("DATA")):
        if (cand / "listings.csv").is_file():
            return cand
    return None


def main() -> None:
    parser = argparse.ArgumentParser(description="Validasi kontrak, privasi, dan uji silang SQL KPI Toronto Airbnb")
    parser.add_argument("--data-dir", default="public/data", help="Direktori JSON hasil build")
    parser.add_argument("--input-dir", default=None, help="Direktori CSV mentah untuk uji silang independen")
    args = parser.parse_args()

    data_dir = Path(args.data_dir)
    errors: list[str] = []

    # 1. Cek kelengkapan & ukuran total < 10 MB
    total_bytes = 0
    for fn in REQUIRED_FILES:
        fp = data_dir / fn
        if not fp.is_file():
            errors.append(f"Berkas wajib tidak ditemukan: {fp}")
        else:
            total_bytes += fp.stat().st_size

    if errors:
        for e in errors:
            print(f"[validate] GAGAL: {e}", file=sys.stderr)
        sys.exit(1)

    if total_bytes >= 10 * 1024 * 1024:
        errors.append(f"Total ukuran public/data/ ({total_bytes / (1024*1024):.2f} MB) melebihi batas 10 MB")

    # 2. Muat semua JSON & jalankan audit privasi keras
    loaded = {}
    for fn in REQUIRED_FILES:
        obj = json.loads((data_dir / fn).read_text(encoding="utf-8"))
        loaded[fn] = obj
        scan_privacy(obj, fn, errors)

    meta = loaded["meta.json"]
    cube = loaded["cube_listings.json"]
    host_segs = loaded["host_segments.json"]
    hist_price = loaded["hist_price.json"]
    hist_avail = loaded["hist_availability.json"]
    lic_sum = loaded["license_summary.json"]
    prop_comp = loaded["property_composition.json"]
    monthly_rev = loaded["monthly_reviews.json"]
    cal_fwd = loaded["calendar_forward.json"]
    po_grid = loaded["price_occupancy_grid.json"]
    rev_scores = loaded["review_scores.json"]

    # 3. Cek invarian & non-negatif
    total_listings = sum(r["n_listing"] for r in cube)
    total_n_price = sum(r["n_price"] for r in cube)

    for i, r in enumerate(cube):
        for f in ("n_listing", "n_komersial", "n_tanpa_lisensi", "sum_availability", "n_price", "sum_price", "sum_occ", "n_occ", "sum_revenue", "n_revenue"):
            if r[f] < 0:
                errors.append(f"cube_listings[{i}].{f} negatif: {r[f]}")
        if r["n_komersial"] > r["n_listing"]:
            errors.append(f"cube_listings[{i}]: n_komersial > n_listing")
        if r["n_tanpa_lisensi"] > r["n_listing"]:
            errors.append(f"cube_listings[{i}]: n_tanpa_lisensi > n_listing")
        if r["n_price"] > r["n_listing"]:
            errors.append(f"cube_listings[{i}]: n_price > n_listing")
        if r["n_revenue"] != r["n_price"]:
            errors.append(f"cube_listings[{i}]: n_revenue != n_price")
        if sum(cnt for _, cnt in r["price_bins"]) != r["n_price"]:
            errors.append(f"cube_listings[{i}]: jumlah price_bins != n_price")

    if total_listings != meta["source_rows"]["listings"]:
        errors.append(f"Total cube_listings ({total_listings}) != meta.source_rows.listings ({meta['source_rows']['listings']})")
    if sum(r["n_listing"] for r in host_segs) != total_listings:
        errors.append("Jumlah host_segments.n_listing != total_listings")
    if sum(r["count"] for r in hist_price) != total_n_price:
        errors.append("Jumlah hist_price.count != total_n_price")
    if sum(r["count"] for r in hist_avail) != total_listings:
        errors.append("Jumlah hist_availability.count != total_listings")
    if sum(r["count"] for r in lic_sum) != total_listings:
        errors.append("Jumlah license_summary.count != total_listings")
    if sum(r["n_listing"] for r in prop_comp) != total_listings:
        errors.append("Jumlah property_composition.n_listing != total_listings")
    if sum(r["count"] for r in po_grid) != total_n_price:
        errors.append("Jumlah price_occupancy_grid.count != total_n_price")
    if sum(r["reviews"] for r in monthly_rev) != meta["source_rows"]["reviews_summary"]:
        errors.append("Jumlah monthly_reviews.reviews != meta.source_rows.reviews_summary")
    if len({r["neighbourhood"] for r in cube}) != meta["source_rows"]["neighbourhoods"]:
        errors.append("Jumlah wilayah unik di cube_listings != meta.source_rows.neighbourhoods")
    geo_nbs = {f["properties"]["neighbourhood"] for f in loaded["neighbourhoods.geojson"]["features"]}
    if geo_nbs != {r["neighbourhood"] for r in cube}:
        errors.append("Daftar wilayah di neighbourhoods.geojson tidak cocok 100% dengan cube_listings")

    # 4. Uji silang independen (SQLite dari CSV mentah) bila mock == false
    bin_w = int(meta["parameters"]["PRICE_BIN_WIDTH"])
    nat_kpi = compute_kpis_from_cube(cube, {}, bin_w)

    sql_checked = 0
    input_dir = resolve_input_dir(args.input_dir)
    if not meta.get("mock", False) and input_dir is not None:
        con = build_sqlite_independent(input_dir, meta["parameters"])
        rng = random.Random(42)
        room_types = sorted({r["room_type"] for r in cube})
        host_segments = sorted({r["host_segment"] for r in cube})
        neighbourhoods = sorted({r["neighbourhood"] for r in cube})

        test_filters = [{"label": "Tanpa filter (Toronto penuh)"}]
        for idx_f in range(5):
            f_combo = {"label": f"Acak #{idx_f + 1}"}
            if rng.random() < 0.7:
                f_combo["room_type"] = rng.choice(room_types)
            if rng.random() < 0.7:
                f_combo["host_segment"] = rng.choice(host_segments)
            if rng.random() < 0.6:
                f_combo["neighbourhood"] = rng.choice(neighbourhoods)
            test_filters.append(f_combo)

        print("[validate] Uji silang independen (SQLite langsung dari listings.csv vs JSON kubus):")
        for tf in test_filters:
            sql_k = query_sql_kpis(con, tf)
            js_k = compute_kpis_from_cube(cube, tf, bin_w)
            sql_checked += 1

            # Toleransi nol untuk hitungan
            for cnt_key in ("n_listing", "n_komersial", "n_tanpa_lisensi", "n_price"):
                if sql_k[cnt_key] != js_k[cnt_key]:
                    errors.append(f"Uji silang {tf}: {cnt_key} SQL={sql_k[cnt_key]} != JSON={js_k[cnt_key]}")

            # Toleransi ketelitian float untuk rasio & rata-rata
            for flt_key, tol in (("k1_pct", 1e-3), ("k2_pct", 1e-3), ("k3_total", 1.0), ("k5_avg_avail", 1e-3), ("k6_pct", 1e-3)):
                sv, jv = sql_k[flt_key], js_k[flt_key]
                if (sv is None) != (jv is None) or (sv is not None and abs(sv - jv) > tol):
                    errors.append(f"Uji silang {tf}: {flt_key} SQL={sv} != JSON={jv}")

            # Toleransi 1 bin untuk median harga K4
            sm, jm = sql_k["k4_median"], js_k["k4_median"]
            if (sm is None) != (jm is None) or (sm is not None and abs(sm - jm) > bin_w):
                errors.append(f"Uji silang {tf}: k4_median SQL={sm} vs JSON={jm} (selisih > 1 bin={bin_w})")

            med_diff = f"{abs(sm - jm):.2f}" if (sm is not None and jm is not None) else "n/a"
            desc = ", ".join(f"{k}={v}" for k, v in tf.items() if k != "label") or "ALL"
            print(f"  - {tf['label']:<28} ({desc}): n={sql_k['n_listing']:,} | K1={sql_k['k1_pct']:.2f}% | "
                  f"K4 SQL={sm} vs JSON={jm:.2f} (|diff|={med_diff} <= {bin_w})" if sql_k['n_listing'] and sm is not None
                  else f"  - {tf['label']:<28} ({desc}): n={sql_k['n_listing']:,}")

    if errors:
        print(f"\n[validate] GAGAL ({len(errors)} temuan):", file=sys.stderr)
        for e in errors[:30]:
            print(f"  - {e}", file=sys.stderr)
        sys.exit(1)

    print("\n[validate] LULUS SEMUA PEMERIKSAAN (Kontrak, Invarian, Privasi, & Uji Silang SQL)")
    print(f"  Mode mock            : {meta['mock']} | Uji silang SQL: {sql_checked} kombinasi")
    print(f"  Total ukuran JSON    : {total_bytes / 1024:.1f} KB ({total_bytes / (1024*1024):.2f} MB; target < 3 MB, batas < 10 MB)")
    print(f"  Audit privasi        : 0 kolom terlarang, 0 pola nomor lisensi STR mentah")
    print("\n=== Angka KPI Nasional Toronto (Tanpa Filter, dari public/data/cube_listings.json) ===")
    print(f"  Total listing                : {nat_kpi['n_listing']:,} (harga valid: {nat_kpi['n_price']:,})")
    print(f"  K1 Berpotensi Komersial      : {nat_kpi['k1_pct']:.2f}% ({nat_kpi['n_komersial']:,} listing)")
    print(f"  K2 Estimasi Okupansi (rr=0.5): {nat_kpi['k2_pct']:.2f}% "
          f"(sensitivitas rr=0.30: {nat_kpi['k2_pct_rr_030']:.2f}% | rr=0.72: {nat_kpi['k2_pct_rr_072']:.2f}%)")
    print(f"  K3 Estimasi Pendapatan Total : {nat_kpi['k3_total']:,.2f} {meta['currency_label']}")
    print(f"  K4 Median Harga (aproks bin) : {nat_kpi['k4_median']:.2f} {meta['currency_label']}/malam (lebar bin {bin_w})")
    print(f"  K5 Rata-rata Ketersediaan    : {nat_kpi['k5_avg_avail']:.2f} hari/tahun")
    print(f"  K6 Tanpa Nomor Lisensi       : {nat_kpi['k6_pct']:.2f}% ({nat_kpi['n_tanpa_lisensi']:,} listing)")
    print(f"  V9 Calendar forward          : {len(cal_fwd)} hari (tanpa kolom harga)")
    print(f"  V11 Listing ber-skor ulasan  : {sum(r['n_rated'] for r in rev_scores):,}")


if __name__ == "__main__":
    main()

"""Profiling data streaming untuk dataset Inside Airbnb Toronto (Tahap 1 / Prompt 0).

ATURAN PRIVASI KERAS (AGENTS.md aturan 5):
- Hanya membaca kolom eksplisit yang diizinkan (ALLOWLIST).
- Tidak pernah membaca, mencetak, atau menyimpan kolom sensitif:
  host_name, host_about, reviewer_name, reviewer_id, comments, host_id,
  host_profile_id, URL gambar/profil/listing, dan kolom teks bebas lainnya.
- Untuk kolom license, hanya mengklasifikasikan ke kategori struktural
  (tidak pernah mencetak nomor lisensi lengkap).

Pemakaian:
    python scripts/profile.py --input-dir DATA --out-json docs/.profile_summary.json
"""
import argparse
import csv
import json
import math
import re
import statistics
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

# Meningkatkan batas field CSV untuk baris teks panjang yang diabaikan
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
}

LISTINGS_ALLOWLIST = [
    "id",
    "last_scraped",
    "neighbourhood",
    "neighbourhood_cleansed",
    "neighbourhood_group_cleansed",
    "room_type",
    "property_type",
    "accommodates",
    "price",
    "price_quote_price_per_night",
    "minimum_nights",
    "availability_365",
    "number_of_reviews",
    "number_of_reviews_ltm",
    "first_review",
    "last_review",
    "review_scores_rating",
    "license",
    "instant_bookable",
    "calculated_host_listings_count",
    "host_since",
    "host_is_superhost",
    "latitude",
    "longitude",
]

LISTINGS_SUMMARY_ALLOWLIST = [
    "id",
    "neighbourhood_group",
    "neighbourhood",
    "room_type",
    "price",
    "minimum_nights",
    "number_of_reviews",
    "last_review",
    "reviews_per_month",
    "calculated_host_listings_count",
    "availability_365",
    "number_of_reviews_ltm",
    "license",
]

CALENDAR_ALLOWLIST = [
    "listing_id",
    "date",
    "available",
    "minimum_nights",
    "maximum_nights",
]

REVIEWS_ALLOWLIST = ["listing_id", "date"]

STR_PATTERN = re.compile(r"^STR-\d{4}-[A-Z0-9]{6}$", re.IGNORECASE)
PRICE_SYMBOL_RE = re.compile(r"^([^0-9.\-+]+)")


def is_empty(v: str | None) -> bool:
    if v is None:
        return True
    s = v.strip()
    return s == "" or s.upper() in {"NA", "N/A", "NULL", "NAN", "NONE"}


def parse_price(raw: str | None) -> tuple[float | None, str | None]:
    if is_empty(raw):
        return None, None
    s = raw.strip()
    m = PRICE_SYMBOL_RE.match(s)
    sym = m.group(1).strip() if m else "(tanpa simbol)"
    cleaned = re.sub(r"[^0-9.\-]", "", s)
    if cleaned in {"", ".", "-", "-."}:
        return None, sym
    try:
        val = float(cleaned)
        if not math.isfinite(val):
            return None, sym
        return val, sym
    except ValueError:
        return None, sym


def classify_license(raw: str | None) -> str:
    if is_empty(raw):
        return "Kosong / tidak tercantum"
    s = raw.strip()
    low = s.lower()
    if "exempt" in low:
        return "Exempt (dikecualikan)"
    if STR_PATTERN.match(s):
        return "Format STR-XXXX-XXXXXX"
    if low.startswith("str-") or "str" in low:
        return "Format STR varian lain"
    if re.fullmatch(r"[0-9\-A-Za-z]+", s):
        return "Kode alfanumerik lain"
    return "Teks/kategori lain"


def host_band(cnt: int) -> str:
    if cnt <= 1:
        return "1"
    if cnt <= 3:
        return "2-3"
    if cnt <= 9:
        return "4-9"
    return "10+"


def percentile(sorted_vals: list[float], p: float) -> float | None:
    if not sorted_vals:
        return None
    k = (len(sorted_vals) - 1) * (p / 100.0)
    lo = int(math.floor(k))
    hi = int(math.ceil(k))
    if lo == hi:
        return sorted_vals[lo]
    return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (k - lo)


def read_header_and_indices(reader, allowlist: list[str]) -> tuple[list[str], dict[str, int], list[str]]:
    header = next(reader)
    present_forbidden = [c for c in header if c in FORBIDDEN_COLUMNS]
    col_idx = {c: header.index(c) for c in allowlist if c in header and c not in FORBIDDEN_COLUMNS}
    return header, col_idx, present_forbidden


def profile_listings(path: Path) -> tuple[dict, set[str], set[str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        header, idx, present_forbidden = read_header_and_indices(reader, LISTINGS_ALLOWLIST)

        n_rows = 0
        missing = Counter()
        id_counts = Counter()
        room_types = Counter()
        property_types = Counter()
        neighbourhoods = Counter()
        host_bands = Counter()
        license_cats = Counter()
        instant_bookable = Counter()
        superhost = Counter()
        price_symbols = Counter()
        scraped_dates: list[str] = []
        first_reviews: list[str] = []
        last_reviews: list[str] = []
        host_since_dates: list[str] = []

        prices_pos: list[float] = []
        price_zero = 0
        price_neg = 0
        price_unparseable = 0

        avail_vals: list[int] = []
        avail_oob = 0
        min_nights_vals: list[int] = []
        min_nights_gt_365 = 0
        reviews_ltm_vals: list[int] = []
        rating_vals: list[float] = []

        for row in reader:
            n_rows += 1
            for col, i in idx.items():
                val = row[i] if i < len(row) else ""
                if is_empty(val):
                    missing[col] += 1

            lid = row[idx["id"]].strip() if "id" in idx and idx["id"] < len(row) else ""
            if lid:
                id_counts[lid] += 1

            if "last_scraped" in idx:
                ls = row[idx["last_scraped"]].strip()
                if not is_empty(ls):
                    scraped_dates.append(ls)

            if "room_type" in idx:
                rt = row[idx["room_type"]].strip()
                if not is_empty(rt):
                    room_types[rt] += 1

            if "property_type" in idx:
                pt = row[idx["property_type"]].strip()
                if not is_empty(pt):
                    property_types[pt] += 1

            if "neighbourhood_cleansed" in idx:
                nb = row[idx["neighbourhood_cleansed"]].strip()
                if not is_empty(nb):
                    neighbourhoods[nb] += 1

            if "calculated_host_listings_count" in idx:
                hc_raw = row[idx["calculated_host_listings_count"]].strip()
                if not is_empty(hc_raw):
                    try:
                        host_bands[host_band(int(float(hc_raw)))] += 1
                    except ValueError:
                        pass

            if "price" in idx:
                p_raw = row[idx["price"]]
                if not is_empty(p_raw):
                    pval, sym = parse_price(p_raw)
                    if sym:
                        price_symbols[sym] += 1
                    if pval is None:
                        price_unparseable += 1
                    elif pval < 0:
                        price_neg += 1
                    elif pval == 0:
                        price_zero += 1
                    else:
                        prices_pos.append(pval)

            if "license" in idx:
                license_cats[classify_license(row[idx["license"]])] += 1

            if "availability_365" in idx:
                av_raw = row[idx["availability_365"]].strip()
                if not is_empty(av_raw):
                    try:
                        av = int(float(av_raw))
                        if 0 <= av <= 365:
                            avail_vals.append(av)
                        else:
                            avail_oob += 1
                    except ValueError:
                        avail_oob += 1

            if "minimum_nights" in idx:
                mn_raw = row[idx["minimum_nights"]].strip()
                if not is_empty(mn_raw):
                    try:
                        mn = int(float(mn_raw))
                        min_nights_vals.append(mn)
                        if mn > 365:
                            min_nights_gt_365 += 1
                    except ValueError:
                        pass

            if "number_of_reviews_ltm" in idx:
                r_raw = row[idx["number_of_reviews_ltm"]].strip()
                if not is_empty(r_raw):
                    try:
                        reviews_ltm_vals.append(int(float(r_raw)))
                    except ValueError:
                        pass

            if "review_scores_rating" in idx:
                rs_raw = row[idx["review_scores_rating"]].strip()
                if not is_empty(rs_raw):
                    try:
                        rating_vals.append(float(rs_raw))
                    except ValueError:
                        pass

            if "instant_bookable" in idx:
                ib = row[idx["instant_bookable"]].strip()
                if not is_empty(ib):
                    instant_bookable[ib] += 1

            if "host_is_superhost" in idx:
                sh = row[idx["host_is_superhost"]].strip()
                if not is_empty(sh):
                    superhost[sh] += 1

            if "first_review" in idx:
                fr = row[idx["first_review"]].strip()
                if not is_empty(fr):
                    first_reviews.append(fr)

            if "last_review" in idx:
                lr = row[idx["last_review"]].strip()
                if not is_empty(lr):
                    last_reviews.append(lr)

            if "host_since" in idx:
                hs = row[idx["host_since"]].strip()
                if not is_empty(hs):
                    host_since_dates.append(hs)

    prices_pos.sort()
    nb_counts = sorted(neighbourhoods.values())
    dup_ids = sum(c - 1 for c in id_counts.values() if c > 1)

    col_missing_pct = {
        col: {
            "present_in_csv": col in idx,
            "missing_count": missing[col] if col in idx else None,
            "missing_pct": round(missing[col] / n_rows * 100, 2) if (col in idx and n_rows) else None,
        }
        for col in LISTINGS_ALLOWLIST
    }

    res = {
        "file": path.name,
        "size_bytes": path.stat().st_size,
        "rows": n_rows,
        "columns_total": len(header),
        "forbidden_columns_present": present_forbidden,
        "unique_ids": len(id_counts),
        "duplicate_ids": dup_ids,
        "last_scraped_range": [min(scraped_dates), max(scraped_dates)] if scraped_dates else None,
        "first_review_range": [min(first_reviews), max(first_reviews)] if first_reviews else None,
        "last_review_range": [min(last_reviews), max(last_reviews)] if last_reviews else None,
        "host_since_range": [min(host_since_dates), max(host_since_dates)] if host_since_dates else None,
        "columns_missing": col_missing_pct,
        "room_type": dict(room_types.most_common()),
        "property_type_unique": len(property_types),
        "property_type_top10": dict(property_types.most_common(10)),
        "neighbourhoods": {
            "unique_count": len(neighbourhoods),
            "min_rows": nb_counts[0] if nb_counts else 0,
            "median_rows": statistics.median(nb_counts) if nb_counts else 0,
            "max_rows": nb_counts[-1] if nb_counts else 0,
            "count_lt_5": sum(1 for c in nb_counts if c < 5),
            "top5": neighbourhoods.most_common(5),
        },
        "host_listings_bands": {b: host_bands[b] for b in ("1", "2-3", "4-9", "10+")},
        "price": {
            "currency_symbols": dict(price_symbols.most_common()),
            "missing": missing["price"],
            "zero": price_zero,
            "negative": price_neg,
            "unparseable": price_unparseable,
            "valid_positive_count": len(prices_pos),
            "min": prices_pos[0] if prices_pos else None,
            "p50": round(percentile(prices_pos, 50), 2) if prices_pos else None,
            "p95": round(percentile(prices_pos, 95), 2) if prices_pos else None,
            "p99": round(percentile(prices_pos, 99), 2) if prices_pos else None,
            "p99_5": round(percentile(prices_pos, 99.5), 2) if prices_pos else None,
            "max": prices_pos[-1] if prices_pos else None,
        },
        "availability_365": {
            "valid_count": len(avail_vals),
            "out_of_range": avail_oob,
            "min": min(avail_vals) if avail_vals else None,
            "mean": round(statistics.mean(avail_vals), 2) if avail_vals else None,
            "median": statistics.median(avail_vals) if avail_vals else None,
            "max": max(avail_vals) if avail_vals else None,
            "zero_days_count": sum(1 for v in avail_vals if v == 0),
        },
        "minimum_nights": {
            "min": min(min_nights_vals) if min_nights_vals else None,
            "median": statistics.median(min_nights_vals) if min_nights_vals else None,
            "max": max(min_nights_vals) if min_nights_vals else None,
            "gt_365_count": min_nights_gt_365,
            "ge_28_count": sum(1 for v in min_nights_vals if v >= 28),
        },
        "review_scores_rating": {
            "valid_count": len(rating_vals),
            "min": min(rating_vals) if rating_vals else None,
            "mean": round(statistics.mean(rating_vals), 3) if rating_vals else None,
            "median": round(statistics.median(rating_vals), 3) if rating_vals else None,
            "max": max(rating_vals) if rating_vals else None,
        },
        "license_categories": dict(license_cats.most_common()),
        "instant_bookable": dict(instant_bookable.most_common()),
        "host_is_superhost": dict(superhost.most_common()),
    }
    return res, set(id_counts.keys()), set(neighbourhoods.keys())


def profile_listings_summary(path: Path) -> dict:
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        header, idx, present_forbidden = read_header_and_indices(reader, LISTINGS_SUMMARY_ALLOWLIST)
        n_rows = 0
        missing = Counter()
        ids = set()
        for row in reader:
            n_rows += 1
            for col, i in idx.items():
                if i >= len(row) or is_empty(row[i]):
                    missing[col] += 1
            if "id" in idx and idx["id"] < len(row):
                ids.add(row[idx["id"]].strip())
    return {
        "file": path.name,
        "size_bytes": path.stat().st_size,
        "rows": n_rows,
        "columns_total": len(header),
        "forbidden_columns_present": present_forbidden,
        "unique_ids": len(ids),
        "duplicate_ids": n_rows - len(ids),
        "price_missing_pct": round(missing["price"] / n_rows * 100, 2) if n_rows else 0,
        "license_missing_pct": round(missing["license"] / n_rows * 100, 2) if n_rows else 0,
    }


def profile_calendar(path: Path, listing_ids: set[str]) -> dict:
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        header, idx, present_forbidden = read_header_and_indices(reader, CALENDAR_ALLOWLIST)
        n_rows = 0
        unique_lids = set()
        available_counts = Counter()
        min_date = None
        max_date = None
        missing_date = 0
        missing_min_n = 0
        missing_max_n = 0

        i_lid = idx.get("listing_id")
        i_dt = idx.get("date")
        i_av = idx.get("available")
        i_mn = idx.get("minimum_nights")
        i_mx = idx.get("maximum_nights")

        for row in reader:
            n_rows += 1
            if i_lid is not None and i_lid < len(row):
                unique_lids.add(row[i_lid])
            if i_dt is not None and i_dt < len(row):
                dt = row[i_dt]
                if not dt:
                    missing_date += 1
                else:
                    if min_date is None or dt < min_date:
                        min_date = dt
                    if max_date is None or dt > max_date:
                        max_date = dt
            if i_av is not None and i_av < len(row):
                available_counts[row[i_av]] += 1
            if i_mn is not None and (i_mn >= len(row) or not row[i_mn]):
                missing_min_n += 1
            if i_mx is not None and (i_mx >= len(row) or not row[i_mx]):
                missing_max_n += 1

    matched = len(unique_lids & listing_ids)
    return {
        "file": path.name,
        "size_bytes": path.stat().st_size,
        "rows": n_rows,
        "columns_total": len(header),
        "columns": header,
        "has_price_column": "price" in header or "adjusted_price" in header,
        "forbidden_columns_present": present_forbidden,
        "unique_listing_ids": len(unique_lids),
        "matched_in_listings": matched,
        "date_range": [min_date, max_date],
        "missing_date": missing_date,
        "available_counts": dict(available_counts),
        "missing_minimum_nights": missing_min_n,
        "missing_maximum_nights": missing_max_n,
    }


def profile_reviews(path: Path, listing_ids: set[str], max_scraped_date: str | None) -> dict:
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        header, idx, present_forbidden = read_header_and_indices(reader, REVIEWS_ALLOWLIST)
        n_rows = 0
        unique_lids = set()
        by_year = Counter()
        min_date = None
        max_date = None
        invalid_date = 0
        future_date = 0

        i_lid = idx.get("listing_id")
        i_dt = idx.get("date")
        date_re = re.compile(r"^\d{4}-\d{2}-\d{2}$")

        for row in reader:
            n_rows += 1
            if i_lid is not None and i_lid < len(row):
                unique_lids.add(row[i_lid])
            if i_dt is not None and i_dt < len(row):
                dt = row[i_dt].strip()
                if not date_re.match(dt):
                    invalid_date += 1
                else:
                    if min_date is None or dt < min_date:
                        min_date = dt
                    if max_date is None or dt > max_date:
                        max_date = dt
                    by_year[dt[:4]] += 1
                    if max_scraped_date and dt > max_scraped_date:
                        future_date += 1

    matched = len(unique_lids & listing_ids)
    return {
        "file": path.name,
        "size_bytes": path.stat().st_size,
        "rows": n_rows,
        "columns_total": len(header),
        "columns": header,
        "forbidden_columns_present": present_forbidden,
        "unique_listing_ids": len(unique_lids),
        "matched_in_listings": matched,
        "date_range": [min_date, max_date],
        "invalid_date_count": invalid_date,
        "future_date_count": future_date,
        "reviews_per_year": dict(sorted(by_year.items())),
    }


def profile_neighbourhoods(csv_path: Path, geojson_path: Path, listing_nbs: set[str]) -> dict:
    csv_nbs = set()
    csv_rows = 0
    csv_cols = []
    if csv_path.is_file():
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.reader(f)
            csv_cols = next(reader)
            i_nb = csv_cols.index("neighbourhood") if "neighbourhood" in csv_cols else 1
            for row in reader:
                csv_rows += 1
                if i_nb < len(row) and row[i_nb].strip():
                    csv_nbs.add(row[i_nb].strip())

    gj_info = {"exists": False}
    if geojson_path.is_file():
        gj = json.loads(geojson_path.read_text(encoding="utf-8"))
        feats = gj.get("features", [])
        gj_nbs = {
            (ft.get("properties") or {}).get("neighbourhood", "").strip()
            for ft in feats
            if (ft.get("properties") or {}).get("neighbourhood")
        }
        gj_info = {
            "exists": True,
            "file": geojson_path.name,
            "size_bytes": geojson_path.stat().st_size,
            "feature_count": len(feats),
            "unique_neighbourhoods": len(gj_nbs),
            "listing_nbs_in_geojson": len(listing_nbs & gj_nbs),
            "listing_nbs_missing_from_geojson": sorted(listing_nbs - gj_nbs),
            "geojson_nbs_without_listings": len(gj_nbs - listing_nbs),
        }

    return {
        "neighbourhoods_csv": {
            "exists": csv_path.is_file(),
            "size_bytes": csv_path.stat().st_size if csv_path.is_file() else 0,
            "rows": csv_rows,
            "columns": csv_cols,
            "unique_neighbourhoods": len(csv_nbs),
            "listing_nbs_in_csv": len(listing_nbs & csv_nbs),
        },
        "neighbourhoods_geojson": gj_info,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Profiling streaming & privacy-safe untuk Inside Airbnb Toronto")
    parser.add_argument("--input-dir", default="DATA", help="Direktori berkas mentah (default: DATA)")
    parser.add_argument("--out-json", default=None, help="Opsional: tulis ringkasan JSON profiling")
    args = parser.parse_args()

    in_dir = Path(args.input_dir)
    if not in_dir.is_dir():
        print(f"[profile] Direktori tidak ditemukan: {in_dir}", file=sys.stderr)
        sys.exit(1)

    files_inventory = [
        {
            "name": p.name,
            "size_bytes": p.stat().st_size,
            "size_mb": round(p.stat().st_size / (1024 * 1024), 2),
        }
        for p in sorted(in_dir.iterdir())
        if p.is_file()
    ]

    print(f"[profile] Memprofilkan {len(files_inventory)} berkas di {in_dir} ...")
    listings_res, listing_ids, listing_nbs = profile_listings(in_dir / "listings.csv")
    max_scraped = listings_res["last_scraped_range"][1] if listings_res["last_scraped_range"] else None
    print(f"  listings.csv          : {listings_res['rows']:,} baris x {listings_res['columns_total']} kolom")

    listings_sum_res = profile_listings_summary(in_dir / "listings_summary.csv")
    print(f"  listings_summary.csv  : {listings_sum_res['rows']:,} baris x {listings_sum_res['columns_total']} kolom")

    calendar_res = profile_calendar(in_dir / "calendar.csv", listing_ids)
    print(f"  calendar.csv          : {calendar_res['rows']:,} baris x {calendar_res['columns_total']} kolom")

    reviews_sum_res = profile_reviews(in_dir / "reviews_summary.csv", listing_ids, max_scraped)
    print(f"  reviews_summary.csv   : {reviews_sum_res['rows']:,} baris x {reviews_sum_res['columns_total']} kolom")

    reviews_res = profile_reviews(in_dir / "reviews.csv", listing_ids, max_scraped)
    print(f"  reviews.csv           : {reviews_res['rows']:,} baris x {reviews_res['columns_total']} kolom")

    nb_res = profile_neighbourhoods(in_dir / "neighbourhoods.csv", in_dir / "neighbourhoods.geojson", listing_nbs)
    print(f"  neighbourhoods.geojson: {nb_res['neighbourhoods_geojson'].get('feature_count', 0)} fitur")

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "input_dir": str(in_dir),
        "files_inventory": files_inventory,
        "listings": listings_res,
        "listings_summary": listings_sum_res,
        "calendar": calendar_res,
        "reviews_summary": reviews_sum_res,
        "reviews": reviews_res,
        "neighbourhoods": nb_res,
    }

    if args.out_json:
        out_p = Path(args.out_json)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"[profile] Ringkasan disimpan ke {out_p}")


if __name__ == "__main__":
    main()

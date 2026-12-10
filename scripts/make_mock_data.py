"""Generator data contoh (mock) Inside Airbnb Toronto sesuai docs/DATA_CONTRACT.md.

Dipakai bila tim ingin menguji tampilan banner 'DATA CONTOH (MOCK)' atau mode mock
dengan seed tetap (default seed=42), termasuk sel n < 5 untuk menguji penyembunyian.

Pemakaian:
    python scripts/make_mock_data.py --out public/data --seed 42
"""
import argparse
import json
import math
import random
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOM_TYPES = [
    ("Entire home/apt", 0.67),
    ("Private room", 0.31),
    ("Hotel room", 0.012),
    ("Shared room", 0.008),
]
HOST_SEGMENTS = [("1", 0.53), ("2-3", 0.23), ("4-9", 0.13), ("10+", 0.11)]
MOCK_NEIGHBOURHOODS = [
    ("Waterfront Communities-The Island", 240),
    ("Niagara", 95),
    ("Church-Yonge Corridor", 80),
    ("Annex", 75),
    ("Moss Park", 65),
    ("Kensington-Chinatown", 55),
    ("Trinity-Bellwoods", 48),
    ("Bay Street Corridor", 42),
    ("South Riverdale", 30),
    ("High Park-Swansea", 24),
    ("Forest Hill North", 4),   # Sengaja n < 5 untuk uji penyembunyian privasi
    ("Bridle Path-Sunnybrook", 3),  # Sengaja n < 5 untuk uji penyembunyian privasi
]
PROP_GROUPS = [
    "Entire rental unit",
    "Private room in home",
    "Entire home",
    "Entire condo",
    "Private room in rental unit",
    "Lainnya",
]


def pick_weighted(rng: random.Random, pairs: list[tuple[str, float]]) -> str:
    r = rng.random()
    acc = 0.0
    for val, w in pairs:
        acc += w
        if r <= acc:
            return val
    return pairs[-1][0]


def main() -> None:
    parser = argparse.ArgumentParser(description="Buat data contoh (mock) sesuai docs/DATA_CONTRACT.md")
    parser.add_argument("--config", default="config.json")
    parser.add_argument("--out", default="public/data")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    cfg = json.loads(Path(args.config).read_text(encoding="utf-8"))
    rng = random.Random(args.seed)

    rr = float(cfg["REVIEW_RATE"])
    rr_low, rr_high = [float(x) for x in cfg["REVIEW_RATE_SENSITIVITY"]]
    stay_def = int(cfg["DEFAULT_STAY"])
    occ_cap = float(cfg["OCC_CAP"])
    price_cap = float(cfg["PRICE_CAP"])
    pb_w = int(cfg["PRICE_BIN_WIDTH"])
    ab_w = int(cfg["AVAIL_BIN_WIDTH"])

    cube_acc = {}
    cube_pb = defaultdict(Counter)
    host_acc = {}
    hp_acc = Counter()
    ha_acc = Counter()
    lic_acc = Counter()
    prop_acc = {}
    po_acc = Counter()
    rat_acc = {}

    total_n = 0
    for nb, n_nb in MOCK_NEIGHBOURHOODS:
        for _ in range(n_nb):
            total_n += 1
            rt = pick_weighted(rng, ROOM_TYPES)
            hs = pick_weighted(rng, HOST_SEGMENTS)
            is_com = 1 if (rt == "Entire home/apt" and hs != "1") else 0
            lic_r = rng.random()
            lic_cat = "Tidak tercantum" if lic_r < 0.45 else ("Dikecualikan (Exempt)" if lic_r < 0.47 else "Tercantum (STR)")
            no_lic = 1 if lic_cat == "Tidak tercantum" else 0
            avail = rng.randint(0, 365)
            mn = 28 if rng.random() < 0.55 else rng.choice([1, 2, 3, 5, 7])
            rltm = max(0, int(rng.expovariate(1 / 12.0))) if rng.random() < 0.78 else 0
            stay = max(stay_def, mn)
            occ = min((rltm / rr) * stay / 365.0, occ_cap)
            occ_l = min((rltm / rr_low) * stay / 365.0, occ_cap)
            occ_h = min((rltm / rr_high) * stay / 365.0, occ_cap)

            base_p = 195 if rt == "Entire home/apt" else (95 if rt == "Private room" else 240)
            price = None
            if rng.random() > 0.22:
                pv = max(25.0, rng.lognormvariate(math.log(base_p), 0.48))
                if pv <= price_cap:
                    price = round(pv, 2)
            rev = (occ * 365.0 * price) if price is not None else None

            g3 = (rt, hs, nb)
            c = cube_acc.setdefault(g3, {
                "room_type": rt, "host_segment": hs, "neighbourhood": nb,
                "n_listing": 0, "n_komersial": 0, "n_tanpa_lisensi": 0,
                "sum_availability": 0, "n_price": 0, "sum_price": 0.0,
                "sum_occ": 0.0, "sum_occ_rr_030": 0.0, "sum_occ_rr_072": 0.0,
                "n_occ": 0, "sum_revenue": 0.0, "n_revenue": 0,
            })
            c["n_listing"] += 1
            c["n_komersial"] += is_com
            c["n_tanpa_lisensi"] += no_lic
            c["sum_availability"] += avail
            c["sum_occ"] += occ
            c["sum_occ_rr_030"] += occ_l
            c["sum_occ_rr_072"] += occ_h
            c["n_occ"] += 1
            ha_acc[(rt, hs, min(360, (avail // ab_w) * ab_w))] += 1

            if price is not None:
                c["n_price"] += 1
                c["sum_price"] += price
                c["sum_revenue"] += rev
                c["n_revenue"] += 1
                pb = int(math.floor(price / pb_w)) * pb_w
                cube_pb[g3][pb] += 1
                hp_acc[(rt, hs, pb)] += 1
                po_acc[(rt, int(math.floor(price / 50)) * 50, min(70, int(math.floor((occ * 100) / 10)) * 10))] += 1

            hc = host_acc.setdefault((hs, rt), {"host_segment": hs, "room_type": rt, "n_listing": 0, "n_komersial": 0, "sum_revenue": 0.0, "n_revenue": 0})
            hc["n_listing"] += 1
            hc["n_komersial"] += is_com
            if rev is not None:
                hc["sum_revenue"] += rev
                hc["n_revenue"] += 1

            lic_acc[(rt, hs, lic_cat)] += 1
            pg = rng.choice(PROP_GROUPS)
            pc = prop_acc.setdefault((rt, hs, pg), {"room_type": rt, "host_segment": hs, "property_group": pg, "n_listing": 0, "n_komersial": 0, "sum_revenue": 0.0})
            pc["n_listing"] += 1
            pc["n_komersial"] += is_com
            if rev is not None:
                pc["sum_revenue"] += rev

            if rltm > 0:
                rc = rat_acc.setdefault(g3, {"room_type": rt, "host_segment": hs, "neighbourhood": nb, "n_rated": 0, "sum_rating": 0.0})
                rc["n_rated"] += 1
                rc["sum_rating"] += round(min(5.0, max(2.5, rng.gauss(4.78, 0.25))), 2)

    cube_rows = []
    for g3 in sorted(cube_acc):
        r = cube_acc[g3]
        r["sum_price"] = round(r["sum_price"], 2)
        r["sum_occ"] = round(r["sum_occ"], 6)
        r["sum_occ_rr_030"] = round(r["sum_occ_rr_030"], 6)
        r["sum_occ_rr_072"] = round(r["sum_occ_rr_072"], 6)
        r["sum_revenue"] = round(r["sum_revenue"], 2)
        r["price_bins"] = [[b, cnt] for b, cnt in sorted(cube_pb[g3].items())]
        cube_rows.append(r)

    monthly_rows = []
    total_rev_mock = 0
    for yr in range(2022, 2027):
        max_m = 9 if yr == 2026 else 12
        for m in range(1, max_m + 1):
            ym = f"{yr}-{m:02d}"
            for rt, w_rt in ROOM_TYPES:
                for hs, w_hs in HOST_SEGMENTS:
                    cnt = max(0, int(round(rng.uniform(40, 140) * w_rt * w_hs * (1.25 if m in (6, 7, 8) else 0.9))))
                    if cnt > 0:
                        total_rev_mock += cnt
                        monthly_rows.append({"ym": ym, "year": yr, "month": m, "room_type": rt, "host_segment": hs, "reviews": cnt, "active_listings": max(1, cnt // 2)})

    start_d = date(2026, 9, 17)
    cal_rows = []
    for i in range(365):
        d = start_d + timedelta(days=i)
        pct = round(45.0 + 18.0 * math.sin(i / 45.0) + rng.uniform(-2, 2), 2)
        n_av = int(round(total_n * pct / 100.0))
        cal_rows.append({"date": d.isoformat(), "n_total": total_n, "n_available": n_av, "pct_available": round(n_av / total_n * 100, 2), "avg_min_nights": round(rng.uniform(22, 29), 2)})

    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "mock": True,
        "dataset_name": cfg["dataset_name"],
        "snapshot_dates": {"from": "2026-09-17", "to": "2026-09-18"},
        "reviews_period": {"from": "2022-01-01", "to": "2026-09-18"},
        "calendar_period": {"from": cal_rows[0]["date"], "to": cal_rows[-1]["date"]},
        "currency_label": cfg["currency_label"],
        "attribution": cfg["attribution"],
        "parameters": {k: cfg[k] for k in ("HOST_MULTI_THRESHOLD", "REVIEW_RATE", "REVIEW_RATE_SENSITIVITY", "DEFAULT_STAY", "OCC_CAP", "PRICE_CAP", "PRICE_BIN_WIDTH", "AVAIL_BIN_WIDTH", "PRIVACY_MIN_CELL_N")},
        "source_rows": {"listings": total_n, "reviews_summary": total_rev_mock, "calendar": total_n * 365, "neighbourhoods": len(MOCK_NEIGHBOURHOODS)},
        "targets": {k: None for k in ("k1_commercial_share", "k2_est_occupancy", "k3_est_revenue_total", "k4_median_price", "k5_avg_availability", "k6_no_license_share")},
        "cleaning_summary": [f"DATA CONTOH (MOCK) sintetis ber-seed {args.seed} sesuai docs/DATA_CONTRACT.md."],
        "notes": ["DATA CONTOH (MOCK): angka bukan data nyata."],
    }

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    files = {
        "meta.json": json.dumps(meta, indent=2, ensure_ascii=False) + "\n",
        "cube_listings.json": json.dumps(cube_rows, separators=(",", ":"), ensure_ascii=False),
        "monthly_reviews.json": json.dumps(monthly_rows, separators=(",", ":"), ensure_ascii=False),
        "host_segments.json": json.dumps([{**v, "sum_revenue": round(v["sum_revenue"], 2)} for v in host_acc.values()], separators=(",", ":"), ensure_ascii=False),
        "hist_price.json": json.dumps([{"room_type": rt, "host_segment": hs, "bin_start": b, "count": cnt} for (rt, hs, b), cnt in sorted(hp_acc.items())], separators=(",", ":"), ensure_ascii=False),
        "hist_availability.json": json.dumps([{"room_type": rt, "host_segment": hs, "bin_start": b, "count": cnt} for (rt, hs, b), cnt in sorted(ha_acc.items())], separators=(",", ":"), ensure_ascii=False),
        "license_summary.json": json.dumps([{"room_type": rt, "host_segment": hs, "license_category": c, "count": cnt} for (rt, hs, c), cnt in sorted(lic_acc.items())], separators=(",", ":"), ensure_ascii=False),
        "property_composition.json": json.dumps([{**v, "sum_revenue": round(v["sum_revenue"], 2)} for v in prop_acc.values()], separators=(",", ":"), ensure_ascii=False),
        "calendar_forward.json": json.dumps(cal_rows, separators=(",", ":"), ensure_ascii=False),
        "price_occupancy_grid.json": json.dumps([{"room_type": rt, "price_bin": pb, "occ_bin": ob, "count": cnt} for (rt, pb, ob), cnt in sorted(po_acc.items())], separators=(",", ":"), ensure_ascii=False),
        "review_scores.json": json.dumps([{**v, "sum_rating": round(v["sum_rating"], 3)} for v in rat_acc.values()], separators=(",", ":"), ensure_ascii=False),
    }
    for fn, payload in files.items():
        (out_dir / fn).write_text(payload, encoding="utf-8")
    print(f"[make_mock_data] Selesai -> {out_dir} (total_listings={total_n}, seed={args.seed}, mock=true)")


if __name__ == "__main__":
    main()

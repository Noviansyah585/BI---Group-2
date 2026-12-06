"""Pembuat sampel acak berstrata untuk hotel_bookings.csv.

Strata = hotel x bulan-tahun kedatangan (52 strata). Setiap strata diambil dengan
pecahan yang sama (n / N), sehingga sampel proporsional terhadap populasi dan
rata-rata/rasio dari sampel adalah estimasi tak bias untuk populasi.

Pemakaian:
    python scripts/make_sample.py --input data/raw/hotels.csv \
        --output data/sample/hotels_sample.csv --n 10000 --seed 42
Juga menulis <output>.report.md berisi perbandingan sampel vs populasi.
"""
import argparse
import math
import pandas as pd

MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--output", required=True)
    ap.add_argument("--n", type=int, default=10000, help="ukuran sampel target")
    ap.add_argument("--seed", type=int, default=42, help="seed tetap agar hasil bisa diulang")
    a = ap.parse_args()

    df = pd.read_csv(a.input)
    N = len(df)
    if not 0 < a.n < N:
        raise SystemExit(f"--n harus di antara 1 dan {N - 1}")
    frac = a.n / N

    month_no = df["arrival_date_month"].map({m: i for i, m in enumerate(MONTHS, 1)})
    df["_stratum"] = (df["hotel"] + "|" + df["arrival_date_year"].astype(str) + "-"
                      + month_no.astype(str).str.zfill(2))

    cols = [c for c in df.columns if c != "_stratum"]
    sample = (df.groupby("_stratum", group_keys=False)
                .sample(frac=frac, random_state=a.seed))
    sample = sample.sort_index()
    sample[cols].to_csv(a.output, index=False)

    # ---------- laporan perbandingan ----------
    def share(s, col):
        return s[col].value_counts(normalize=True).mul(100)

    lines = []
    lines.append(f"# Laporan sampel\n")
    lines.append(f"Populasi N = {N:,} baris. Sampel n = {len(sample):,} baris "
                 f"(pecahan {frac:.4f}). Seed = {a.seed}. Strata = hotel x bulan kedatangan "
                 f"({df['_stratum'].nunique()} strata).\n")

    cell = sample.groupby("_stratum").size()
    lines.append(f"Baris per strata di sampel: minimum {cell.min()}, median {int(cell.median())}, "
                 f"maksimum {cell.max()}.\n")

    p = df["is_canceled"].mean()
    ps = sample["is_canceled"].mean()
    moe = 1.96 * math.sqrt(p * (1 - p) / len(sample)) * 100
    lines.append("## Cancellation Rate\n")
    lines.append(f"Populasi {p*100:.2f}% | sampel {ps*100:.2f}% | selisih {abs(p-ps)*100:.2f} poin | "
                 f"margin kesalahan 95% kasar +/- {moe:.1f} poin (rumus proporsi sederhana, "
                 f"belum memperhitungkan penghematan karena strata).\n")
    for h in sorted(df["hotel"].unique()):
        ph = df.loc[df.hotel == h, "is_canceled"].mean() * 100
        psh = sample.loc[sample.hotel == h, "is_canceled"].mean() * 100
        lines.append(f"- {h}: populasi {ph:.2f}% | sampel {psh:.2f}%")
    lines.append("")

    lines.append("## Kemiripan sebaran (persen)\n")
    for col in ["hotel", "market_segment", "deposit_type", "reservation_status"]:
        pop, smp = share(df, col), share(sample, col)
        comb = pd.concat([pop.rename("populasi"), smp.rename("sampel")], axis=1).fillna(0)
        comb["selisih"] = (comb["sampel"] - comb["populasi"]).abs()
        lines.append(f"### {col}\n")
        lines.append("| nilai | populasi | sampel | selisih |")
        lines.append("|---|---|---|---|")
        for k, r in comb.sort_values("populasi", ascending=False).iterrows():
            lines.append(f"| {k} | {r.populasi:.2f} | {r.sampel:.2f} | {r.selisih:.2f} |")
        lines.append("")

    lines.append("## Rata-rata kolom angka\n")
    lines.append("| kolom | populasi | sampel |")
    lines.append("|---|---|---|")
    for col in ["lead_time", "adr", "stays_in_week_nights"]:
        lines.append(f"| {col} | {df[col].mean():.2f} | {sample[col].mean():.2f} |")
    lines.append("")
    lines.append(f"## Catatan penting\n")
    lines.append(f"Total (jumlah) yang dihitung dari sampel, misalnya total pendapatan, harus dikalikan "
                 f"{1/frac:.2f} agar setara populasi. Rasio dan rata-rata tidak perlu dikalikan.")
    with open(a.output + ".report.md", "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()

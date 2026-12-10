# KONTRAK DATA: Dashboard BI Inside Airbnb Toronto (Sep 2026)

Dokumen ini mendefinisikan struktur berkas JSON agregat di `public/data/` yang dihasilkan oleh `scripts/build_data.py` (data nyata, `mock: false`) dan `scripts/make_mock_data.py` (data contoh, `mock: true`). Dashboard (Vite + vanilla JS + D3 v7) hanya membaca berkas di `public/data/` dan menghitung ulang KPI K1–K6 di sisi klien mengikuti filter aktif.

## Prinsip Kontrak & Privasi

1. **Ukuran aditif (SUM & COUNT)**: Kubus menyimpan penjumlahan dan hitungan (bukan rasio/rata-rata jadi) agar KPI akurat untuk setiap kombinasi filter.
2. **Tanpa data pribadi / kolom terlarang**: Tidak boleh ada satu pun kolom atau isi `host_name`, `host_about`, `reviewer_name`, `reviewer_id`, `comments`, `host_id`, `host_profile_id`, `host_url`, `listing_url`, `picture_url`, `host_picture_url`, `host_thumbnail_url`, `name`, `description`, `neighborhood_overview`, koordinat listing individual (`latitude`/`longitude`), maupun nomor lisensi lengkap di berkas JSON mana pun.
3. **Aturan penyembunyian wilayah (`n < 5`)**: Pada visualisasi tingkat wilayah (V2 diagram pencar wilayah, V3 peringkat wilayah, V11 skor per wilayah), apabila jumlah listing teragregasi untuk satu wilayah di bawah filter aktif bernilai `1 <= n < 5`, UI wajib menyembunyikan angkanya dan memberi label `"n < 5, disembunyikan"`. Pada `cube_listings.json`, sel tetap menyimpan hitungan agregat non-PII agar total seluruh Toronto selalu konsisten (`sum(n_listing) == total_listings`).
4. **Anggaran ukuran**: Total seluruh berkas di `public/data/` wajib **< 10 MB** (target **< 3 MB**).
5. **Ruang lingkup filter**:
   - Filter global: `room_type`, `host_segment` (`1`, `2-3`, `4-9`, `10+`), `neighbourhood` (140 wilayah Toronto), dan `year_range` (rentang tahun ulasan).
   - Panel berbasis potret (`V0`, `V2`, `V3`, `V4`, `V5`, `V6`, `V7`, `V8`, `V10`, `V11`) menampilkan label eksplisit **"tidak terpengaruh filter tahun"**.
   - Panel deret waktu ulasan (`V1` / `monthly_reviews.json`) mengikuti `room_type`, `host_segment`, dan `year_range`, serta menampilkan label eksplisit **"tidak terpengaruh filter wilayah"** untuk menjaga ukuran JSON ringkas.

---

## Daftar Berkas di `public/data/`

### 1. `meta.json` (Wajib)
Metadata build, parameter model dari `config.json`, status mock, ringkasan pembersihan, dan sensitivitas K2.

```json
{
  "generated_at": "ISO-8601",
  "mock": false,
  "dataset_name": "Inside Airbnb: Toronto (Sep 2026)",
  "snapshot_dates": { "from": "2026-09-17", "to": "2026-09-18" },
  "reviews_period": { "from": "2010-06-07", "to": "2026-09-18" },
  "calendar_period": { "from": "2026-09-17", "to": "2027-09-17" },
  "currency_label": "CAD",
  "attribution": "Sumber: Inside Airbnb, Toronto, Sep 2026 (CC BY 4.0), diolah",
  "parameters": {
    "HOST_MULTI_THRESHOLD": 2,
    "REVIEW_RATE": 0.5,
    "REVIEW_RATE_SENSITIVITY": [0.3, 0.72],
    "DEFAULT_STAY": 3,
    "OCC_CAP": 0.7,
    "PRICE_CAP": 1630.54,
    "PRICE_BIN_WIDTH": 20,
    "AVAIL_BIN_WIDTH": 30,
    "PRIVACY_MIN_CELL_N": 5
  },
  "source_rows": {
    "listings": 22050,
    "reviews_summary": 729202,
    "calendar": 8048251,
    "neighbourhoods": 140
  },
  "targets": {
    "k1_commercial_share": null,
    "k2_est_occupancy": null,
    "k3_est_revenue_total": null,
    "k4_median_price": null,
    "k5_avg_availability": null,
    "k6_no_license_share": null
  },
  "cleaning_summary": ["ringkasan aturan pembersihan dan jumlah baris terdampak"],
  "notes": ["catatan keterbatasan model estimasi dan bias penyintas"]
}
```

### 2. `cube_listings.json` (Must — V0, V2, V3, V4)
Larik objek. **Grain**: `room_type × host_segment × neighbourhood` (hanya kombinasi dengan `n_listing > 0`).

```json
{
  "room_type": "Entire home/apt" | "Private room" | "Hotel room" | "Shared room",
  "host_segment": "1" | "2-3" | "4-9" | "10+",
  "neighbourhood": "Waterfront Communities-The Island",
  "n_listing": 120,
  "n_komersial": 85,
  "n_tanpa_lisensi": 40,
  "sum_availability": 24120,
  "n_price": 98,
  "sum_price": 19840.5,
  "sum_occ": 28.4512,
  "sum_occ_rr_030": 37.912,
  "sum_occ_rr_072": 21.145,
  "n_occ": 120,
  "sum_revenue": 2145320.5,
  "n_revenue": 98,
  "price_bins": [[100, 12], [120, 18], [140, 22]]
}
```
- **Rumus KPI K1–K6 di klien dari `cube_listings.json`**:
  - `K1` (Proporsi Berpotensi Komersial, %): `sum(n_komersial) / sum(n_listing) * 100`
  - `K2` (Estimasi Okupansi, %): `sum(sum_occ) / sum(n_occ) * 100` (sensitivitas: `sum_occ_rr_030 / n_occ` dan `sum_occ_rr_072 / n_occ`)
  - `K3` (Estimasi Pendapatan Tahunan, total & rata-rata per listing berharga valid): `total = sum(sum_revenue)` (untuk `0 < price <= PRICE_CAP`)
  - `K4` (Median Harga per Malam): dihitung dari gabungan `price_bins` (lebar bin `PRICE_BIN_WIDTH = 20`, galat maksimum 1 bin; catat di tooltip)
  - `K5` (Rata-rata Ketersediaan 365 Hari): `sum(sum_availability) / sum(n_listing)`
  - `K6` (Proporsi Tanpa Nomor Lisensi, %): `sum(n_tanpa_lisensi) / sum(n_listing) * 100`
- **Invarian**: `n_komersial <= n_listing`, `n_tanpa_lisensi <= n_listing`, `n_price <= n_listing`, `n_revenue == n_price`, `n_occ == n_listing`, `sum(count in price_bins) == n_price`.

### 3. `monthly_reviews.json` (Must — V1)
Larik objek. **Grain**: `ym × room_type × host_segment`. Sumber: `reviews_summary.csv` digabung atribut listing.

```json
{
  "ym": "2025-08",
  "year": 2025,
  "month": 8,
  "room_type": "Entire home/apt",
  "host_segment": "1",
  "reviews": 4521,
  "active_listings": 1820
}
```

### 4. `host_segments.json` (Must — V4)
Larik objek. **Grain**: `host_segment × room_type`. Ringkasan konsentrasi porsi listing & porsi estimasi pendapatan per pita ukuran host (tanpa nama atau ID host).

```json
{
  "host_segment": "1" | "2-3" | "4-9" | "10+",
  "room_type": "Entire home/apt",
  "n_listing": 7200,
  "n_komersial": 0,
  "sum_revenue": 145000000.0,
  "n_revenue": 5400
}
```

### 5. `hist_price.json` (Should — V5)
Larik objek. **Grain**: `room_type × host_segment × bin_start` (bin lebar `PRICE_BIN_WIDTH = 20`, `0 < price <= PRICE_CAP`).

```json
{
  "room_type": "Entire home/apt",
  "host_segment": "1",
  "bin_start": 160,
  "count": 412
}
```

### 6. `hist_availability.json` (Should — V6)
Larik objek. **Grain**: `room_type × host_segment × bin_start` (bin lebar 30 hari: `0, 30, 60, ..., 360`; penanda 90 dan 180 hari jatuh tepat di batas bin).

```json
{
  "room_type": "Entire home/apt",
  "host_segment": "2-3",
  "bin_start": 90,
  "count": 215
}
```

### 7. `license_summary.json` (Should — V7)
Larik objek. **Grain**: `room_type × host_segment × license_category`. Kategori netral: `"Tercantum (STR)"`, `"Tidak tercantum"`, `"Dikecualikan (Exempt)"`, `"Lainnya"`.

```json
{
  "room_type": "Entire home/apt",
  "host_segment": "1",
  "license_category": "Tercantum (STR)",
  "count": 5120
}
```

### 8. `property_composition.json` (Should — V8 Treemap)
Larik objek. **Grain**: `room_type × host_segment × property_group` (10 tipe properti teratas + `"Lainnya"` agar treemap tetap terbaca).

```json
{
  "room_type": "Entire home/apt",
  "host_segment": "1",
  "property_group": "Entire rental unit",
  "n_listing": 3100,
  "n_komersial": 0,
  "sum_revenue": 42000000.0
}
```

### 9. `calendar_forward.json` (Could — V9)
Larik objek per tanggal kalender ke depan (`2026-09-17` s.d. `2027-09-17`). **Catatan hasil profiling**: `calendar.csv` tidak memiliki kolom `price`/`adjusted_price`, sehingga hanya menyediakan persentase hari tersedia dan rata-rata `minimum_nights`.

```json
{
  "date": "2026-09-17",
  "n_total": 22050,
  "n_available": 11500,
  "pct_available": 52.15,
  "avg_min_nights": 24.5
}
```

### 10. `price_occupancy_grid.json` (Could — V10)
Larik objek agregat heatmap harga × estimasi okupansi. **Grain**: `room_type × price_bin × occ_bin`.

```json
{
  "room_type": "Entire home/apt",
  "price_bin": 100,
  "occ_bin": 20,
  "count": 324
}
```
(`price_bin` lebar 50 hingga `1650`; `occ_bin` lebar 10 persen dari `0` sampai `70`.)

### 11. `review_scores.json` (Could — V11)
Larik objek. **Grain**: `room_type × host_segment × neighbourhood` (hanya baris dengan `n_rated > 0`).

```json
{
  "room_type": "Entire home/apt",
  "host_segment": "1",
  "neighbourhood": "Annex",
  "n_rated": 142,
  "sum_rating": 684.5
}
```

*(Catatan: `neighbourhoods.geojson` tidak lagi diekspor ke `public/data/` setelah tim mengganti V2 dari peta koroplet menjadi diagram pencar wilayah agar ukuran total JSON jauh lebih ringan.)*

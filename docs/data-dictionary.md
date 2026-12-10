# Kamus Data (`docs/data-dictionary.md`) — Inside Airbnb Toronto (Sep 2026)

Dokumen ini merinci kolom sumber yang dipakai dari `DATA/`, aturan privasi (kolom yang dikecualikan), serta kolom turunan yang dibentuk oleh `scripts/build_data.py`.

## 1. Kolom Sumber yang Dipakai (Allowlist)

### A. `listings.csv` (22.050 baris × 90 kolom; hanya 15 kolom dipakai)

| Kolom Sumber | Tipe | Satuan / Domain | Kegunaan di Pipeline |
|---|---|---|---|
| `id` | Integer (String ID) | ID unik listing (0 duplikat) | Kunci penghubung ke `reviews_summary.csv` & `calendar.csv` (tidak diekspor ke JSON) |
| `last_scraped` | Date (`YYYY-MM-DD`) | `2026-09-17` s.d. `2026-09-18` | Metadata `snapshot_dates` di `meta.json` |
| `neighbourhood_cleansed` | String | 140 wilayah resmi Toronto | Dimensi wilayah (`neighbourhood`), cocok 100% dengan `neighbourhoods.geojson` |
| `room_type` | String | `Entire home/apt`, `Private room`, `Hotel room`, `Shared room` | Dimensi tipe kamar & rumus K1 |
| `property_type` | String | 54 tipe properti | Dimensi V8 (`property_composition.json`) |
| `price` | Currency string → Float | `CAD` per malam (`$x,xxx.xx`) | K3 (Estimasi Pendapatan), K4 (Median Harga), V5, V10 |
| `minimum_nights` | Integer | Malam (`1..1125`, 51 kosong) | Rumus K2 (`stay = max(DEFAULT_STAY, minimum_nights)`) |
| `availability_365` | Integer | Hari per tahun (`0..365`) | K5 (Rata-rata Ketersediaan), V6 |
| `number_of_reviews_ltm` | Integer | Ulasan 12 bulan terakhir | Rumus K2 (`est_bookings = number_of_reviews_ltm / REVIEW_RATE`) |
| `review_scores_rating` | Float | Skor `1,0..5,0` (19,44% kosong) | Panel Could V11 (`review_scores.json`) |
| `license` | String | Kategori struktural (46,36% kosong) | K6 (Proporsi Tanpa Nomor Lisensi) & V7 (tidak pernah diekspor mentah) |
| `calculated_host_listings_count` | Integer | Jumlah listing per host | Dimensi `host_segment` (`1`, `2-3`, `4-9`, `10+`) & rumus K1 |

### B. `reviews_summary.csv` (729.202 baris × 2 kolom)

| Kolom Sumber | Tipe | Satuan / Domain | Kegunaan di Pipeline |
|---|---|---|---|
| `listing_id` | Integer (String ID) | Cocok 100% ke `listings.id` | Join untuk mengambil `room_type` & `host_segment` listing |
| `date` | Date (`YYYY-MM-DD`) | `2010-06-07` s.d. `2026-09-18` | Deret waktu bulanan V1 (`monthly_reviews.json`) |

### C. `calendar.csv` (8.048.251 baris × 5 kolom)

| Kolom Sumber | Tipe | Satuan / Domain | Kegunaan di Pipeline |
|---|---|---|---|
| `listing_id` | Integer (String ID) | Cocok 100% ke `listings.id` | Validasi relasi (tidak diekspor) |
| `date` | Date (`YYYY-MM-DD`) | `2026-09-17` s.d. `2027-09-17` | Sumbu tanggal V9 (`calendar_forward.json`) |
| `available` | Boolean (`t`/`f`) | Tersedia / tidak tersedia | Persentase hari tersedia V9 |
| `minimum_nights` | Integer | Malam | Rata-rata `minimum_nights` harian V9 |

### D. `neighbourhoods.geojson` (140 fitur poligon)
- `properties.neighbourhood`: nama resmi wilayah Toronto (cocok 140/140 dengan `listings.neighbourhood_cleansed`).

---

## 2. Kolom Sensitif & Teks Bebas yang Dilarang (Tidak Dibaca / Tidak Diekspor)

Sesuai `AGENTS.md` aturan 5 dan `PRD.md` bagian 4.4:
- Dari `listings.csv`: `host_name`, `host_about`, `host_id`, `host_profile_id`, `host_url`, `host_profile_url`, `listing_url`, `picture_url`, `host_picture_url`, `host_thumbnail_url`, `name`, `description`, `neighborhood_overview`, serta koordinat listing individual (`latitude`, `longitude`).
- Dari `reviews.csv`: `reviewer_id`, `reviewer_name`, `comments` (pipeline langsung memakai `reviews_summary.csv` yang hanya berisi `listing_id` dan `date`).

---

## 3. Kolom Turunan (Dibentuk di `scripts/build_data.py`)

| Kolom Turunan | Rumus / Aturan | Catatan |
|---|---|---|
| `host_segment` | `1` jika `count <= 1`; `2-3` jika `2..3`; `4-9` jika `4..9`; `10+` jika `>= 10` | Dari `calculated_host_listings_count` |
| `is_commercial` | `1` jika `room_type == "Entire home/apt"` dan `calculated_host_listings_count >= HOST_MULTI_THRESHOLD` (2); selainnya `0` | Indikator "berpotensi komersial" (K1), bukan penilaian hukum |
| `license_category` | `"Tidak tercantum"` jika kosong; `"Dikecualikan (Exempt)"` jika mengandung `exempt`; `"Tercantum (STR)"` jika berpola `STR-`; `"Lainnya"` selainnya | Bahasa netral (K6 & V7); nomor lisensi asli tidak pernah diekspor |
| `price_clean` | Hapus `$` dan `,` → float; valid hanya jika `0 < price <= PRICE_CAP` (`1630.54`) | Nilai kosong atau `> PRICE_CAP` dikeluarkan dari K3, K4, V5 |
| `est_occupancy` | `min((number_of_reviews_ltm / REVIEW_RATE) * max(DEFAULT_STAY, minimum_nights_clean) / 365, OCC_CAP)` | Model estimasi Inside Airbnb (K2); sensitivitas dihitung juga untuk `REVIEW_RATE = 0,30` dan `0,72` |
| `est_revenue` | `est_occupancy * 365 * price_clean` (hanya bila `price_clean` valid) | Estimasi pendapatan tahunan per listing (K3), dalam `CAD (asumsi)` |
| `price_bin` | `floor(price_clean / PRICE_BIN_WIDTH) * PRICE_BIN_WIDTH` | Lebar bin 20 (`0, 20, ..., 1620`) untuk K4 & V5 |
| `avail_bin` | `min(360, floor(availability_365 / 30) * 30)` | Lebar bin 30 hari (`0, 30, ..., 360`) untuk V6 |

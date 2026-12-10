# Profil Data: Inside Airbnb Toronto (Sep 2026)

Seluruh angka pada dokumen ini **Terverifikasi** dari keluaran skrip streaming `scripts/profile.py --input-dir DATA` (dijalankan `2026-12-10T08:49:35Z`) dengan *allowlist* kolom eksplisit. Tidak ada kolom sensitif (`host_name`, `host_about`, `reviewer_name`, `reviewer_id`, `comments`, `host_id`, `host_profile_id`, URL gambar/profil, atau nomor lisensi lengkap) yang dicetak atau disimpan.

## 1. Daftar Berkas dan Ukuran (`DATA/`)

| Berkas | Ukuran (Byte) | Ukuran (MB) | Baris Data | Kolom / Fitur | Catatan |
|---|---:|---:|---:|---:|---|
| `listings.csv` | 62.956.198 | 60,04 | 22.050 | 90 kolom | Tabel utama listing detail (`last_scraped`: `2026-09-17` s.d. `2026-09-18`) |
| `listings_summary.csv` | 4.193.812 | 4,00 | 22.050 | 19 kolom | Ringkasan listing (ID identik 100% dengan `listings.csv`) |
| `calendar.csv` | 291.714.020 | 278,20 | 8.048.251 | 5 kolom | Kalender ke depan (`2026-09-17` s.d. `2027-09-17`), **tanpa kolom harga** |
| `reviews.csv` | 207.510.679 | 197,90 | 729.202 | 6 kolom | Ulasan lengkap (`2010-06-07` s.d. `2026-09-18`), memuat kolom sensitif |
| `reviews_summary.csv` | 18.233.434 | 17,39 | 729.202 | 2 kolom | Hanya `listing_id` dan `date` (identik dengan `reviews.csv`, bebas kolom sensitif) |
| `neighbourhoods.csv` | 2.638 | 0,00 | 140 | 2 kolom | Daftar 140 wilayah Toronto (`neighbourhood_group` kosong) |
| `neighbourhoods.geojson` | 1.017.142 | 0,97 | — | 140 fitur poligon | Geometri wilayah (`properties`: `neighbourhood`, `neighbourhood_group`) |

## 2. Profil Kolom Utama `listings.csv` (22.050 baris, 0 duplikat `id`)

| Kolom | Tipe Data Aktual | Kosong (Baris) | Kosong (%) | Catatan |
|---|---|---:|---:|---|
| `id` | Integer (ID listing) | 0 | 0,00% | 22.050 unik, 0 duplikat |
| `last_scraped` | Tanggal (`YYYY-MM-DD`) | 0 | 0,00% | Rentang `2026-09-17` s.d. `2026-09-18` |
| `neighbourhood` | String | 22.050 | 100,00% | Kosong seluruhnya; gunakan `neighbourhood_cleansed` |
| `neighbourhood_cleansed` | String (kategorikal) | 0 | 0,00% | 140 wilayah unik, 100% cocok dengan `neighbourhoods.geojson` |
| `neighbourhood_group_cleansed` | String | 22.050 | 100,00% | Kosong seluruhnya |
| `room_type` | String (kategorikal) | 0 | 0,00% | 4 kategori |
| `property_type` | String (kategorikal) | 0 | 0,00% | 54 kategori unik |
| `accommodates` | Integer | 0 | 0,00% | — |
| `price` | String mata uang (`$x,xxx.xx`) | 5.290 | 23,99% | 16.760 valid (`> 0`), 0 nol, 0 negatif |
| `minimum_nights` | Integer | 51 | 0,23% | Min 1, median 28, maks 1.125 (13.445 listing `>= 28`; 19 listing `> 365`) |
| `availability_365` | Integer (0–365) | 0 | 0,00% | Min 0, rata-rata 191,39, median 203,5, maks 365 (3.446 bernilai 0; 0 di luar rentang) |
| `number_of_reviews` | Integer | 0 | 0,00% | — |
| `number_of_reviews_ltm` | Integer | 0 | 0,00% | — |
| `first_review` | Tanggal (`YYYY-MM-DD`) | 4.286 | 19,44% | Rentang `2010-06-07` s.d. `2026-09-17` |
| `last_review` | Tanggal (`YYYY-MM-DD`) | 4.286 | 19,44% | Rentang `2013-08-05` s.d. `2026-09-18` |
| `review_scores_rating` | Float (1,0–5,0) | 4.286 | 19,44% | 17.764 terisi; min 1,0, rata-rata 4,788, median 4,90, maks 5,0 |
| `license` | String (kategorikal/kode) | 10.222 | 46,36% | Lihat rincian kategori struktural di Bagian 6 |
| `instant_bookable` | — | 22.050 | 100,00% | Kosong seluruhnya |
| `calculated_host_listings_count` | Integer | 0 | 0,00% | Lihat pita segmen host di Bagian 4 |
| `host_since` | — | 22.050 | 100,00% | Kosong seluruhnya |
| `host_is_superhost` | Boolean (`t`/`f`) | 0 | 0,00% | `f`: 14.160 (64,22%), `t`: 7.890 (35,78%) |

## 3. Sebaran `room_type` dan Wilayah (`neighbourhood_cleansed`)

### Sebaran `room_type` (`listings.csv`)
| Tipe Kamar | Jumlah Listing | Porsi (%) |
|---|---:|---:|
| `Entire home/apt` | 14.965 | 67,87% |
| `Private room` | 6.997 | 31,73% |
| `Hotel room` | 60 | 0,27% |
| `Shared room` | 28 | 0,13% |
| **Total** | **22.050** | **100,00%** |

### Sebaran Wilayah (`neighbourhood_cleansed`)
- Jumlah wilayah unik: **140 wilayah** (140/140 cocok tepat dengan `neighbourhoods.csv` dan `neighbourhoods.geojson`).
- Jumlah listing per wilayah (tanpa filter): **minimum 12**, **median 78,5**, **maksimum 3.776** (`Waterfront Communities-The Island`).
- Wilayah dengan `n < 5` pada kondisi tanpa filter: **0 wilayah** (namun kombinasi terfilter `wilayah × tipe kamar × segmen host` menghasilkan banyak sel `n < 5` yang wajib disembunyikan pada tingkat agregasi wilayah).
- Lima wilayah terbanyak: `Waterfront Communities-The Island` (3.776), `Niagara` (891), `Church-Yonge Corridor` (724), `Annex` (714), `Moss Park` (673).

## 4. Sebaran Pita `calculated_host_listings_count`

| Pita Jumlah Listing Host | Jumlah Listing | Porsi (%) |
|---|---:|---:|
| `1` (host tunggal) | 11.732 | 53,21% |
| `2-3` | 4.985 | 22,61% |
| `4-9` | 2.861 | 12,98% |
| `10+` | 2.472 | 11,21% |
| **Total** | **22.050** | **100,00%** |

## 5. Format dan Sebaran `price`

- Simbol mata uang yang tampak pada 16.760 nilai terisi: **`$`** (100% berawalan `$`). **Catatan:** simbol `$` saja tidak membuktikan mata uang CAD secara independen dari CSV; tetap berstatus **CAD (asumsi)** sesuai `AGENTS.md` aturan 9.
- Baris kosong: **5.290** (23,99%); bernilai `0`: **0**; negatif: **0**; gagal parsing: **0**.
- Sebaran `price > 0` (n = 16.760):
  - Minimum: **17,31**
  - Persentil 50 (median): **161,00**
  - Persentil 95: **599,52**
  - Persentil 99: **1.148,10**
  - Persentil 99,5: **1.630,54** (usulan `PRICE_CAP` di PRD bagian 5)
  - Maksimum: **9.049,10**

## 6. Kategori Struktural `license` (Tanpa Mencetak Nomor Lisensi)

| Kategori Struktural | Jumlah Listing | Porsi (%) |
|---|---:|---:|
| Format `STR-XXXX-XXXXXX` | 11.715 | 53,13% |
| Kosong / tidak tercantum | 10.222 | 46,36% |
| `Exempt` (dikecualikan) | 103 | 0,47% |
| Teks/kategori lain | 6 | 0,03% |
| Kode alfanumerik lain | 4 | 0,02% |
| **Total** | **22.050** | **100,00%** |

## 7. Kalender (`calendar.csv`) dan Ulasan (`reviews_summary.csv` & `reviews.csv`)

### Kalender (`calendar.csv`)
- Jumlah baris: **8.048.251** (22.050 `listing_id` unik; 100% cocok dengan `listings.csv`).
- Kolom yang ada (5 kolom): `listing_id`, `date`, `available`, `minimum_nights`, `maximum_nights`. **Tidak ada kolom `price` maupun `adjusted_price`.**
- Rentang tanggal ke depan: **`2026-09-17` s.d. `2027-09-17`** (0 tanggal kosong).
- Distribusi `available`: `t` (tersedia) = **4.233.313** (52,60%), `f` (tidak tersedia / terpesan atau terblokir) = **3.814.938** (47,40%).

### Ulasan (`reviews_summary.csv` dan `reviews.csv`)
- Keduanya identik secara jumlah dan tanggal: **729.202 baris**, mencakup **17.764** `listing_id` unik (100% cocok dengan `listings.csv`), rentang **`2010-06-07` s.d. `2026-09-18`**, **0 tanggal tidak valid**, **0 tanggal di masa depan** (melampaui `2026-09-18`).
- Pipeline dapat membaca **`reviews_summary.csv`** (2 kolom: `listing_id`, `date`) sehingga sama sekali tidak menyentuh kolom sensitif `reviewer_id`, `reviewer_name`, dan `comments` pada `reviews.csv`.

| Tahun | Jumlah Ulasan | Tahun | Jumlah Ulasan |
|---:|---:|---:|---:|
| 2010 | 35 | 2019 | 58.983 |
| 2011 | 167 | 2020 | 23.841 |
| 2012 | 217 | 2021 | 25.288 |
| 2013 | 680 | 2022 | 57.923 |
| 2014 | 1.912 | 2023 | 83.289 |
| 2015 | 6.433 | 2024 | 109.959 |
| 2016 | 14.730 | 2025 | 132.926 |
| 2017 | 27.211 | 2026 (s.d. 18 Sep) | 142.165 |
| 2018 | 43.443 | **Total** | **729.202** |

## 8. Geometri Wilayah (`neighbourhoods.geojson`)

- Berkas `DATA/neighbourhoods.geojson` **tersedia** (1.017.142 byte / 0,97 MB), bertipe `FeatureCollection` dengan **140 fitur poligon** yang 100% cocok nama wilayahnya (`neighbourhood`) dengan `neighbourhood_cleansed` di `listings.csv` (0 wilayah hilang).

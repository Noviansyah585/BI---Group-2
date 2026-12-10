# Bukti Data untuk Template Tugas 1 BI (`docs/template-evidence.md`)

Dokumen ini hanya berisi fakta hasil pemeriksaan berkas data (tanpa interpretasi dan tanpa mengisi skor/form template). Seluruh angka **Terverifikasi** dari skrip `scripts/profile.py --input-dir DATA` pada `2026-12-10T08:49:35Z`.

## Bahan A1 (Identitas & Periode Data)

| Item | Fakta dari Berkas Data | Sumber Verifikasi |
|---|---|---|
| Periode data ulasan (riwayat waktu) | `2010-06-07` s.d. `2026-09-18` (196 bulan kalender / 16+ tahun) | `DATA/reviews_summary.csv`, `scripts/profile.py` |
| Tanggal pembaruan/scrape terakhir | `2026-09-17` s.d. `2026-09-18` (`last_scraped`) | `DATA/listings.csv`, `scripts/profile.py` |
| Periode kalender ke depan | `2026-09-17` s.d. `2027-09-17` (366 hari kalender) | `DATA/calendar.csv`, `scripts/profile.py` |
| Lisensi pada Data Card Kaggle | **Tidak diketahui** (tidak dapat dicek dari isi berkas CSV; diisi manusia dari halaman Kaggle) | — |
| Mata uang harga | Simbol di CSV hanya `$` (16.760 baris); kode mata uang ISO (`CAD`) **Asumsi**, tidak tertulis di CSV | `DATA/listings.csv`, `scripts/profile.py` |

## Bahan A2 (Daftar Tabel / Berkas yang Tersedia)

| No | Nama Berkas | Entitas & Grain | Jumlah Baris | Jumlah Kolom | Kolom Kunci Penghubung | Sumber |
|---:|---|---|---:|---:|---|---|
| 1 | `listings.csv` | Satu baris = satu listing Airbnb Toronto (potret Sep 2026) | 22.050 | 90 | `id` (unik, 0 duplikat), `neighbourhood_cleansed` | `scripts/profile.py` |
| 2 | `calendar.csv` | Satu baris = satu listing × satu tanggal ke depan (365 hari) | 8.048.251 | 5 | `listing_id` (22.050/22.050 cocok ke `listings.id`) | `scripts/profile.py` |
| 3 | `reviews_summary.csv` | Satu baris = satu ulasan tamu (tanpa teks & nama) | 729.202 | 2 | `listing_id` (17.764/17.764 cocok ke `listings.id`) | `scripts/profile.py` |
| 4 | `neighbourhoods.geojson` | Satu fitur = satu poligon wilayah resmi Toronto | 140 fitur | 2 properti | `neighbourhood` (140/140 cocok ke `listings.neighbourhood_cleansed`) | `scripts/profile.py` |

*(Berkas lain yang juga ada di folder `DATA/`: `listings_summary.csv` 22.050 × 19, `reviews.csv` 729.202 × 6, `neighbourhoods.csv` 140 × 2.)*

## Bahan A3 (Profil Kolom Utama)

- **Grain tabel utama (`listings.csv`)**: satu baris mewakili satu unit/listing Airbnb unik (`id` unik = 22.050, duplikat = 0; `scripts/profile.py`).
- **Kolom waktu**:
  - `reviews_summary.date`: format `YYYY-MM-DD`, rentang `2010-06-07` s.d. `2026-09-18` (729.202 baris, 0 tidak valid).
  - `calendar.date`: format `YYYY-MM-DD`, rentang `2026-09-17` s.d. `2027-09-17` (8.048.251 baris, 0 kosong; data ke depan).
  - `listings.first_review` (`2010-06-07` s.d. `2026-09-17`, 19,44% kosong) dan `listings.last_review` (`2013-08-05` s.d. `2026-09-18`, 19,44% kosong).
- **Dimensi kategorikal (minimal 3)**:
  1. `room_type`: 4 nilai unik (`Entire home/apt`, `Private room`, `Hotel room`, `Shared room`) — 0% kosong.
  2. `neighbourhood_cleansed`: 140 nilai unik — 0% kosong.
  3. `property_type`: 54 nilai unik — 0% kosong.
  4. `license` (dikategorikan secara struktural): 5 kategori (`Format STR-XXXX-XXXXXX`, `Kosong`, `Exempt`, `Teks lain`, `Kode lain`) — 46,36% kosong.
  5. `host_is_superhost`: 2 nilai unik (`t`, `f`) — 0% kosong.
- **Ukuran numerik (minimal 2)**:
  1. `price`: harga tayang per malam, simbol `$` (CAD asumsi), n = 16.760 valid (min 17,31; median 161,00; p99,5 = 1.630,54; maks 9.049,10).
  2. `availability_365`: jumlah hari tersedia dalam 365 hari ke depan (hari/tahun), n = 22.050 (min 0; rata-rata 191,39; maks 365).
  3. `minimum_nights`: jumlah malam menginap minimum (malam), n = 21.999 (min 1; median 28; maks 1.125).
  4. `number_of_reviews_ltm`: jumlah ulasan 12 bulan terakhir (ulasan/tahun), n = 22.050.
  5. `calculated_host_listings_count`: jumlah listing yang dikelola host yang sama (unit), n = 22.050.
  6. `review_scores_rating`: skor rata-rata ulasan (skala 1–5), n = 17.764 (rata-rata 4,788; median 4,90).

## Bahan A4 & A5 (Bukti Per Kriteria)

1. **Ukuran & minimal 3 data relevan (A4 #1, A5 #1)**: **Terverifikasi** — terdapat 4 sumber inti relevan yang saling terhubung kunci (`listings.csv` 22.050 × 90, `calendar.csv` 8.048.251 × 5, `reviews_summary.csv` 729.202 × 2, `neighbourhoods.geojson` 140 fitur). Catatan: `reviews_summary.csv` hanya punya 2 kolom (`listing_id`, `date`), sedangkan `reviews.csv` punya 6 kolom (namun 3 di antaranya kolom sensitif yang tidak dipakai).
2. **Kolom waktu, kategori, numerik (A4 #2, A5 #2–#4)**: **Terverifikasi** — riwayat waktu tersedia di `reviews_summary.date` (`2010–2026`, 16+ tahun), 5 dimensi kategorikal, dan 6 ukuran numerik. Catatan: tabel `listings` adalah potret satu waktu (`2026-09-17..18`) dan `calendar` adalah data ke depan (`2026-09-17..2027-09-17`).
3. **Dapat diturunkan menjadi >= 5 KPI (A4 #3, A5 #5)**: **Terverifikasi (kolom ada)** — seluruh kolom untuk K1–K6 tersedia (`room_type`, `calculated_host_listings_count`, `neighbourhood_cleansed`, `number_of_reviews_ltm`, `minimum_nights`, `price`, `availability_365`, `license`). Catatan risiko C3: hanya metrik berbasis ulasan yang punya deret waktu historis.
4. **Data pribadi sensitif (A4 #5, A5 #8)**: **Terverifikasi hadir di berkas sumber mentah** — berkas sumber mengandung 13 kolom sensitif/teks bebas di `listings.csv` (`host_name`, `host_about`, `host_id`, `host_profile_id`, `host_url`, `host_profile_url`, `listing_url`, `picture_url`, `host_picture_url`, `host_thumbnail_url`, `name`, `description`, `neighborhood_overview`) dan 3 kolom di `reviews.csv` (`reviewer_id`, `reviewer_name`, `comments`). Seluruh kolom tersebut dikecualikan lewat *allowlist* di `scripts/profile.py` dan `scripts/build_data.py`, serta diuji ketiadaannya oleh `scripts/validate.py`. Berkas mentah dimasukkan ke `.gitignore`.
5. **Kualitas data (A4 #6, A5 #9)**: **Terverifikasi** — 0 duplikat `id` di `listings.csv`, 0 tanggal rusak di `reviews_summary.csv` & `calendar.csv`, 100% integritas referensial `listing_id` dan `neighbourhood_cleansed`; terdapat missing value dan outlier yang terdokumentasi di Bahan A6.
6. **Ukuran akhir agregat <= 10 MB (A5 #10)**: **Terverifikasi** — total 11 berkas keluaran di `public/data/` adalah **789,7 KB (0,77 MB)** (`scripts/build_data.py` & `scripts/validate.py`), jauh di bawah target 3 MB dan batas 10 MB.

## Bahan A6 (Risiko Kualitas Data Nyata dari Profiling)

| No | Risiko / Masalah Data (Terverifikasi) | Jumlah Baris Terdampak | Sumber | Dampak ke KPI / Panel |
|---:|---|---:|---|---|
| 1 | `price` kosong pada `listings.csv` | 5.290 (23,99%) | `scripts/profile.py` | Mengurangi cakupan sampel K3 (Estimasi Pendapatan), K4 (Median Harga), dan V5; listing tetap dihitung pada K1, K5, K6 |
| 2 | Outlier ekstrem `price` di atas persentil 99,5 (`1.630,54`, maks `9.049,10`) | 84 (0,50% dari harga valid) | `scripts/profile.py` | Mendistorsi total estimasi pendapatan (K3) dan rentang sumbu V5 bila tidak dibatasi `PRICE_CAP` |
| 3 | `license` kosong pada `listings.csv` | 10.222 (46,36%) | `scripts/profile.py` | Menjadi pembilang langsung K6 (dan sebagian listing mungkin kategori sewa jangka panjang `>= 28` malam, bukan wajib STR; perlu dicatat sebagai indikator, bukan pelanggaran) |
| 4 | `minimum_nights` kosong (51 baris) dan nilai ekstrem `> 365` (19 baris, maks 1.125) serta `>= 28` (13.445 baris / 61,1%) | 51 kosong; 19 `> 365` | `scripts/profile.py` | Memengaruhi rumus K2 (`stay = max(3, minimum_nights)`); nilai `minimum_nights` sangat besar mendorong okupansi menyentuh batas `OCC_CAP = 0,70` |
| 5 | Kolom `neighbourhood`, `neighbourhood_group_cleansed`, `instant_bookable`, `host_since` kosong 100% | 22.050 (100%) | `scripts/profile.py` | Dimensi tersebut tidak dapat dipakai; gunakan `neighbourhood_cleansed` |
| 6 | `calendar.csv` tidak memiliki kolom `price` dan `adjusted_price` | 8.048.251 (100%) | `scripts/profile.py` | Panel V9 tidak dapat menampilkan kurva harga harian ke depan, hanya persentase hari tersedia dan rata-rata `minimum_nights` |
| 7 | `review_scores_rating`, `first_review`, `last_review` kosong pada listing tanpa ulasan | 4.286 (19,44%) | `scripts/profile.py` | Panel V11 hanya mencerminkan 17.764 listing yang sudah memiliki ulasan |
| 8 | Kolom sensitif/nama ada pada CSV mentah (`listings.csv`, `reviews.csv`) | 13 kolom di listings; 3 kolom di reviews | `scripts/profile.py` | Risiko kepatuhan A4 #5 & privasi; diatasi dengan *allowlist* eksplisit, `.gitignore`, dan validasi larangan di JSON |

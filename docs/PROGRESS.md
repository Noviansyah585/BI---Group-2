# PROGRESS.md: status pengerjaan

Perbarui setiap satu pekerjaan selesai. Tulis status apa adanya; jangan menandai selesai sebelum diverifikasi.

## Dokumen dan perencanaan

| Item | Status | Catatan |
|---|---|---|
| Pemilihan dataset (Inside Airbnb Toronto Sep 2026) | Diputuskan tim | Menggantikan Hotel Booking Demand |
| Konfirmasi asdos: domain diterima, A4 #5 (*Sebagian*), dan metode M3/M5 (Opsi B C3) | Menunggu asdos | Dataset sudah dikonfirmasi belum dipakai kelompok lain; poin A4 #5 & C3 menunggu konfirmasi asdos |
| Lisensi di Data Card Kaggle | Belum dicatat | Inside Airbnb menyatakan CC BY 4.0; cek manual Data Card Kaggle untuk Template A1 |
| 6 KPI, rumus, dan Target C3 | **Opsi B diputuskan tim** | K1–K6 dipertahankan; acuan antarwilayah (M3) / benchmark bersumber (M5) menunggu konfirmasi asdos (`meta.targets` tetap `null`) |
| PRD v2.2 | **Diperbarui & disinkronkan** | Bagian 4, 5, 6, 7, 8 disinkronkan dengan implementasi aktual: sidebar 4 tab, V2 Peta Choropleth 140 wilayah (`1,57 MB`), acuan target M3 aktif, filter tahun lokal di V1, serta dropdown wilayah *cascading* |
| Template bagian A sampai E | Belum diisi (manusia) | Bukti data disiapkan di `docs/template-evidence.md` |
| Tenggat dashboard | Belum diketahui | Tanya asdos |

## Tahap teknis (lihat WORKFLOW.md)

| Tahap | Status | Bukti / Catatan |
|---|---|---|
| 0 Setup repo, `.gitignore` untuk `data/raw/` & `DATA/`, skill | **Selesai (Terverifikasi)** | `.gitignore` mengabaikan `data/raw/` & `DATA/`; `.agents/skills/` berisi `impeccable` & `d3-viz` |
| 1 Profiling data (`docs/data-profile.md`, `docs/template-evidence.md`, `docs/data-profile-vs-prd.md`) | **Selesai (Terverifikasi)** | Dijalankan `scripts/profile.py --input-dir DATA` (7 berkas, 0 kolom sensitif dicetak); `docs/PRD.md` v2.1 telah diperbarui sesuai hasil profiling |
| 2 Cleaning log, kamus data, kontrak data, `config.json` | **Selesai (Terverifikasi)** | `config.json`, `docs/DATA_CONTRACT.md`, `docs/data-dictionary.md`, `docs/cleaning-log.md` selesai (menunggu tinjauan dua anggota) |
| 3 Dashboard dengan data contoh | **Selesai (Terverifikasi kode & kontrak)** | Generator mock `scripts/make_mock_data.py` (`mock: true`) siap; banner `"DATA CONTOH (MOCK)"` otomatis tampil bila `meta.mock === true` |
| 4 Pipeline nyata dan `validate.py` | **Selesai (Terverifikasi)** | `scripts/build_data.py` + `scripts/validate.py` lulus penuh: 12 berkas di `public/data/` = **1.609,0 KB (1,57 MB)** termasuk `neighbourhoods.geojson` (818,6 KB, 140/140 wilayah cocok) & acuan target M3 di `meta.json`, 0 pelanggaran privasi, uji silang SQL 6 kombinasi cocok |
| 5 Sambung data nyata, Must (V0–V4) & Should (V5–V8) | **Selesai (Terverifikasi build & uji browser)** | Seluruh panel Must (V0, V1, V2 Peta Choropleth kartografis 140 wilayah + zoom/pan, V3 peringkat *scrollable* 140 wilayah + garis acuan kota, V4) dan Should (V5–V8) selesai dibangun dengan sidebar gelap *collapsible* + 4 tab fokus topik & kanvas putih menyatu. Panel Could (V9–V11) belum dibangun sesuai arahan PRD |
| 6 Pengujian dashboard di browser, aksesibilitas, performa | **Sebagian (uji desktop & tablet selesai; Firefox & Lighthouse tersisa)** | Uji browser langsung (desktop 1280×800 & tablet 768×1024) lulus: 0 console/network error, seluruh V0–V8 + filter + reset + tooltip + `Lihat data` berfungsi, 0 horizontal overflow. Perbaikan CSS tooltip `.tip`/`.tip-v` & sticky `.filterbar` tablet (`src/styles/main.css`) lulus `npm run check`. Uji Firefox & Lighthouse belum dijalankan |
| 7 Rilis GitHub Pages dan README | **Sebagian** | `README.md` & `docs/PANDUAN_TIM.md` diperbarui; branch `feat/inside-airbnb-toronto` sudah di-push (tanpa CSV); PR/merge ke `main` & deploy GitHub Pages menunggu tim |

## Log keputusan

- 2026-12-10: dataset diganti ke Inside Airbnb Toronto Sep 2026; PRD dan prompt dirombak penuh.
- 2026-12-10: perombakan penuh pipeline data (`profile.py`, `build_data.py`, `validate.py`, `make_mock_data.py`), kontrak JSON (`docs/DATA_CONTRACT.md`), bukti template (`docs/template-evidence.md`), dan berkas agregat di `public/data/` selesai.
- 2026-12-10: desain ulang penuh dashboard visualisasi D3 v7 (V0–V8) bergaya editorial sobar selesai dibangun dan terhubung ke `public/data/`; `npm run check` dan uji konsistensi 12 kombinasi filter lulus tanpa galat.
- 2026-12-10: atas persetujuan pengguna, panel V2 diganti dari peta koroplet menjadi diagram pencar wilayah (jumlah listing vs metrik aktif), mata uang ditetapkan `CAD`, dan kode/berkas tak terpakai (`v2Map.js`, `neighbourhoods.geojson` di `public/data/`, `d3-sankey`, serta ekspor/CSS mati) dihapus.
- 2026-12-10: atas persetujuan pengguna, `docs/PRD.md` direvisi ke v2.1 (sinkron dengan data riil, V2 diagram pencar, `PRICE_CAP = 1630.54`, `Hotel room`, V9 tanpa harga kalender) dan **Opsi B** ditetapkan untuk Target C3 (pertahankan K1–K6 dengan acuan antarwilayah M3 / M5 sambil menunggu konfirmasi asdos).
- 2026-12-11: perbaikan UI hasil QA browser di `src/styles/main.css` (Anggota 3): mencegah teks rumus tooltip `.tip-v` meluber keluar kotak `.tip` pada popover info model K2/K3, serta menonaktifkan `position: sticky` pada `.filterbar` di layar `<= 860px` agar bar filter tidak menutupi layar tablet saat scroll.
- 2026-12-11: redesain layout dashboard menindaklanjuti masukan Asdos (Kak Uda) & referensi Tableau (Vincent + Tamara): menambahkan **sidebar navigasi kiri** dengan **4 tab fokus topik** (`Ringkasan & Wilayah`, `Komersial & Host`, `Harga & Ketersediaan`, `Lisensi & Properti`), mengganti V2 ke **Peta Choropleth 140 wilayah Toronto** (`src/panels/v2Map.js` + `public/data/neighbourhoods.geojson` 818,6 KB, total `public/data/` = 1,57 MB), menambah metrik `K6 Tanpa lisensi` pada V2/V3, serta menampilkan **status target C3 (M3 Opsi B)** pada kartu KPI V0 (`meta.json` dihitung otomatis oleh `build_data.py`). Lulus `npm run check` & uji silang SQL 6 kombinasi (0 pelanggaran privasi).
- 2026-12-12: pemolesan visual menyeluruh bergaya Tufte/Tableau (anti *AI slop*): kanvas putih menyatu tanpa kartu-dalam-kartu, sidebar gelap *charcoal* (`#181b20`) yang dapat dilipat (*collapsible* + `ResizeObserver` re-render D3 otomatis) dengan 4 tab 1-baris, toolbar filter *borderless* 1 baris, headline insight dinamis (menjelaskan 6 KPI: 3 target pengawasan vs 3 indikator pantauan ekonomi) + panel lipat `Target & rekomendasi`, 6 KPI tipografi murni dengan pewarnaan coral selektif hanya pada target yang belum tercapai, *Progressive Disclosure* via ikon info `ⓘ` per panel, peta kartografis D3 dengan kontur Danau Ontario terklip rapi (`<clipPath>`) + label 5 kawasan + legenda pojok + zoom/pan (`d3.zoom`), peringkat V3 *scrollable* untuk 140 wilayah dengan garis acuan kota, perbaikan clipping label treemap V8, serta audit copywriting UI bebas pola penulisan AI. Lulus `npm run check` & verifikasi visual browser di 4 tab (`1440×900`, 0 console error, 0 overflow).
- 2026-12-12: eksekusi penuh hasil audit BI 6 pilar (`bi-dashboard-audit`): menyelaraskan satuan sub-metrik rata-rata/listing dengan acuan target pada kartu KPI K3 (`v0Kpi.js`), memindahkan filter rentang tahun `Ulasan` dari toolbar global ke kontrol lokal panel `V1` agar toolbar global 1 baris di 1280px, menerapkan *cascading* pada dropdown `Wilayah` terhadap `Tipe` & `Host`, memperbaiki label tahun `2026 (s.d. Sep)` & 3 tahun terakhir pada V1 mode `Tumpuk per tahun`, menambah legenda 2-item & membenahi margin kanan V4, menambah satuan `CAD` + tanda ekor pada sumbu X V5 serta catatan skala Y relatif di V6, memperlebar label + `<title>` V3, menambah petunjuk klik mikro di V2/V3/V4, *lazy-load* JSON per tab (`loader.js`), tombol `Unduh CSV` pada tabel `Lihat data` (`panel.js`), blok `@media print` (`main.css`), serta sinkronisasi `docs/PRD.md` ke v2.2.

## Usulan perubahan / tindak lanjut manusia

1. **Konfirmasi asdos (Anggota 1):** validasi penggunaan **Opsi B** (metode M3 antarwilayah / M5 untuk KPI potret pada Template C3), status jawaban A4 #5 (*Sebagian* karena PII dibuang di pipeline), serta tenggat dashboard.
2. **Data Card Kaggle & Template A–E (Anggota 1 + Tim):** salin lisensi resmi dari halaman Data Card Kaggle ke Template A1 dan lengkapi Template A–E berdasarkan `docs/template-evidence.md`.
3. **Uji browser & tinjauan PR (Anggota 2, 3, 4):** uji tampilan langsung di Chrome/Firefox (desktop 1280px+ & tablet 768px) + Lighthouse, lalu merge PR `feat/inside-airbnb-toronto` ke `main`.

## Perbedaan data nyata vs asumsi PRD

Diisi berdasarkan keluaran terverifikasi `scripts/profile.py --input-dir DATA` (detail lengkap di `docs/data-profile-vs-prd.md`):

1. **`calendar.csv` tidak memiliki kolom `price` dan `adjusted_price`** (hanya 5 kolom: `listing_id`, `date`, `available`, `minimum_nights`, `maximum_nights`, total 8.048.251 baris). Dampak: V9 tidak bisa menampilkan kurva harga harian ke depan.
2. **Kolom kosong 100% di `listings.csv`**: `neighbourhood`, `neighbourhood_group_cleansed`, `instant_bookable`, dan `host_since` seluruhnya kosong (22.050/22.050). Dimensi wilayah menggunakan `neighbourhood_cleansed` (0% kosong, 140 wilayah).
3. **Nama kategori `room_type`**: tercatat `"Hotel room"` (60 listing), bukan `"Hotel"`.
4. **`minimum_nights` kosong & miring ke sewa jangka panjang**: 51 baris kosong (0,23%), median 28 malam (13.445 listing `>= 28` malam), dan 19 listing `> 365` malam (maks 1.125).
5. **`price` kosong 23,99%** (5.290 dari 22.050 listing); simbol di CSV hanya `$` (atas keputusan tim, label mata uang ditetapkan `CAD` di `config.json`).
6. **`neighbourhoods.geojson` tersedia** (140 fitur poligon, cocok 140/140 dengan `neighbourhood_cleansed`); atas keputusan tim di PRD v2.1, V2 menggunakan diagram pencar wilayah sehingga berkas GeoJSON tidak diekspor ke `public/data/`.
7. **`reviews_summary.csv` tersedia** (729.202 baris, hanya `listing_id` & `date`, identik dengan `reviews.csv`) sehingga tren V1 diproses tanpa pernah membaca kolom sensitif `reviewer_id`, `reviewer_name`, dan `comments`.
8. **Lokasi berkas mentah**: berada di folder `DATA/` (bukan `data/raw/`); kedua jalur kini masuk `.gitignore` dan didukung otomatis oleh skrip.

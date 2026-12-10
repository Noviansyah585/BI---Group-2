# PROGRESS.md: status pengerjaan

Perbarui setiap satu pekerjaan selesai. Tulis status apa adanya; jangan menandai selesai sebelum diverifikasi.

## Dokumen dan perencanaan

| Item | Status | Catatan |
|---|---|---|
| Pemilihan dataset (Inside Airbnb Toronto Sep 2026) | Diputuskan tim | Menggantikan Hotel Booking Demand |
| Konfirmasi asdos: domain diterima dan dataset belum dipakai kelompok lain | Belum | Pertanyaan terbuka (keputusan manusia) |
| Lisensi di Data Card Kaggle | Belum dicatat | Inside Airbnb menyatakan CC BY 4.0; cek manual Data Card Kaggle |
| 6 KPI dan rumus | Draf di PRD | Kolom sumber terverifikasi ada; keputusan target C3 menunggu manusia |
| PRD v2 | Draf (tidak diubah agen) | Lihat `docs/data-profile-vs-prd.md` untuk butir yang perlu diperbarui manusia |
| Template bagian A sampai E | Belum diisi (manusia) | Bukti data disiapkan di `docs/template-evidence.md` |
| Tenggat dashboard | Belum diketahui | Tanya asdos |

## Tahap teknis (lihat WORKFLOW.md)

| Tahap | Status | Bukti / Catatan |
|---|---|---|
| 0 Setup repo, `.gitignore` untuk `data/raw/` & `DATA/`, skill | **Selesai (Terverifikasi)** | `.gitignore` mengabaikan `data/raw/` & `DATA/`; `.agents/skills/` berisi `impeccable` & `d3-viz` |
| 1 Profiling data (`docs/data-profile.md`, `docs/template-evidence.md`, `docs/data-profile-vs-prd.md`) | **Selesai (Terverifikasi)** | Dijalankan `scripts/profile.py --input-dir DATA` (7 berkas, 0 kolom sensitif dicetak); revisi PRD bagian 4 menunggu persetujuan manusia |
| 2 Cleaning log, kamus data, kontrak data, `config.json` | **Selesai (Terverifikasi)** | `config.json`, `docs/DATA_CONTRACT.md`, `docs/data-dictionary.md`, `docs/cleaning-log.md` selesai (menunggu tinjauan dua anggota) |
| 3 Dashboard dengan data contoh | **Selesai (Terverifikasi kode & kontrak)** | Generator mock `scripts/make_mock_data.py` (`mock: true`) siap; banner `"DATA CONTOH (MOCK)"` otomatis tampil bila `meta.mock === true` |
| 4 Pipeline nyata dan `validate.py` | **Selesai (Terverifikasi)** | `scripts/build_data.py` + `scripts/validate.py` lulus penuh: 11 berkas di `public/data/` = **789,7 KB (0,77 MB)** tanpa `neighbourhoods.geojson`, 0 pelanggaran privasi, uji silang SQL 6 kombinasi cocok |
| 5 Sambung data nyata, Must (V0–V4) & Should (V5–V8) | **Selesai (Terverifikasi build & uji 12 filter)** | Seluruh panel Must (V0, V1, V2 diagram pencar wilayah, V3, V4) dan Should (V5, V6, V7, V8) selesai dibangun dengan Vite + vanilla JS + D3 v7 (`d3-sankey` & kode peta tak terpakai dihapus). Panel Could (V9–V11) belum dibangun sesuai arahan PRD/Prompt 1 |
| 6 Pengujian dashboard di browser, aksesibilitas, performa | **Sebagian (perlu uji browser oleh manusia)** | Uji otomatis 12 kombinasi filter, privasi `n < 5`, kata/PII terlarang, & build lulus (0 gagal). Inspeksi langsung di Chrome/Firefox & Lighthouse belum dijalankan |
| 7 Rilis GitHub Pages dan README | **Sebagian** | `README.md` diperbarui; commit/push GitHub & deploy GitHub Pages menunggu persetujuan tim |

## Log keputusan

- 2026-12-10: dataset diganti ke Inside Airbnb Toronto Sep 2026; PRD dan prompt dirombak penuh.
- 2026-12-10: perombakan penuh pipeline data (`profile.py`, `build_data.py`, `validate.py`, `make_mock_data.py`), kontrak JSON (`docs/DATA_CONTRACT.md`), bukti template (`docs/template-evidence.md`), dan 12 berkas agregat di `public/data/` selesai.
- 2026-12-10: desain ulang penuh dashboard visualisasi D3 v7 (V0–V8) bergaya editorial sobar selesai dibangun dan terhubung ke `public/data/`; `npm run check` dan uji konsistensi 12 kombinasi filter lulus tanpa galat.
- 2026-12-10: atas persetujuan pengguna, panel V2 diganti dari peta koroplet menjadi diagram pencar wilayah (jumlah listing vs metrik aktif), dan kode/berkas tak terpakai (`v2Map.js`, `neighbourhoods.geojson` di `public/data/`, `d3-sankey`, serta ekspor/CSS mati) dihapus.

## Usulan perubahan (menunggu persetujuan manusia)

1. **Perbarui `docs/PRD.md` bagian 4 & 7** setelah meninjau `docs/data-profile-vs-prd.md`:
   - Ganti rujukan nilai `"Hotel"` menjadi `"Hotel room"` (60 listing).
   - Catat bahwa `neighbourhood`, `neighbourhood_group_cleansed`, `instant_bookable`, dan `host_since` kosong 100% di `listings.csv` sehingga dimensi wilayah memakai `neighbourhood_cleansed`.
   - Sesuaikan spesifikasi panel Could **V9** (`calendar_forward.json`): `calendar.csv` tidak memiliki kolom `price`/`adjusted_price`, sehingga V9 hanya dapat menampilkan `% hari tersedia` dan rata-rata `minimum_nights`.
2. **Konfirmasi `PRICE_CAP = 1630.54`** (persentil 99,5 dari 16.760 harga valid) dan perlakuan 51 baris `minimum_nights` kosong (diisi `DEFAULT_STAY = 3` untuk K2) di `config.json`.
3. **Putuskan opsi target C3 (Opsi A, B, atau C di PRD bagian 5)** sebelum mengisi `meta.targets`.

## Perbedaan data nyata vs asumsi PRD

Diisi berdasarkan keluaran terverifikasi `scripts/profile.py --input-dir DATA` (detail lengkap di `docs/data-profile-vs-prd.md`):

1. **`calendar.csv` tidak memiliki kolom `price` dan `adjusted_price`** (hanya 5 kolom: `listing_id`, `date`, `available`, `minimum_nights`, `maximum_nights`, total 8.048.251 baris). Dampak: V9 tidak bisa menampilkan kurva harga harian ke depan.
2. **Kolom kosong 100% di `listings.csv`**: `neighbourhood`, `neighbourhood_group_cleansed`, `instant_bookable`, dan `host_since` seluruhnya kosong (22.050/22.050). Dimensi wilayah menggunakan `neighbourhood_cleansed` (0% kosong, 140 wilayah).
3. **Nama kategori `room_type`**: tercatat `"Hotel room"` (60 listing), bukan `"Hotel"`.
4. **`minimum_nights` kosong & miring ke sewa jangka panjang**: 51 baris kosong (0,23%), median 28 malam (13.445 listing `>= 28` malam), dan 19 listing `> 365` malam (maks 1.125).
5. **`price` kosong 23,99%** (5.290 dari 22.050 listing); simbol di CSV hanya `$` sehingga mata uang tetap berstatus **CAD (asumsi)**.
6. **`neighbourhoods.geojson` tersedia** (140 fitur poligon, cocok 140/140 dengan `neighbourhood_cleansed`), sehingga peta V2 dapat memakai koroplet poligon nyata tanpa fallback heksagon.
7. **`reviews_summary.csv` tersedia** (729.202 baris, hanya `listing_id` & `date`, identik dengan `reviews.csv`) sehingga tren V1 diproses tanpa pernah membaca kolom sensitif `reviewer_id`, `reviewer_name`, dan `comments`.
8. **Lokasi berkas mentah**: berada di folder `DATA/` (bukan `data/raw/`); kedua jalur kini masuk `.gitignore` dan didukung otomatis oleh skrip.

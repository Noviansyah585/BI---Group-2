# Panduan Pemahaman Proyek untuk Tim — Dashboard BI Inside Airbnb Toronto (Sep 2026)

Dokumen ini ditulis khusus agar **seluruh anggota tim (Anggota 1–4)** memahami proyek secara utuh — mulai dari alasan pindah dataset, cara kerja data & privasi, arti 6 KPI, isi tiap panel dashboard, pembagian tanggung jawab, cara menjalankan di laptop masing-masing, hingga bekal tanya jawab (*code walkthrough*) sebelum perubahan di-push ke cabang (*branch*) baru dan digabung ke `main`.

> **Sumber angka**: seluruh angka pada dokumen ini **Terverifikasi** dari keluaran `scripts/profile.py --input-dir DATA`, `scripts/build_data.py`, dan `scripts/validate.py` pada 10 Desember 2026. Tidak ada angka rekaan.

---

## 1. Gambaran Besar & Konteks Bisnis

### Kenapa pindah ke Inside Airbnb: Toronto (Sep 2026)?
- Tim mengganti dataset dari *Hotel Booking Demand* (satu tabel datar) ke **Inside Airbnb: Toronto (Sep 2026)** dari Kaggle (`vladimirkondratev/inside-airbnb-toronto-sep-2026`) karena memiliki beberapa tabel yang saling terhubung kunci (`listings.csv`, `calendar.csv`, `reviews_summary.csv`, `neighbourhoods.csv`), mencakup riwayat waktu ulasan 16+ tahun (`2010–2026`), dan belum dipakai kelompok lain.

### Skenario Bisnis (Ditulis sebagai Asumsi)
- **Pengguna / skenario**: sebuah unit analisis kebijakan perumahan pemerintah kota ingin memahami struktur pasar sewa jangka pendek (Airbnb) di Toronto.
- **Pertanyaan utama**:
  1. Berapa besar porsi listing rumah utuh yang dikelola operator multi-listing (*berpotensi komersial*) dan di wilayah mana terkonsentrasi? (**T1**)
  2. Seberapa terisi listing dan berapa estimasi pendapatan tahunannya? (**T2**)
  3. Berapa harga tipikal per malam dan bagaimana sebarannya antar tipe kamar & wilayah? (**T3**)
  4. Seberapa banyak hari dalam setahun listing dibuka untuk sewa? (**T4**)
  5. Berapa porsi listing yang tidak mencantumkan nomor lisensi registrasi? (**T5**)
- **Aturan bahasa wajib (kepatuhan etika)**:
  - Gunakan **"berpotensi komersial"** dan **"tidak tercantum nomor lisensi"** sebagai *indikator data*.
  - **Dilarang** menyebut host atau listing *"ilegal"*, *"pelanggar"*, atau *"tidak berizin"*.
  - **K2 (Okupansi)** dan **K3 (Pendapatan)** adalah **Estimasi** berbasis model asumsi Inside Airbnb, bukan data pemesanan atau transaksi nyata.

---

## 2. Alur Kerja Data: Bagaimana ~558 MB CSV Mentah Menjadi 789,7 KB JSON

Browser **tidak pernah memuat berkas CSV mentah** (`calendar.csv` saja 278 MB / 8 juta baris). Semua data mentah diolah sekali secara lokal oleh Python dengan prinsip **OLAP Cube Statis**:

```text
DATA/ (Lokal saja — MASUK .gitignore, TIDAK PERNAH di-push ke GitHub)
 ├── listings.csv          (60,04 MB | 22.050 baris × 90 kolom)
 ├── reviews_summary.csv   (17,39 MB | 729.202 baris × 2 kolom, bebas PII)
 └── calendar.csv          (278,20 MB | 8.048.251 baris × 5 kolom)
          │
          ▼  1. python scripts/build_data.py (streaming + allowlist kolom ketat)
                • Membaca hanya 12 kolom aman dari listings.csv
                • Menerapkan aturan cleaning (config.json) → menulis docs/cleaning-log.md
                • Mengagregasi SEMUA baris (0 sampling) ke ukuran aditif (SUM & COUNT)
          │
          ▼  2. python scripts/validate.py (via npm run validate)
                • Cek invarian antar-file & total ukuran (< 10 MB)
                • Audit privasi: 0 kolom terlarang & 0 nomor STR mentah
                • Uji silang SQLite independen (langsung dari listings.csv vs JSON kubus)
          │
public/data/ (11 berkas JSON agregat — TOTAL 789,7 KB / 0,77 MB — AMAN di-commit)
 ├── meta.json                 (2,2 KB  — metadata, parameter, status mock, catatan)
 ├── cube_listings.json        (368,9 KB — kubus utama: room_type × host_segment × neighbourhood + price_bins)
 ├── monthly_reviews.json      (192,5 KB — tren ulasan bulanan: ym × room_type × host_segment)
 ├── hist_availability.json    (10,1 KB — histogram ketersediaan 365 hari, bin 30 hari)
 ├── license_summary.json      (3,8 KB  — ringkasan 4 kategori netral status lisensi)
 ├── property_composition.json (7,7 KB  — komposisi tipe kamar × kelompok properti)
 └── [cadangan/Could: host_segments.json, hist_price.json, calendar_forward.json, price_occupancy_grid.json, review_scores.json]
          │
          ▼  3. src/data/loader.js + src/state/store.js + src/data/aggregate.js
                • Browser fetch() 6 berkas aktif (~585 KB)
                • Filter di memori browser (< 1 ms) → hitung ulang KPI dari SUM / COUNT
          │
Dashboard Statis Vite + Vanilla JS + D3.js v7 (Panel V0 sampai V8)
```

### Tiga Prinsip Teknis Penting yang Perlu Dipahami Tim
1. **Ukuran aditif (`SUM` dan `COUNT`), bukan rata-rata jadi**: `cube_listings.json` menyimpan penjumlahan mentah (`n_listing`, `n_komersial`, `sum_availability`, `sum_occ`, `sum_revenue`, dan `price_bins` lebar bin 20). Saat filter berubah di browser, JavaScript menjumlahkan baris yang cocok lalu membagi ulang `SUM / COUNT`, sehingga bebas bias *"rata-rata dari rata-rata"* dan **cocok 100% dengan uji silang SQLite** terhadap `listings.csv`.
2. **Privasi berlapis (aturan keras `AGENTS.md` #5)**:
   - Kolom sensitif (`host_name`, `host_about`, `reviewer_name`, `reviewer_id`, `comments`, `host_id`, `host_profile_id`, URL gambar/profil, teks bebas, koordinat individual `latitude`/`longitude`, dan nomor lisensi asli `STR-XXXX-XXXXXX`) **tidak pernah dibaca ke keluaran JSON maupun log**.
   - Untuk tren ulasan, pipeline langsung membaca `reviews_summary.csv` (hanya `listing_id` & `date`) sehingga `reviews.csv` tidak perlu disentuh.
   - Folder `/DATA/` dan `/data/raw/` masuk `.gitignore` karena Inside Airbnb melarang publikasi ulang data mentah.
   - Pada tampilan agregat (V0, V2, V3, V4, V5, V6, V7, V8), **sel dengan `1 <= n < 5` disembunyikan** dengan label `"n < 5, disembunyikan"`.
3. **Temuan nyata hasil profiling (`docs/data-profile-vs-prd.md`)**:
   - `calendar.csv` **tidak memiliki kolom `price`/`adjusted_price`** (hanya `available`, `minimum_nights`, `maximum_nights`).
   - 4 kolom kosong 100% di `listings.csv`: `neighbourhood`, `neighbourhood_group_cleansed`, `instant_bookable`, `host_since` → dimensi wilayah memakai `neighbourhood_cleansed` (140 wilayah, 0% kosong).
   - Kategori hotel tertulis **`"Hotel room"`** (60 listing), bukan `"Hotel"`.
   - `price` kosong **23,99%** (5.290 listing) dan 84 outlier di atas `PRICE_CAP = 1.630,54` (persentil 99,5) dikeluarkan dari K3/K4/V5 namun tetap dihitung di K1/K5/K6.
   - `minimum_nights` memiliki 51 baris kosong (diisi `DEFAULT_STAY = 3` khusus untuk K2) dan **median 28 malam** (13.445 listing / 61,1% bernilai `>= 28` malam).

---

## 3. Penjelasan 6 KPI Utama (V0) & Angka Nasional Toronto

Seluruh parameter model tersimpan terpusat di [config.json](file:///c:/Users/ASUS/Downloads/TUBES%20BI/config.json):
`HOST_MULTI_THRESHOLD = 2`, `REVIEW_RATE = 0,5` (sensitivitas `0,30` dan `0,72`), `DEFAULT_STAY = 3` malam, `OCC_CAP = 0,70`, `PRICE_CAP = 1.630,54 CAD`, `PRICE_BIN_WIDTH = 20`, `PRIVACY_MIN_CELL_N = 5`.

| Kode | Nama KPI | Jenis | Rumus & Cara Membaca | Angka Toronto Penuh (Terverifikasi `validate.py`) |
|---|---|---|---|---|
| **K1** | Proporsi Listing Berpotensi Komersial | **Hasil** | `listing (Entire home/apt & host ≥ 2 listing) ÷ total listing × 100` | **23,17%** (5.108 dari 22.050 listing) |
| **K2** | **Estimasi** Tingkat Okupansi | **Hasil** | Per listing: `min((reviews_ltm ÷ 0,5) × max(3, min_nights) ÷ 365, 0,70)`, lalu dirata-rata | **19,91%** *(sensitivitas `rr=0,30`: **27,02%**; `rr=0,72`: **14,93%**)* |
| **K3** | **Estimasi** Pendapatan Tahunan | **Hasil** | Per listing berharga valid (`0 < price ≤ 1.630,54`): `okupansi × 365 × price` (total & rata-rata) | **326.323.098,98 CAD** *(dari 16.676 listing berharga valid)* |
| **K4** | Median Harga per Malam | **Pendorong** | Median `price` valid dari gabungan `price_bins` (lebar bin 20; galat maks 1 bin) | **160,61 CAD/malam** *(median SQL eksak: 160,11)* |
| **K5** | Rata-rata Ketersediaan 365 Hari | **Pendorong** | Rata-rata `availability_365` (hari dibuka untuk sewa dalam 365 hari ke depan) | **191,39 hari/tahun** |
| **K6** | Proporsi Tanpa Nomor Lisensi | **Pendorong** | `listing dengan license kosong ÷ total listing × 100` | **46,36%** (10.222 dari 22.050 listing) |

> **Kenapa target KPI masih tertulis "Target belum ditetapkan"?**
> Tim telah memilih **Opsi B** di `docs/PRD.md` v2.1 bagian 5: mempertahankan K1–K6 saat ini dan mengajukan acuan antarwilayah (**M3**) / benchmark bersumber (**M5**) untuk KPI potret ke asdos. Sesuai `AGENTS.md` aturan 1 & 2, angka target di `meta.json` (`targets`) tetap dibiarkan `null` hingga konfirmasi asdos selesai dan angka target ditetapkan secara eksplisit oleh tim.

---

## 4. Penjelasan Isi Dashboard (Filter Global & Panel V0–V8)

Dashboard menganut gaya **editorial sobar**: latar kertas hangat (`#faf8f3`), panel putih berbingkai tipis tanpa bayangan/gradien, satu keluarga font **IBM Plex Sans** tabular, palet **Okabe-Ito aman buta warna** per tipe kamar, tombol **Lihat data** (tabel aksesibel) di setiap panel, dan baris sumber wajib **`Sumber: Inside Airbnb, Toronto, Sep 2026 (CC BY 4.0), diolah`**.

### Filter Global (Sticky Bar — Tersinkron ke URL)
1. **Tipe kamar**: `Semua`, `Entire home/apt`, `Private room`, `Hotel room`, `Shared room` (dengan titik warna konsisten).
2. **Segmen host**: `Semua`, `1 listing`, `2–3 listing`, `4–9 listing`, `10+ listing`.
3. **Wilayah**: dropdown 140 wilayah Toronto (juga bisa diklik langsung di V2 atau V3).
4. **Rentang tahun ulasan**: `Dari tahun` – `Sampai tahun` (`2010–2026`), khusus memengaruhi V1.
5. **Kejujuran cakupan filter**: setiap panel mencantumkan baris **"Mengikuti filter: ... | Tidak terpengaruh filter: ..."** agar tidak pernah diam-diam mengabaikan filter.

### Daftar 9 Panel Aktif (Must V0–V4 + Should V5–V8)

| Panel | File Kode | Tujuan & Isi Visualisasi | Filter yang Diikuti | Catatan / Interaksi Kunci |
|---|---|---|---|---|
| **V0** | `src/panels/v0Kpi.js` | Lembar ringkas 6 KPI (Hasil K1–K3, Pendorong K4–K6) + pembanding seluruh Toronto | Tipe kamar, Segmen host, Wilayah | K2 & K3 berlabel **Estimasi** + tombol `i` model. Otomatis menyembunyikan angka bila `1 <= n < 5`. |
| **V2** | `src/panels/v2Scatter.js` | **Diagram Pencar Wilayah**: Sumbu X = jumlah listing (skala log), Sumbu Y = metrik terpilih (`K1`, `K4`, `K2 Estimasi`) | Tipe kamar, Segmen host | **Keputusan tim**: mengganti peta koroplet agar fokus pada kuadran prioritas (kanan atas: volume tinggi & nilai di atas median) tanpa perlu hafal geografi Toronto, sekaligus menghemat 818 KB. Klik titik = filter wilayah. *(Catatan: pada filter non-`Entire home/apt`, nilai K1 memang 0% — ganti tab ke K4 atau K2 untuk melihat sebaran.)* |
| **V3** | `src/panels/v3Rank.js` | **Peringkat 15 Wilayah Teratas** menurut metrik yang sinkron dengan V2, lengkap label `n` | Tipe kamar, Segmen host | Klik baris = filter wilayah. Wilayah `n < 5` tidak ditampilkan. |
| **V4** | `src/panels/v4Hosts.js` | **Konsentrasi Host**: dua batang per pita ukuran host (porsi listing vs porsi estimasi pendapatan) | Tipe kamar, Wilayah | Klik pita = filter segmen host. Tanpa nama/ID host; bahasa netral. |
| **V1** | `src/panels/v1Reviews.js` | **Aktivitas Ulasan Bulanan** (proksi permintaan, bukan pemesanan) | Tipe kamar, Segmen host, Rentang tahun | Toggle **Garis waktu** (per tipe kamar) vs **Tumpuk per tahun** (Jan–Des). *Scrubber* pointer + tombol panah keyboard. Lingkaran berongga pada Sep 2026 (parsial s.d. tgl 18) + catatan bias penyintas. |
| **V5** | `src/panels/v5Price.js` | **Distribusi Harga per Malam** menurut tipe kamar (histogram bin 20 + garis median + pita IQR P25–P75) | Tipe kamar, Segmen host, Wilayah | Mengambil `price_bins` langsung dari kubus sehingga konsisten dengan K4. Sumbu tampil sampai 1.000 CAD + catatan jumlah listing ekor hingga `1.630,54`. |
| **V6** | `src/panels/v6Availability.js` | **Sebaran Ketersediaan 365 Hari** per tipe kamar (histogram bin 30 hari) | Tipe kamar, Segmen host | Garis penanda vertikal **90 hari** & **180 hari** + catatan kalender tidak membedakan terpesan vs diblokir. |
| **V7** | `src/panels/v7License.js` | **Status Kelengkapan Nomor Lisensi** (batang bertumpuk 100%) | Tipe kamar, Segmen host | Toggle **Per tipe kamar** vs **Per segmen host**; 4 kategori netral (`Tercantum (STR)`, `Tidak tercantum`, `Dikecualikan (Exempt)`, `Lainnya`). |
| **V8** | `src/panels/v8Treemap.js` | **Komposisi Tipe Kamar & Properti** (treemap, tanpa pie/donat) | Tipe kamar, Segmen host | Warna mengikuti tipe kamar; 10 tipe properti teratas + `"Lainnya"`; `<clipPath>` mencegah teks meluber. |

*(Panel Could **V9, V10, V11** sengaja belum dibangun di UI sesuai aturan lingkup awal, namun data JSON-nya sudah siap di `public/data/` bila tim memutuskan memakainya nanti.)*

---

## 5. Peta Berkas & Pembagian Tanggung Jawab 4 Anggota

| Peran & Nama | File Utama yang Wajib Dipahami | Tugas yang Masih Perlu Diselesaikan Manusia |
|---|---|---|
| **Anggota 1 — Business Analyst & Ketua** *(Noviansyah)* | `docs/PRD.md`, `docs/PROJECT_CONTEXT.md`, `docs/template-evidence.md`, `docs/data-profile-vs-prd.md`, `docs/PROGRESS.md` | 1) Konfirmasi ke asdos untuk **Opsi B C3** (metode M3 antarwilayah / M5 bagi KPI potret) & jawaban A4 #5 (*"Sebagian"*); 2) Salin lisensi dari Data Card Kaggle ke Template A1; 3) Isi Template A–E bersama tim berdasarkan `docs/template-evidence.md`. *(Catatan: revisi `docs/PRD.md` v2.1 & pemilihan Opsi B C3 sudah selesai disinkronkan.)* |
| **Anggota 2 — Data Engineer** *(Laudya)* | `config.json`, `scripts/profile.py`, `scripts/build_data.py`, `scripts/validate.py`, `docs/cleaning-log.md`, `docs/data-dictionary.md`, `docs/DATA_CONTRACT.md` | 1) Tinjau & setujui `config.json` (`PRICE_CAP = 1630.54`, 51 `minimum_nights` kosong → 3) dan `docs/cleaning-log.md`; 2) Siap menjelaskan *OLAP Cube* aditif, aturan privasi *allowlist*, dan uji silang SQLite saat *code walkthrough*. |
| **Anggota 3 — Dashboard Developer** *(Rifa)* | `src/main.js`, `src/state/store.js`, `src/data/*.js`, `src/panels/v0*.js`–`v8*.js` | 1) Uji seluruh panel & kombinasi filter di Chrome & Firefox; 2) Siap menjelaskan alur state filter global, perhitungan KPI di klien, dan integrasi D3 v7 saat *code walkthrough*. |
| **Anggota 4 — UX Designer** *(Nazwa)* | `index.html`, `src/styles/main.css`, `src/utils/palette.js`, `src/components/*.js` | 1) Tinjau tampilan di desktop (1280px+) & tablet (768px), kontras, fokus keyboard (`Tab`/`Enter`/`Panah`/`Esc`), tombol **Lihat data**, dan skor Lighthouse; 2) Tinjau kejelasan teks catatan & anotasi netral. |

---

## 6. Cara Install, Menjalankan, & Alur Branch Git untuk Tim

### A. Menjalankan di Laptop Anggota (Tanpa Perlu Unduh CSV 558 MB!)
Karena seluruh JSON agregat (`public/data/`, 789,7 KB) ikut ter-commit di Git, anggota tim **tidak wajib mengunduh CSV mentah** hanya untuk menjalankan dashboard:

```powershell
# 1. Ambil branch terbaru dari GitHub
git fetch origin
git checkout feat/inside-airbnb-toronto

# 2. Pasang dependensi (hanya d3 dan vite)
npm install

# 3. Jalankan dashboard lokal
npm run dev
```
Buka URL yang muncul di terminal (biasanya `http://localhost:5173/`).

### B. Jika Ingin Membangun Ulang Data dari CSV Asli (Anggota 2)
Letakkan berkas Kaggle di folder lokal `DATA/` (otomatis diabaikan `.gitignore`), lalu jalankan:
```powershell
python scripts/profile.py --input-dir DATA
python scripts/build_data.py --input-dir DATA --config config.json --out public/data
npm run check   # menjalankan scripts/validate.py + vite build
```
*(Python cukup pustaka standar Python 3.10+, tidak perlu `pip install pandas`.)*

### C. Daftar Cek Sebelum Push ke Branch Baru & Merge ke `main`
- [ ] Pastikan `git status` **tidak menampilkan berkas apa pun dari `DATA/` atau `data/raw/`**.
- [ ] Jalankan `npm run check` dan pastikan keluar `LULUS SEMUA PEMERIKSAAN` serta `vite build` sukses.
- [ ] Pastikan `git log -1 --format=fuller` hanya memuat nama/email anggota tim (tanpa `Co-Authored-By` model AI).
- [ ] Buat Pull Request dari branch baru ke `main` agar ditinjau minimal satu anggota lain sebelum merge.

---

## 7. Bekal Tanya Jawab (*Code Walkthrough*) dengan Dosen / Asdos

| Pertanyaan yang Sering Muncul | Jawaban Jujur & Kuat Berbasis Data |
|---|---|
| *"Kenapa data 558 MB bisa langsung jalan cepat di browser tanpa backend?"* | Karena pipeline Python (`scripts/build_data.py`) mengagregasi seluruh baris (tanpa sampling) menjadi 11 file JSON *OLAP cube* berukuran total **789,7 KB**. Yang disimpan adalah `SUM` dan `COUNT` (ukuran aditif), sehingga filter di browser cukup menjumlahkan ratusan baris (< 1 ms) lalu membagi `SUM / COUNT` dengan akurasi 100% terverifikasi terhadap uji silang SQLite. |
| *"Di berkas Kaggle ada nama host & komentar ulasan, bukankah melanggar privasi A4 #5?"* | Benar, di berkas mentah ada 13 kolom sensitif di `listings.csv` dan 3 di `reviews.csv` (sehingga di template A4 #5 kami jujur menjawab *Sebagian*). Penanganannya: pipeline memakai *allowlist* eksplisit sehingga kolom sensitif tidak pernah dibaca/diekspor, CSV mentah masuk `.gitignore`, `validate.py` mengaudit 0 kolom terlarang & 0 nomor STR mentah, serta sel agregat `n < 5` disembunyikan di UI. |
| *"Kenapa 46,36% listing tidak mencantumkan nomor lisensi — apakah itu berarti ilegal?"* | **Tidak.** Kami menyebutnya *"tidak tercantum nomor lisensi"* sebagai indikator kelengkapan data, bukan penilaian hukum. Di profil data, **61,1% listing (13.445 unit)** memiliki `minimum_nights >= 28` malam (kategori sewa jangka menengah/panjang) yang aturannya berbeda dengan sewa jangka pendek. |
| *"Kenapa K2 & K3 berlabel Estimasi?"* | Karena Inside Airbnb tidak punya akses ke data pemesanan/transaksi asli Airbnb. K2 dan K3 dihitung memakai model asumsi Inside Airbnb (`REVIEW_RATE = 0,5`, `DEFAULT_STAY = 3`, `OCC_CAP = 0,70`) yang parameternya transparan di `config.json`, dilengkapi tombol `i` penjelas model dan rentang sensitivitas (`rr = 0,30` sampai `0,72`). |
| *"Kenapa tren ulasan di V1 tahun-tahun lama tampak jauh lebih rendah?"* | Karena dataset adalah potret listing yang masih aktif pada Sep 2026 (**bias penyintas / survivorship bias**). Listing lama yang sudah tutup tidak tercatat lagi di snapshot ini, dan catatan tersebut ditampilkan langsung di panel V1. |
| *"Kenapa tidak pakai peta Toronto untuk V2?"* | Di template tugas, peta bersifat opsional. Tim memilih **Diagram Pencar Wilayah (Volume vs Metrik)** agar audiens yang tidak hafal geografi 140 wilayah Toronto bisa langsung membaca kuadran prioritas (volume tinggi & nilai tinggi) tanpa bias ukuran luas wilayah, sekaligus memangkas ukuran data lebih dari 50%. |

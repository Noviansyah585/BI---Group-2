# Dashboard BI Pembatalan Booking Hotel (2015–2017)

Panduan lengkap instalasi, alur data, struktur proyek, dan penjelasan isi dashboard untuk seluruh anggota tim (Tugas Besar Business Intelligence — Kelas B).

---

## 1. Ringkasan Proyek

Proyek ini adalah **dashboard analitik statis berbasis web** menggunakan **Vite + JavaScript murni (ES Modules) + D3.js v7 (`d3`, `d3-sankey`)** tanpa React, tanpa Tailwind, tanpa CDN eksternal, dan tanpa server backend.

- **Dataset**: *Hotel Booking Demand* (Antonio, Almeida & Nunes, 2019; dibagikan via Kaggle oleh `jessemostipak`).
- **Objek & Periode**: Analisis **historis** atas **119.390 reservasi** pada dua hotel di Portugal (**City Hotel** di Lisbon dan **Resort Hotel** di Algarve) untuk tanggal kedatangan **Juli 2015 – Agustus 2017** (26 bulan).
- **Tujuan Bisnis**: Membantu *Revenue Manager* dan *Manajer Reservasi* memahami pola pembatalan booking, peran *lead time*, ketergantungan segmen/saluran, pola musiman, serta dampaknya terhadap pendapatan terealisasi dan pendapatan hilang.

---

## 2. Cara Install & Menjalankan (Untuk Anggota Tim)

### Prasyarat di Komputer
1. **Node.js versi 18+** (otomatis membawa `npm`). Cek di terminal:
   ```powershell
   node -v
   npm -v
   ```
2. **Python 3.10+** (hanya menggunakan pustaka standar Python — **tidak perlu `pip install pandas`**). Cek di terminal:
   ```powershell
   python --version
   ```
   *(Catatan untuk pengguna Laragon di Windows: jika `python` belum ada di PATH, skrip validasi otomatis mendeteksi `C:\laragon\bin\python\python-3.13\python.exe`, atau bisa set `$env:PYTHON="C:\path\ke\python.exe"`.)*

### Langkah Menjalankan dari Awal

Buka terminal (PowerShell / VS Code Terminal) di folder root proyek, lalu jalankan berurutan:

```powershell
# 1. Pasang dependensi proyek (vite, d3, d3-sankey)
npm install

# 2. (Opsional — hanya bila ingin membangun ulang JSON dari CSV asli)
python scripts/build_data.py --input DATA/hotel_bookings.csv --population-size 119390 --out public/data

# 3. Validasi kontrak data + uji build produksi
npm run check

# 4. Jalankan server lokal untuk melihat dashboard
npm run dev
```

Setelah `npm run dev` berjalan, buka alamat yang muncul di terminal (biasanya **`http://localhost:5173/`**) menggunakan Chrome atau Firefox.

### Daftar Perintah Penting Lainnya

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan dashboard lokal dengan *hot reload* saat mengedit kode |
| `npm run validate` | Memeriksa kontrak & invarian `public/data/*.json` via `scripts/validate_contract.py` |
| `npm run build` | Mem-bundle aplikasi statis siap deploy ke folder `dist/` |
| `npm run check` | Menjalankan `validate` lalu `build` sekaligus (wajib lulus sebelum presentasi/push) |
| `npm run preview` | Membuka hasil build produksi di `dist/` secara lokal |
| `python scripts/make_mock_data.py` | (Opsional) Mengembalikan `public/data/` ke data contoh (mock) jika ingin menguji banner `"DATA CONTOH (MOCK)"` |

---

## 3. Alur Data & Struktur Folder

Browser **tidak pernah memuat file CSV mentah 16,9 MB** secara langsung. Seluruh data diproses lebih dulu oleh Python menjadi 3 berkas JSON agregat kecil (**252,7 KB** total — jauh di bawah batas 10 MB):

```text
DATA/hotel_bookings.csv (119.390 baris, 16,9 MB)
        │
        ▼  python scripts/build_data.py
public/data/
  ├── meta.json           (metadata, periode, status mock/sampel, catatan cleaning)
  ├── cube.json           (667 baris agregat: hotel × year × month × segment × channel)
  └── leadtime_bins.json  (684 baris histogram lead time per bin 30 hari)
        │
        ▼  dibaca oleh src/main.js & src/state/store.js
Dashboard D3.js v7 (V0, V1, V2, V3, V4, V5, V6, V7, V11)
```

### Peta File Proyek (Memudahkan Pembagian Kerja Tim)

| Folder / File | Isi & Pemilik Utama |
|---|---|
| `docs/PRD.md`, `docs/WORKFLOW.md` | Dokumen kebutuhan bisnis, KPI, & alur kerja (rujukan utama — **Anggota 1 / BA**) |
| `docs/DATA_CONTRACT.md` | Spesifikasi struktur & invarian 3 file JSON di `public/data/` |
| `docs/cleaning-log.md` | Catatan jumlah baris terdampak aturan pembersihan data (**Anggota 2 / Data Engineer**) |
| `docs/ASSUMPTIONS.md` | Daftar asumsi teknis, audit skill, dan keputusan desain |
| `scripts/build_data.py` | Pipeline pembersihan & agregasi CSV asli → `public/data/*.json` (**Anggota 2**) |
| `scripts/validate_contract.py` | Validator otomatis tipe data, non-negatif, & invarian kontrak (**Anggota 2**) |
| `scripts/make_mock_data.py` | Generator data contoh sintetis (tahap pengembangan Prompt 1) |
| `src/state/store.js` | Pusat state filter global & rumus 6 KPI (**Anggota 3 / Developer**) |
| `src/panels/v0*.js` – `v11*.js` | Komponen visualisasi D3.js per panel (**Anggota 3**) |
| `src/styles/main.css`, `src/utils/palette.js` | Tipografi (IBM Plex Sans self-hosted), tata letak responsif, & palet aman buta warna (**Anggota 4 / UX**) |
| `.agents/skills/` | Skill agen (`impeccable` & `d3-viz`) yang sudah diaudit keamanannya |

---

## 4. Penjelasan Isi Dashboard

### A. Header, Navigasi Cepat, & Filter Global
- **Header (Masthead)**: Menampilkan judul, konteks analisis historis 2015–2017, chip periode & jumlah baris yang dipakai dari `meta.json`, serta tautan lompat cepat ke tiap bagian (`KPI`, `Tren & Segmen`, `Lead Time & Alur`, `Pendapatan`, `Musiman`).
- **Filter Global (Sticky Bar)**:
  - **Hotel**: tombol satu-klik `Semua`, `City`, `Resort` (dengan titik warna konsisten).
  - **Tahun kedatangan**: tombol satu-klik `Semua`, `2015`, `2016`, `2017`.
  - **Segmen pasar**: dropdown berisi seluruh 8 segmen.
  - **Chip filter aktif & meter porsi**: tiap filter aktif muncul sebagai chip bertanda `×` (bisa dihapus satuan), disertai jumlah booking terfilter dan persentasenya terhadap total data.
  - **Konsistensi**: seluruh panel membaca satu *store* (`src/state/store.js`) yang sama sehingga angka antarpanel selalu 100% sinkron.
  - **Uji tampilan kosong (*empty state*)**: pilih **Resort** + segmen **Aviation** (0 booking di data asli) untuk melihat bagaimana seluruh panel menangani kondisi tanpa data dengan tombol **Reset filter**.

---

### B. V0 — Enam Kartu KPI (Ringkasan Kinerja)

Dikelompokkan menjadi dua blok besar sesuai teori BI (*Outcome* vs *Driver*):

#### 1. Indikator Hasil (*Outcome*)
1. **Cancellation Rate (%)**
   - *Rumus*: `sum(canceled) / sum(bookings)`
   - *Arti*: Persentase reservasi yang berujung batal (mencakup *Canceled* maupun *No-Show*). Pada data penuh: **37,0%** (44.224 dari 119.390 booking).
2. **Pendapatan Hilang**
   - *Rumus*: `sum(rev_lost) × scale`, di mana nilai booking = `adr × (stays_in_weekend_nights + stays_in_week_nights)` untuk `is_canceled = 1` dan `0 < adr ≤ 1000`.
   - *Satuan*: **satuan mata uang dataset** (mata uang tidak disebutkan oleh sumber).
   - *Arti*: Estimasi nilai kamar yang hilang akibat pembatalan beserta porsinya terhadap total potensi pendapatan.
3. **Realized Revenue**
   - *Rumus*: sama seperti di atas, khusus untuk status akhir `Check-Out`.
   - *Arti*: Pendapatan kamar yang benar-benar terealisasi dari tamu yang menginap.

#### 2. Indikator Pendorong (*Driver*)
4. **Rata-rata Lead Time (hari)**
   - *Rumus*: `sum(lead_sum_all) / sum(bookings)`, disertai pemecahan rata-rata untuk booking **Batal** vs **Tidak Batal**.
   - *Arti*: Jarak hari antara tanggal pemesanan dan tanggal kedatangan. Menunjukkan bahwa reservasi yang dipesan jauh hari cenderung memiliki tingkat pembatalan lebih tinggi.
5. **Average Daily Rate / ADR**
   - *Rumus*: `sum(adr_sum_co) / sum(adr_n_co)` (khusus `Check-Out` dengan `0 < adr ≤ 1000`).
   - *Arti*: Rata-rata tarif kamar per malam yang terealisasi (dalam satuan mata uang dataset / malam).
6. **Lead Time Panjang (> 90 hari)**
   - *Rumus*: `sum(lead_long) / sum(bookings)`
   - *Arti*: Proporsi booking yang dipesan lebih dari 90 hari sebelum kedatangan.

*(Catatan: selama `meta.targets` masih `null`, kartu menampilkan `"Baseline/target belum ditetapkan"` agar tidak mengarang angka target.)*

---

### C. Panel Visualisasi (V1 – V7 & V11)

| Kode | Nama Panel | Apa yang Ditampilkan | Cara Interaksi & Kegunaan Bisnis |
|---|---|---|---|
| **V1** | **Tren Cancellation Rate Bulanan** | Grafik garis tingkat pembatalan per bulan (`ym`) dipisah per hotel (`City Hotel` biru, `Resort Hotel` merah anggur). | Toggle **Tumpuk tahun** untuk membandingkan bulan kalender yang sama lintas tahun (2015 vs 2016 vs 2017). Titik **berongga** menandai **sampel kecil (< 30 booking)** agar tidak salah tarik kesimpulan. Hover/fokus menampilkan crosshair & detail angka. |
| **V2** | **Cancellation Rate per Segmen Pasar / Saluran** | Grafik batang horizontal urut menurun lengkap dengan label jumlah booking (`n=...`) di sebelah kanan tiap batang. | Toggle antara **Segmen pasar** dan **Saluran distribusi**. **Klik batang segmen** untuk memfilter seluruh dashboard ke segmen tersebut (klik lagi untuk reset). |
| **V3** | **Sebaran Lead Time: Batal vs Tidak Batal** | Histogram kelompok per bin 30 hari (`0..360+`) yang dinormalkan per kelompok (masing-masing total 100%), dilengkapi garis batas & arsiran **zona > 90 hari**. | Membandingkan bentuk distribusi lead time tamu batal (oranye) vs tidak batal (hijau) secara adil meski jumlah keduanya berbeda. |
| **V5** | **Alur Status Akhir Booking (Sankey)** | Diagram aliran `Total Booking → Hotel → Status Akhir (Check-Out, Canceled tanpa No-Show, No-Show)`. | Hover/fokus pada simpul atau jalur untuk **menyorot aliran yang terhubung**. Memisahkan *Canceled* biasa (43.017) dari *No-Show* (1.207) yang digabung dalam `is_canceled = 1`. |
| **V6** | **Realized Revenue vs Pendapatan Hilang** | Grafik pendapatan bulanan (`ym`) antara yang terealisasi dan yang hilang akibat pembatalan. | Toggle **Area bertumpuk** (melihat total potensi) vs **Dua garis** (membandingkan jarak keduanya). Crosshair menampilkan dua titik sekaligus. Mencantumkan catatan cakupan parsial 2015 (Jul–Des) dan 2017 (Jan–Agu). |
| **V4** | **Heatmap Musiman Cancellation Rate** | Matriks tahun × bulan (Jan–Des) untuk masing-masing hotel dengan skala warna sekuensial aman buta warna (`YlOrBr`). | Sel berpola **arsiran abu-abu** menandakan tidak ada data pada bulan tersebut (Jan–Jun 2015 & Sep–Des 2017). **Klik sel** untuk langsung memfilter dashboard ke kombinasi Hotel & Tahun tersebut. |
| **V7** | **Volume Booking & ADR per Bulan Kalender** | Grafik kombinasi batang (rata-rata volume booking) + garis (ADR rata-rata) sepanjang Jan–Des. | Volume dinormalkan dengan membagi total booking terhadap **jumlah tahun aktif** di bulan itu (karena Jul–Agu punya 3 tahun data sedangkan bulan lain 2 tahun). Menunjukkan puncak musiman volume & ADR secara deskriptif tanpa klaim harga optimal. |
| **V11** | **Treemap Porsi Booking & Risiko per Segmen** | Layout 70/30: kiri treemap segmen utama (`porsi ≥ 2%`), kanan daftar lengkap 8 segmen (termasuk `Complementary`, `Aviation`, `Undefined`). | Luas kotak = volume booking; warna = Cancellation Rate (dikunci `0%–70%+` agar outlier mikro tidak memudarkan warna). Hover/klik pada kotak maupun daftar kanan tersinkronisasi dan langsung memfilter segmen. |

> **Fitur Aksesibilitas di Semua Panel**: Setiap grafik memiliki tombol **Lihat data** (membuka tabel angka persis di bawah grafik), navigasi keyboard (`Tab`, `Enter`, `Space`, `Esc`), teks alternatif SVG (`role="img"`, `<title>`), dukungan `prefers-reduced-motion`, dan palet **aman buta warna** (Okabe-Ito + Paul Tol Wine + ColorBrewer `YlOrBr`).

---

## 5. Aturan Pembersihan Data & Hal Penting Saat Presentasi

Semua rincian tercatat di [docs/cleaning-log.md](file:///c:/Users/ASUS/Downloads/TUBES%20BI/docs/cleaning-log.md):
- **0 baris dibuang** dari 119.390 baris asli.
- **Baris duplikat penuh (31.994 baris)** tidak dihapus karena dataset tidak memiliki ID booking unik (bisa berupa beberapa kamar/reservasi identik dari grup yang sama).
- **Nilai `adr` tidak wajar**: 1 baris `adr < 0` (-6,38), 1 baris `adr > 1000` (5.400), dan 1.959 baris `adr = 0` diberi nilai booking `0` dan dikeluarkan dari pembilang/penyebut rata-rata ADR.
- **Booking nol malam (715 baris)** & **tanpa tamu (180 baris)** tetap dihitung sebagai reservasi dengan nilai uang `0`.
- **Verifikasi angka penuh**: Total `119.390` | Check-Out `75.166` | Canceled `44.224` (`43.017` Canceled + `1.207` No-Show) | Cancellation Rate `37,04%`.

### Keterbatasan yang Wajib Dijelaskan ke Dosen/Asdos
1. **Bersifat historis (2015–2017)** pada dua hotel di Portugal — tidak mewakili kondisi hotel saat ini dan tidak digeneralisasi ke hotel lain.
2. **Pola dalam data, bukan sebab-akibat** — dashboard menunjukkan asosiasi/pola (misalnya lead time panjang berasosiasi dengan pembatalan lebih tinggi), bukan bukti kausal.
3. **Mata uang tidak dinyatakan** di sumber sehingga semua nilai uang ditulis dalam **satuan mata uang dataset**.
4. **Lisensi dataset** perlu dilengkapi di footer [index.html](file:///c:/Users/ASUS/Downloads/TUBES%20BI/index.html) dari halaman Data Card Kaggle resmi.

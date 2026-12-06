# ASSUMPTIONS.md

Dokumen ini mencatat seluruh asumsi, keputusan teknis, serta hasil pemeriksaan keamanan skill selama tahap Prompt 1 (pembangunan dashboard terhadap kontrak data memakai data contoh / mock).

## 1. Pemasangan dan Audit Keamanan Skill

- **Skill yang dipasang** ke `.agents/skills/`: `impeccable` (commit `2c8eadfe116fd49e53ac8bc7e0b90495758335e5`, lisensi Apache-2.0) dan `d3-viz` (commit `e198c87d03f1c9811acbff681886fac24baee53d`, tidak ada file `LICENSE` di repo sumber). Skill opsional `ui-ux-pro-max` tidak dipasang sesuai aturan Prompt 1 ("Jangan memasang skill lain").
- **Temuan keamanan pada `impeccable`**: skrip peluncur `scripts/impeccable` dan `scripts/impeccable.cmd` pada repo hulu memiliki mekanisme fallback untuk mengunduh biner eksternal (`impeccable-windows-x64.exe`) dari GitHub Releases ke `%USERPROFILE%\.impeccable\bin\` (di luar repo) lalu menjalankannya. Mengikuti aturan keamanan di `SKILLS.md` dan `ANTIGRAVITY_PROMPT.md`, folder `scripts/` tidak disalin maupun dieksekusi; hanya `SKILL.md`, `reference/`, dan `agents/` (panduan teks murni) yang dipasang ke `.agents/skills/impeccable/` dan diterapkan langsung pada proses desain, kritik, dan audit.
- **Temuan keamanan pada `d3-viz`**: tidak mengandung skrip eksekusi, tidak melakukan panggilan jaringan, dan tidak mengakses berkas di luar repo. Namun berkas `LICENSE` tidak tersedia di repo sumber — tim perlu mengonfirmasi apakah penggunaan panduan ini diizinkan untuk laporan/lampiran.

## 2. Repositori Git dan Lokasi Berkas Awal

- Pengguna meminta pengerjaan difokuskan pada pengembangan aplikasi terlebih dahulu sebelum inisialisasi repositori Git/GitHub, sehingga `git init` dan commit per panel ditunda sampai tim siap membuat repo.
- `docs/PRD.md`, `docs/WORKFLOW.md`, `skills/SKILLS.md`, dan `DATA/hotel_bookings.csv` dibiarkan utuh tanpa diubah.

## 3. Data Contoh (Mock) dan Validator Kontrak

- `scripts/make_mock_data.py` menggunakan pustaka standar Python saja (`random.Random(seed=2026)`) agar dapat dijalankan tanpa dependensi eksternal tambahan.
- Data mock meniru struktur data asli: 2 hotel (`City Hotel`, `Resort Hotel`), 26 bulan (`2015-07` sampai `2017-08`), 8 segmen pasar, 5 saluran distribusi, serta sebagian kombinasi sengaja kosong (misalnya `Resort Hotel × Aviation`, sebagian bulan pada `Undefined` dan `Complementary`) agar keadaan kosong dan titik sampel kecil (`bookings < 30`) pada V1 dapat diuji secara nyata.
- `scripts/run_validate.mjs` mencari Python 3 secara berurutan dari `$env:PYTHON`, `python3`, `python`, lalu jalur instalasi lokal `C:\laragon\bin\python\python-3.13\python.exe` agar perintah `npm run check` berjalan mulus pada mesin ini maupun mesin anggota tim lain.

## 4. Perhitungan KPI dan Konsistensi Antarpanel

- Seluruh angka di UI berasal murni dari `public/data/{meta,cube,leadtime_bins}.json` melalui satu store filter global (`src/state/store.js`).
- Nilai rasio dan rata-rata (Cancellation Rate, Rata-rata Lead Time, ADR, Proporsi Lead Time > 90 hari) **tidak** dikalikan `meta.scale`; nilai jumlah (booking, status Sankey, Pendapatan Hilang, Realized Revenue) **dikalikan** `meta.scale`.
- Pada V1, deteksi titik sampel kecil (`bookings < 30`) dievaluasi terhadap jumlah observasi mentah (`bookings` sebelum dikalikan `meta.scale`) agar tetap mencerminkan ukuran sampel statistik sebenarnya saat `meta.sampled = true`.
- Pada V2 mode Segmen Pasar, data yang ditampilkan mengikuti filter global saat ini sehingga angka total pada tabel "Lihat data" V2 selalu 100% konsisten dengan V0 dan panel lain; klik pada batang segmen yang sedang aktif akan mereset filter segmen ke `Semua`.
- Pada V3, `leadtime_bins.json` dikelompokkan per bin 30 hari (`0..360+`) dan dinormalkan masing-masing terhadap total kelompok Batal dan Tidak Batal (100% per kelompok), dengan garis penanda 90 hari jatuh tepat pada batas antara bin `60–89` dan `90–119`.
- Karena `meta.targets.<kpi>` bernilai `null`, setiap kartu KPI menampilkan `"Baseline/target belum ditetapkan"` tanpa mengarang angka target.

## 5. Palet Warna, Tata Letak, dan Aksesibilitas

- Palet memakai kombinasi aman buta warna berbasis Okabe-Ito + Paul Tol Wine agar peran hotel (`City Hotel` `#0072B2`, `Resort Hotel` `#882255`) tidak tertukar dengan status/hasil (`Check-Out` / `Realized Revenue` `#009E73`, `Canceled` / `Pendapatan Hilang` `#D55E00`, `No-Show` `#E69F00`).
- Skala sekuensial V4 dan V11 memakai ColorBrewer `YlOrBr` dengan pemilihan warna teks otomatis berdasarkan luminansi relatif (WCAG AA).
- Pengujian otomatis lintas-panel sudah memverifikasi seluruh 108 kombinasi filter (`hotel × year × segment`) dengan 0 ketidakcocokan, termasuk 4 kombinasi kosong dan 236 titik sampel kecil. Pemeriksaan visual otomatis via Chrome DevTools belum dapat dijalankan karena Chrome remote debugging (`DevToolsActivePort`) tidak aktif di komputer pengguna; disarankan pengguna menjalankan `npm run dev` dan memeriksa tampilan akhir secara langsung di Chrome dan Firefox.

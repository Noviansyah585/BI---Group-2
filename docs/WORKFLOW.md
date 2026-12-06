# WORKFLOW.md: alur pengerjaan Dashboard BI Hotel

Rujukan utama tetap `docs/PRD.md`. Dokumen ini menjawab "mulai dari mana dan dikerjakan urutan apa".

## Jawaban singkat

Langkah pertama **bukan** membersihkan data, dan bukan membuat grafik. Urutannya: setup repo, lalu **memprofilkan data**, lalu menetapkan aturan cleaning, lalu menulis pipeline yang membersihkan dan mengagregasi, baru membangun dashboard. Cleaning harus setelah profiling karena aturannya bergantung pada temuan di data (kolom kosong, duplikat, nilai ekstrem). Cleaning dilakukan lewat skrip Python yang bisa dijalankan ulang, bukan dengan mengedit CSV secara manual, supaya hasilnya bisa dibuktikan dan diulang oleh anggota lain.

## Soal memakai 250 baris

Syarat template adalah "minimal sekitar 200 baris dan 5 kolom per data", jadi 250 baris memenuhi bunyi syaratnya. Namun **tidak disarankan** memotong data menjadi 250 baris, karena KPI di PRD jadi tidak bisa dipercaya. Simulasi 500 kali pengambilan acak 250 baris dari file ini menunjukkan: Cancellation Rate keseluruhan yang aslinya 37,0% bisa terbaca 32,4% sampai 42,0%; dari 52 kombinasi hotel dan bulan (grafik tren V1), rata-rata 27,8 kombinasi hanya berisi kurang dari 5 baris dan 1,5 kombinasi kosong; segmen kecil seperti Aviation (237 baris) hampir pasti hilang. Akibatnya tren bulanan, perbandingan bulan yang sama antartahun, dan baseline untuk C3 menjadi noise. Ukuran juga bukan masalah: browser tidak memuat data mentah, hanya JSON agregat yang kecil, sehingga batas 10 MB tetap aman dengan seluruh 119.390 baris. Di A2 tulis jumlah baris yang benar-benar dipakai.

Bila tim tetap ingin file kecil, buat `data/sample/hotels_sample_250.csv` (acak berstrata per hotel dan bulan) **hanya untuk uji coba cepat saat pengembangan**, diberi label "bukan untuk analisis". Bila asdos secara eksplisit mewajibkan 250 baris, konfirmasikan dulu, dan sebutkan keterbatasan statistiknya di A6.

## Prinsip kerja

PRD adalah sumber kebenaran. Data dulu, baru visual. Setiap angka di dashboard berasal dari JSON hasil pipeline, tidak ditulis tangan. Satu pekerjaan sama dengan satu issue sama dengan satu pull request. Keputusan cleaning dicatat, bukan disimpan di kepala.

## Gambaran tahap

| Tahap | Isi | Pemilik utama | Bisa paralel dengan |
|---|---|---|---|
| 0 | Setup repo dan skill agen | Semua, Anggota 1 memimpin | n/a |
| 1 | Memahami dan memprofilkan data | Anggota 2 | Tahap 4 |
| 2 | Aturan cleaning dan kamus data | Anggota 2 dan 1 | Tahap 4 |
| 3 | Pipeline data dan validasi | Anggota 2 | Tahap 4 dan 5 (scaffold) |
| 4 | Desain tata letak dan palet | Anggota 4 | Tahap 1 sampai 3 |
| 5 | Pengembangan dashboard | Anggota 3 | Tahap 3 (setelah JSON pertama ada) |
| 6 | Integrasi dan pengujian | Semua | n/a |
| 7 | Rilis dan dokumentasi | Anggota 1 dan 3 | n/a |

## Tahap 0: Setup (semua)

Buat repo GitHub dan struktur `data/raw/`, `data/sample/`, `scripts/`, `public/data/`, `src/`, `docs/`, `.agents/skills/`. Taruh `PRD.md` di `docs/` dan `SKILLS.md` di root. Salin CSV ke `data/raw/hotels.csv` (16,9 MB, di bawah batas GitHub; boleh di-commit). Buat `AGENTS.md` yang menyuruh agen membaca PRD dan tidak mengubah angka KPI. Pasang skill lewat Antigravity memakai prompt di `SKILLS.md`. Aktifkan proteksi cabang `main` dan buat satu issue per panel (V0 sampai V11) dengan label Must, Should, Could. **Selesai bila** repo bisa di-clone anggota lain dan folder `.agents/skills/` berisi skill dengan `SKILL.md` terdeteksi.

## Tahap 1: Memahami dan memprofilkan data (Anggota 2; Anggota 1 mengisi template)

Tujuannya mengetahui isi data sebelum mengubah apa pun. Tulis `scripts/profile.py` yang mencetak: bentuk tabel, tipe kolom, jumlah kosong per kolom, rentang tanggal kedatangan, nilai unik kolom kategori, jumlah baris duplikat, dan ringkasan statistik kolom angka (`lead_time`, `adr`, malam menginap, tamu). Simpan hasilnya di `docs/data-profile.md`. Hasil profil awal sudah ada di PRD bagian 4 dan 10 dan bisa dipakai sebagai pembanding: 119.390 baris, 32 kolom, 26 bulan, 31.994 baris duplikat, kolom `company` kosong 94,3%.

Pada tahap ini Anggota 1 mengisi A1 sampai A6 di template dari hasil profil, dan **mencatat lisensi dari Data Card Kaggle** (README sumber tidak menyebutnya). Tanyakan juga ke asdos soal syarat tiga tabel karena file ini satu tabel. **Selesai bila** `docs/data-profile.md` ada dan A1 sampai A6 terisi.

## Tahap 2: Aturan cleaning dan kamus data (Anggota 2 dan 1)

Buat `docs/cleaning-log.md` dengan satu baris per aturan: kolom, temuan, keputusan, alasan, dan dampak (jumlah baris atau nilai yang terpengaruh). Titik awalnya adalah tabel di PRD bagian 10: `company` dan `agent` tidak dipakai sebagai dimensi, `country` kosong menjadi "Tidak diketahui", `children` kosong menjadi 0, duplikat tidak dihapus buta karena tidak ada ID booking, nilai `adr` negatif dan satu nilai 5.400 dikeluarkan dari KPI uang dan ADR, booking nol malam tetap dihitung dengan nilai uang 0. Buat juga `docs/data-dictionary.md` berisi nama kolom, arti, tipe, dan kolom turunan (misalnya tanggal kedatangan, jumlah malam, nilai booking, kelompok lead time). Aturan diajukan lewat pull request dan disetujui dua anggota. **Selesai bila** setiap aturan punya alasan tertulis dan sudah disetujui.

## Tahap 3: Pipeline data (Anggota 2)

Tulis `scripts/build_data.py` dengan urutan baca CSV, terapkan aturan cleaning sambil mencetak jumlah baris sebelum dan sesudah, buat kolom turunan, hitung agregat, tulis JSON ke `public/data/`, dan tulis metadata (`generated_at`, jumlah baris sumber, ringkasan aturan). Berkas yang dihasilkan sesuai PRD bagian 7: `kpi_summary.json`, `monthly_by_hotel.json`, `segment_summary.json`, `leadtime_bins.json`, `status_flow.json`, `monthly_revenue.json`, dan berkas Should/Could bila dikerjakan. Contoh bentuk satu baris di `monthly_by_hotel.json`:

```json
{ "hotel": "City Hotel", "ym": "2015-07", "bookings": 0, "canceled": 0, "rate": 0.0 }
```

(angka diisi pipeline, contoh di atas hanya bentuk). Tulis juga `scripts/validate.py` yang menghitung ulang KPI dengan cara terpisah dan membandingkannya dengan JSON. Titik acuan uji bila tidak ada baris yang dibuang: total 119.390 booking, 44.224 booking `is_canceled = 1` (43.017 Canceled ditambah 1.207 No-Show), Cancellation Rate 37,04%. Validasi juga memeriksa bahwa jumlah per segmen sama dengan total dan total ukuran JSON di bawah 10 MB (target 2 MB). **Selesai bila** `python scripts/build_data.py && python scripts/validate.py` berjalan tanpa kesalahan dan semua cek lulus.

## Tahap 4: Desain (Anggota 4, paralel dengan tahap 1 sampai 3)

Buat sketsa tata letak satu halaman (misalnya di `docs/wireframe.md` atau tautan Figma): baris atas berisi enam kartu KPI dan filter, lalu V1 (tren) dengan V2 (segmen), lalu V3 (lead time) dengan V5 (alur status), lalu V6 (pendapatan). Tetapkan palet aman buta warna dengan warna konsisten per hotel, tipografi, keadaan kosong dan memuat, dan teks anotasi (termasuk catatan anomali Non Refund). Skill `impeccable` (`shape`, `critique`) dan `ui-ux-pro-max` membantu di sini. **Selesai bila** tata letak dan palet disetujui tim.

## Tahap 5: Pengembangan dashboard (Anggota 3)

Mulai dengan kerangka: `npm create vite@latest hotel-dashboard -- --template vanilla`, lalu `npm install d3@7`. Siapkan struktur `src/` (komponen per panel), pemuat data, penyimpan state filter bersama, modul skala warna, dan pembantu tooltip. Setelah JSON pertama dari tahap 3 tersedia, kerjakan panel berurutan: kartu KPI (V0), V1, V2, V3, V5, V6, lalu sambungkan filter global (hotel, tahun, segmen). Panel Should (V4, V7, V11) dan Could dikerjakan hanya bila Must selesai. Setiap panel punya satu pull request dengan daftar periksa: angka cocok dengan `validate.py`, ada judul, satuan, dan keterangan sumber, tooltip dapat dioperasikan dengan keyboard, dan warna aman buta warna. **Selesai bila** semua panel Must berfungsi dan bereaksi pada filter yang sama.

## Tahap 6: Integrasi dan pengujian (semua)

Cocokkan enam KPI di dashboard dengan hasil `validate.py` untuk berbagai kombinasi filter. Periksa konsistensi angka antarpanel, aksesibilitas (kontras, keyboard, teks alternatif), performa dengan Lighthouse, dan tampilan di Chrome dan Firefox. Jalankan `/impeccable audit` dan `/impeccable critique`, lalu tinjau teks dan anotasi. **Selesai bila** daftar kriteria penerimaan di PRD bagian 14 terpenuhi.

## Tahap 7: Rilis dan dokumentasi (Anggota 1 dan 3)

Atur GitHub Pages lewat GitHub Actions (set `base` di konfigurasi Vite sesuai nama repo). Lengkapi `README.md` (tujuan, cara menjalankan pipeline, cara menjalankan dashboard, sumber data dan lisensi, keterbatasan), perbarui dokumen template, dan simpan tautan dashboard. **Selesai bila** halaman publik terbuka dan README memungkinkan orang lain menjalankan ulang seluruh alur.

## Prompt contoh untuk Antigravity (per tahap)

Tahap 1: "Baca `docs/PRD.md`. Tulis `scripts/profile.py` yang membaca `data/raw/hotels.csv` dan mencetak profil data sesuai tahap 1 di `WORKFLOW.md`. Jangan mengubah file data."

Tahap 3: "Tulis `scripts/build_data.py` dan `scripts/validate.py` sesuai tahap 3 dan aturan di `docs/cleaning-log.md`. Jangan menulis angka KPI secara manual. Setelah selesai, jalankan keduanya dan tampilkan hasil validasi."

Tahap 5: "Gunakan skill `d3-viz`. Bangun panel V1 sesuai PRD bagian 7 dengan data dari `public/data/monthly_by_hotel.json`. Ikuti palet di `docs/wireframe.md`."

# WORKFLOW.md: alur pengerjaan Dashboard BI Inside Airbnb Toronto

Rujukan utama `docs/PRD.md`. Dokumen ini menjawab "mulai dari mana dan urutannya".

## Jawaban singkat

Mulai dari **profiling data**, bukan cleaning dan bukan grafik, karena isi berkas Kaggle belum pernah diperiksa dan PRD berisi asumsi yang harus dikonfirmasi. Setelah itu aturan cleaning, lalu dashboard dengan data contoh, lalu pipeline nyata, lalu sambung. Dashboard dengan data contoh boleh dikerjakan paralel dengan pipeline karena keduanya terikat pada kontrak data yang sama.

## Prinsip

PRD sumber kebenaran. Setiap angka dari JSON hasil pipeline. Tidak ada sampling: pipeline mengagregasi semua baris. CSV mentah tidak pernah di-commit. Kolom berisi nama dan teks bebas tidak pernah dibaca ke luaran. Satu pekerjaan, satu issue, satu pull request. Keputusan cleaning dicatat.

## Tahap

**Tahap 0, setup (semua).** Buat repo, struktur `data/raw/`, `scripts/`, `public/data/`, `src/`, `docs/`, `.agents/skills/`. Tambahkan `data/raw/` ke `.gitignore`. Tim mengunduh data dari Kaggle secara manual (perlu login) dan menaruhnya di `data/raw/`; salinan lokal masing-masing anggota yang membutuhkan. Taruh PRD, AGENTS.md, template, dan berkas konteks. Pasang skill sesuai `SKILLS.md`. Selesai bila repo bisa di-clone dan `data/raw/` tidak terlacak git.

**Tahap 1, profiling (Anggota 2; Anggota 1 mengisi template A).** `scripts/profile.py` membaca berkas tanpa kolom terlarang dan menulis `docs/data-profile.md`: daftar berkas dan ukuran, baris dan kolom per berkas, tipe, persentase kosong kolom yang dipakai, sebaran `room_type`, jumlah wilayah, sebaran `calculated_host_listings_count`, rentang tanggal ulasan, format dan rentang `price`, nilai unik `license` yang paling umum (bukan nomor lengkap bila tampak pribadi), mata uang, ada tidaknya geojson. Agen juga menulis `docs/data-profile-vs-prd.md` yang menyebut setiap asumsi PRD yang cocok atau tidak. Selesai bila kedua berkas ada dan tim meninjau perbedaannya; PRD bagian 4 diperbarui oleh manusia atau atas persetujuan manusia.

**Tahap 2, cleaning dan kontrak data (Anggota 2 dan 1).** `docs/cleaning-log.md`, `docs/data-dictionary.md`, `docs/DATA_CONTRACT.md` (bentuk setiap JSON, termasuk anggaran ukuran). Disetujui dua anggota.

**Tahap 3, dashboard dengan data contoh (Anggota 3, desain oleh Anggota 4).** Generator data contoh bersemai tetap mengikuti kontrak data, banner "DATA CONTOH (MOCK)". Panel Must dulu (V0 sampai V4) dengan filter global, lalu Should.

**Tahap 4, pipeline nyata (Anggota 2).** `scripts/build_data.py` dan `scripts/validate.py` sesuai PRD bagian 8. Selesai bila `python scripts/build_data.py && python scripts/validate.py` lulus.

**Tahap 5, sambung data nyata.** Ganti sumber data contoh dengan JSON pipeline, hapus banner setelah validasi lulus, lalu Should dan Could.

**Tahap 6, pengujian.** Cocokkan KPI dengan `validate.py` untuk banyak kombinasi filter; periksa konsistensi antarpanel, aksesibilitas, performa, Chrome dan Firefox; cek bahwa tidak ada kolom terlarang di JSON.

**Tahap 7, rilis.** GitHub Pages lewat GitHub Actions, README (tujuan, cara menjalankan pipeline dan dashboard, sumber dan atribusi, lisensi, keterbatasan), dan pembaruan template.

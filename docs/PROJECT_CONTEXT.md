# PROJECT_CONTEXT.md: konteks proyek

Dokumen ini membuat agen paham apa yang dikerjakan dan kenapa. Spesifikasi teknis rinci ada di `docs/PRD.md`.

## 1. Tugas

Mata kuliah Business Intelligence, Kelas B, ITK Sistem Informasi, semester 7. Tugas 1 kelompok berisi Fase 1 (Business Understanding) dan Fase 2 (KPI & Metric Definition), ditambah dashboard visualisasi D3.js. Batas awal pengumpulan dokumen: Jumat 27 November 2026 pukul 23.59 (PDF diunggah ketua); status pengumpulan dan tenggat dashboard belum diketahui, konfirmasi ke asdos. Kelompok empat orang: Anggota 1 Business Analyst (ketua), Anggota 2 Data Engineer, Anggota 3 Dashboard Developer, Anggota 4 UX Designer.

## 2. Riwayat keputusan dataset

Hospital Management Dataset (dibatalkan) lalu Hotel Booking Demand (dibatalkan) lalu **Inside Airbnb: Toronto (Sep 2026)** di Kaggle (vladimirkondratev), keputusan tim pada 10 Desember 2026. Seluruh dokumen lama (PRD hotel, sampler, prompt hotel, mockup hotel) tidak berlaku. Saran asdos soal alat lain diperlakukan sebagai saran; tim tetap memakai D3.js.

## 3. Dataset

Sumber asli Inside Airbnb (insideairbnb.com), data publik Airbnb untuk Toronto yang di-scrape, snapshot September 2026, berlisensi CC BY 4.0 menurut Inside Airbnb. Terdiri dari listings (satu baris per listing), calendar (harga dan ketersediaan per hari untuk 365 hari ke depan), dan reviews (satu baris per ulasan). Ukurannya besar sehingga CSV diberikan langsung ke agen di `data/raw/`, bukan lewat obrolan. Isi berkas persis, jumlah baris, dan lisensi Kaggle **belum diverifikasi**; tahap pertama adalah profiling. Kolom yang berisi nama orang dan teks bebas dilarang dibaca ke luaran (lihat AGENTS.md aturan 5).

## 4. Masalah bisnis, tujuan, KPI (skenario asumsi)

Unit analisis kebijakan perumahan di pemerintah kota ingin tahu seberapa besar porsi listing sewa jangka pendek yang berpotensi dioperasikan secara komersial, di mana terkonsentrasi, serta harga, ketersediaan, estimasi okupansi dan pendapatan, kelengkapan nomor lisensi, dan tren aktivitas ulasan. Enam KPI: K1 Proporsi Listing Berpotensi Komersial, K2 Estimasi Okupansi, K3 Estimasi Pendapatan Tahunan (hasil); K4 Median Harga per Malam, K5 Rata-rata Ketersediaan 365 Hari, K6 Proporsi Listing Tanpa Nomor Lisensi (pendorong). Rumus, parameter, dan matriks C2 ada di PRD bagian 3 dan 5.

## 5. Aturan template yang memengaruhi dashboard

Minimal tiga tabel relevan; sekitar 200 baris dan 5 kolom per tabel; ada kolom waktu (idealnya 12 bulan atau lebih, di sini tanggal ulasan); minimal tiga dimensi kategorikal dan dua ukuran numerik; minimal lima KPI campuran hasil dan pendorong; matriks keterlacakan C2; target dari data historis C3; dimensi dan KPI yang dibuang C4; skor kelayakan A5 minimal 14 dari 20; tanpa data pribadi sensitif; lisensi jelas; berkas agregat untuk D3 maksimal 10 MB; dataset unik per kelompok; pernyataan penggunaan AI (D2) dan pernyataan kelompok (D3); rubrik asdos (E). Ringkasan di `docs/template/TEMPLATE_RINGKASAN.md`; file template asli yang berlaku. Dua risiko terhadap template: berkas sumber memuat nama host dan reviewer (A4 butir 5 dan A5 butir 8 bisa hanya "Sebagian"), dan target C3 wajib dari data historis padahal sebagian besar KPI berasal dari potret satu waktu (lihat PRD bagian 5). Domain: template menyebut pariwisata dan layanan publik, jadi dataset ini cukup aman.

## 6. Keputusan arsitektur

Dashboard statis Vite + vanilla JS + D3 v7, GitHub Pages. Pipeline Python mengagregasi seluruh baris (tanpa sampling) ke JSON kubus; klien menghitung ulang KPI dari kubus sesuai filter. Dashboard dibangun dulu dengan data contoh mengikuti kontrak data lalu disambungkan ke data nyata. CSV mentah tidak di-commit karena Inside Airbnb meminta data tidak dipublikasikan ulang.

## 7. Pertanyaan terbuka

Domain dan keunikan dataset di mata asdos; lisensi Data Card Kaggle; berkas yang ada di unggahan Kaggle; syarat tiga tabel; metode target C3 untuk KPI potret satu waktu; ambang komersial dan parameter model estimasi; tenggat dashboard.

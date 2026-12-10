# ANTIGRAVITY_PROMPT.md: prompt untuk Antigravity (dataset Inside Airbnb Toronto)

Urutan pemakaian: Prompt 0 (setup dan profiling) dulu. Tinjau hasilnya bersama tim, perbarui PRD bagian 4, baru Prompt 1 (dashboard dengan data contoh) dan Prompt 2 (pipeline nyata). Kirim satu prompt per sesi dan tinjau hasilnya sebelum lanjut.

Prasyarat: repo sudah berisi `AGENTS.md`, `WORKFLOW.md`, `SKILLS.md`, `docs/PRD.md`, `docs/PROJECT_CONTEXT.md`, `docs/PROGRESS.md`, `docs/template/`. CSV Kaggle diunduh manual (perlu login Kaggle), diekstrak, dan ditaruh di `data/raw/`.

## Prompt 0: setup dan profiling

```
Baca AGENTS.md, docs/PROJECT_CONTEXT.md, docs/PRD.md, dan WORKFLOW.md di repo ini. Kerjakan HANYA Tahap 0 dan Tahap 1 dari WORKFLOW.md.

Tahap 0: pastikan struktur folder (data/raw, scripts, public/data, src, docs) ada dan tambahkan data/raw/ ke .gitignore. Jangan commit apa pun di data/raw/.

Tahap 1: data ada di data/raw/ (besar, jangan dimuat penuh ke memori sekaligus; baca per potongan, atau pakai DuckDB bila perlu dan catat alasannya). Daftar dulu berkas yang ada beserta ukurannya. Tulis scripts/profile.py yang membaca berkas dengan usecols eksplisit. ATURAN PRIVASI: jangan membaca, mencetak, atau menyimpan kolom host_name, host_about, reviewer_name, reviewer_id, comments, host_id, URL gambar, atau kolom teks bebas lain; bila sebuah berkas hanya bisa dibaca utuh, buang kolom itu segera dan jangan tampilkan isinya. Jalankan skrip dan tulis docs/data-profile.md berisi: daftar berkas dan ukuran; jumlah baris dan kolom per berkas; tipe dan persentase kosong untuk kolom yang dipakai PRD (id, neighbourhood atau neighbourhood_cleansed, neighbourhood_group, room_type, property_type, price, minimum_nights, availability_365, number_of_reviews, number_of_reviews_ltm, last_review, review_scores_rating, license, instant_bookable, calculated_host_listings_count, host_since); sebaran room_type; jumlah wilayah dan baris per wilayah (minimum, median, maksimum); sebaran calculated_host_listings_count dalam pita 1, 2-3, 4-9, 10+; format dan rentang price (min, persentil 50, 95, 99, 99.5, maksimum), dan simbol mata uang yang tampak; kategori nilai license yang paling sering (hanya kategori, jangan cetak nomor lisensi lengkap); rentang tanggal dan jumlah ulasan per tahun; jumlah id listing duplikat; ada tidaknya file geojson atau geometri wilayah.

Baca juga docs/TEMPLATE_COMPLIANCE.md dan docs/KUALITAS_KERJA_AGEN.md, patuhi cara kerjanya, dan tulis docs/template-evidence.md sesuai bagian "Bukti yang harus dihasilkan pada profiling" (hanya fakta dari skrip, tanpa interpretasi, tiap angka ditandai berkas dan skrip sumbernya). Akhiri dengan laporan empat bagian (Selesai dan terverifikasi, Belum selesai, Keraguan dan risiko, Perlu keputusan manusia).

Lalu tulis docs/data-profile-vs-prd.md yang membandingkan hasil profil dengan setiap asumsi bertanda [BELUM TERVERIFIKASI] di PRD (struktur berkas, kolom yang ada, lisensi tidak bisa dicek dari data, mata uang, ukuran calendar) dan menyatakan: cocok, tidak cocok, atau tidak bisa diperiksa dari data, disertai dampaknya pada KPI K1 sampai K6 dan panel V0 sampai V11 (panel mana yang tidak bisa dibuat karena kolom tidak ada). JANGAN mengubah docs/PRD.md dan jangan mengisi template. Jangan menulis angka yang tidak berasal dari hasil skrip. Setelah selesai, tampilkan ringkasan temuan terpenting dan daftar hal yang perlu diputuskan manusia.
```

## Prompt 1: dashboard dengan data contoh (mock)

```
Baca AGENTS.md, docs/PRD.md (bagian 5 sampai 8 dan 10), docs/data-profile.md, docs/data-profile-vs-prd.md, dan docs/PROGRESS.md. Pasang skill sesuai SKILLS.md hanya bila belum terpasang. Kerjakan Tahap 3 dari WORKFLOW.md: bangun dashboard sampai selesai MEMAKAI DATA CONTOH dulu, data nyata disambungkan kemudian.

1) Tulis docs/DATA_CONTRACT.md yang mendefinisikan bentuk setiap JSON di public/data/ sesuai PRD bagian 8 (kubus dengan penjumlahan dan hitungan, bukan rasio, agar KPI bisa dihitung ulang untuk kombinasi filter apa pun), lengkap dengan perkiraan ukuran dan anggaran total di bawah 10 MB. Sesuaikan dengan kolom yang benar-benar ada menurut docs/data-profile.md.
2) Tulis scripts/make_mock_data.mjs (atau .py) yang membuat JSON contoh sesuai kontrak dengan generator acak bersemai tetap (seed 42), bentuk realistis (beberapa wilayah dengan jumlah listing sangat berbeda, sebagian sel dengan n < 5 untuk menguji penyembunyian, harga berekor panjang, host multi-listing minoritas), dan meta.json berisi "mock": true.
3) Scaffold Vite + vanilla JS + D3 v7 (npm create vite, template vanilla). Bangun: pemuat data, state filter global bersama (tipe kamar, segmen host, wilayah, rentang tahun), modul KPI yang menghitung K1 sampai K6 dari kubus sesuai rumus PRD bagian 5 (parameter dibaca dari meta.json), modul skala warna aman buta warna, pembantu tooltip yang bisa dioperasikan keyboard.
4) Bangun panel Must sesuai PRD bagian 7 dengan urutan V0, V1, V2, V3, V4, lalu panel Should V5 sampai V8 bila Must selesai. Panel Could (V9 sampai V11) JANGAN dibangun sebelum saya minta. Bila geometri wilayah belum ada, buat peta dengan grid heksagon agregat, bukan titik listing.
5) Tampilkan banner "DATA CONTOH (MOCK)" selama meta.json menyatakan mock: true. K2 dan K3 berlabel "Estimasi" dengan tooltip yang menjelaskan model dan parameternya. Setiap grafik: judul, satuan, baris sumber "Sumber: Inside Airbnb, Toronto, Sep 2026 (CC BY 4.0), diolah", teks alternatif ringkas. Bahasa UI Indonesia. Gunakan kata "berpotensi komersial" dan "tidak tercantum nomor lisensi", jangan "ilegal".
6) Gaya visual: sobar dan editorial. Latar putih hangat, panel putih berbingkai tipis tanpa bayangan, satu keluarga huruf sans-serif dengan angka tabular, warna hanya untuk makna, pelabelan langsung alih-alih legenda. Hindari gradien, glassmorphism, ikon dekoratif, 3D, pie atau donat. Jika skill impeccable terpasang, jalankan /impeccable critique setelah panel jadi dan perbaiki temuan.
7) Sebelum selesai: pastikan tidak ada angka KPI yang ditulis tangan di kode, jalankan lint atau build tanpa kesalahan, perbarui docs/PROGRESS.md, dan laporkan apa yang selesai, apa yang belum, serta hal yang kamu ragukan. Jangan mengubah PRD. Usulan perubahan ditulis di PROGRESS.md.
```

## Prompt 2: pipeline data nyata dan validasi

```
Baca AGENTS.md, docs/PRD.md (bagian 4, 5, 8, 9), docs/data-profile.md, docs/cleaning-log.md, dan docs/DATA_CONTRACT.md. Kerjakan Tahap 4 dari WORKFLOW.md.

1) Tulis scripts/build_data.py: baca berkas di data/raw/ per potongan dengan usecols eksplisit TANPA kolom terlarang (host_name, host_about, reviewer_name, reviewer_id, comments, host_id, URL gambar); terapkan aturan cleaning di docs/cleaning-log.md sambil mencetak jumlah baris sebelum dan sesudah tiap aturan; bersihkan price; hitung K1 sampai K6 dan semua agregat sesuai docs/DATA_CONTRACT.md dengan parameter dari config.json (HOST_MULTI_THRESHOLD, REVIEW_RATE, DEFAULT_STAY, OCC_CAP, PRICE_CAP); sembunyikan sel agregat dengan n < 5; tulis JSON ke public/data/ beserta meta.json (mock: false, generated_at, jumlah baris sumber per berkas, parameter, ringkasan aturan). Seluruh baris diagregasi, tidak ada sampling.
2) Tulis scripts/validate.py yang menghitung ulang semua KPI dengan jalur terpisah dari pipeline (misalnya SQL atau pandas berbeda) untuk kondisi tanpa filter dan minimal lima kombinasi filter acak bersemai tetap, lalu membandingkan dengan nilai yang dihitung dari JSON (toleransi nol untuk hitungan, satu bin untuk median). Tambahkan cek invarian: jumlah sel sama dengan total listing, jumlah per segmen host sama dengan total, tidak ada nilai negatif, total ukuran JSON di bawah 10 MB, dan TIDAK ADA kolom atau string terlarang (nama kolom sensitif) di JSON mana pun.
3) Jalankan keduanya. Tampilkan hasil validasi apa adanya, termasuk yang gagal. Jangan melonggarkan toleransi untuk meloloskan tes. Bila ada ketidaksesuaian, laporkan penyebabnya.
4) Jangan menyambungkan ke dashboard dan jangan menghapus banner mock; itu langkah terpisah yang saya minta setelah hasil validasi saya tinjau. Perbarui docs/PROGRESS.md dan laporkan angka KPI nasional (tanpa filter) apa adanya dari JSON, tanpa interpretasi berlebihan.
```

## Prompt 3 (nanti): sambung data nyata

```
Ganti sumber data dashboard dari data contoh ke JSON hasil build_data.py (public/data/). Hapus banner "DATA CONTOH (MOCK)" hanya jika meta.json menyatakan mock: false dan scripts/validate.py lulus penuh. Bandingkan setiap kartu KPI dan setiap panel dengan hasil validate.py untuk minimal sepuluh kombinasi filter dan laporkan selisihnya. Jangan mengubah rumus atau PRD. Perbarui docs/PROGRESS.md.
```

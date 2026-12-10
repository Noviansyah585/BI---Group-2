# PRD: Dashboard BI Inside Airbnb Toronto (Tugas 1 Business Intelligence, Kelas B)

Versi: 2 (dirombak penuh setelah dataset diganti dari Hotel Booking Demand ke Inside Airbnb Toronto, Sep 2026). Dokumen ini adalah sumber kebenaran spesifikasi. Agen tidak boleh mengubah KPI, rumus, atau ruang lingkup tanpa persetujuan tim.

## 0. Status verifikasi data (baca dulu)

Struktur data di dokumen ini diambil dari **kamus data resmi Inside Airbnb** (listings detail v4.3, listings summary v2, calendar v2, reviews v1), dari halaman asumsi dan kebijakan data Inside Airbnb, dan dari metadata halaman Kaggle (judul "Inside Airbnb: Toronto (Sep 2026)", deskripsi "Scraped short-term rental listings, reviews, and calendar data for Toronto, ON"). **Isi berkas Kaggle itu sendiri belum diperiksa siapa pun di tim**: nama berkas, jumlah baris, kolom yang benar-benar ada, apakah ada `neighbourhoods.geojson`, dan lisensi di Data Card Kaggle belum terverifikasi. Semua hal itu bertanda **[BELUM TERVERIFIKASI]** dan wajib diperiksa pada Tahap 1 (profiling) sebelum ada angka yang ditulis di dashboard atau template. Setelah profiling, perbarui bagian 4 dokumen ini.

## 1. Ringkasan

Dashboard statis (Vite + vanilla JS + D3 v7) untuk menganalisis listing sewa jangka pendek Airbnb di Toronto: seberapa besar porsi listing yang berpotensi dioperasikan secara komersial, di wilayah mana terkonsentrasi, bagaimana harga dan ketersediaannya, bagaimana estimasi okupansi dan pendapatannya, serta bagaimana tren aktivitas ulasan dari waktu ke waktu. Data diolah oleh pipeline Python menjadi JSON agregat; browser tidak pernah memuat CSV mentah. Dashboard dibangun lebih dulu dengan data contoh (mock) mengikuti kontrak data di bagian 8, lalu disambungkan ke data nyata.

## 2. Latar belakang dan skenario (ditulis sebagai asumsi, bukan fakta)

Skenario asumsi untuk laporan: sebuah unit analisis kebijakan perumahan di pemerintah kota ingin memahami struktur pasar sewa jangka pendek. Pertanyaan kuncinya adalah apakah sebagian besar listing dikelola oleh pemilik tunggal untuk tambahan penghasilan, atau oleh operator multi-listing yang menjalankan banyak unit sebagai usaha, serta di mana unit rumah utuh yang disewakan terkonsentrasi. Informasi itu dipakai untuk menyusun prioritas pengawasan dan kebijakan. Tim tidak memiliki hubungan nyata dengan pemerintah kota; skenario ini kerangka analisis. Konteks regulasi apa pun (misalnya kewajiban registrasi) hanya boleh ditulis di laporan setelah diverifikasi dari sumber resmi kota, bukan dari dokumen ini.

Aturan bahasa: dashboard menyebut "berpotensi komersial" dan "tidak tercantum nomor lisensi" sebagai **indikator**, bukan penilaian hukum. Jangan memakai kata "ilegal", "pelanggar", atau "tidak berizin" untuk listing atau host.

## 3. Tujuan, pertanyaan, KPI, dan kolom (draf matriks C2)

| Tujuan | Pertanyaan | KPI | Kolom utama |
|---|---|---|---|
| T1 Mengukur skala dan sebaran operasi komersial | Berapa porsi listing rumah utuh yang dikelola host multi-listing, dan di wilayah mana terkonsentrasi? | K1 Proporsi Listing Berpotensi Komersial | `room_type`, `calculated_host_listings_count`, `neighbourhood` |
| T2 Memperkirakan permintaan dan nilai ekonomi | Seberapa terisi listing dan berapa estimasi pendapatannya? | K2 Estimasi Okupansi, K3 Estimasi Pendapatan | `number_of_reviews_ltm`, `minimum_nights`, `price` |
| T3 Memahami penetapan harga | Berapa harga tipikal per malam dan bagaimana bedanya antar tipe dan wilayah? | K4 Median Harga per Malam | `price`, `room_type`, `neighbourhood` |
| T4 Memahami komitmen ketersediaan | Seberapa banyak hari listing dibuka untuk sewa? | K5 Rata-rata Ketersediaan 365 Hari | `availability_365` |
| T5 Menilai kelengkapan registrasi | Berapa porsi listing tanpa nomor lisensi tercantum? | K6 Proporsi Listing Tanpa Nomor Lisensi | `license` |

K1, K2, K3 adalah KPI **hasil**; K4, K5, K6 adalah KPI **pendorong**. Setiap KPI harus lolos tiga uji template: dapat dihitung dari data, mendukung tujuan, dan mengarah ke tindakan (K1 dan K6 mengarah ke prioritas pengawasan, K2 dan K3 ke estimasi dampak ekonomi, K4 dan K5 ke pemahaman perilaku host).

## 4. Data

### 4.1 Sumber dan lisensi

Sumber asli: Inside Airbnb (insideairbnb.com), data Toronto, snapshot September 2026, diunggah ulang ke Kaggle oleh vladimirkondratev. Inside Airbnb menyatakan datanya berlisensi **CC BY 4.0**. Lisensi pada halaman Kaggle **[BELUM TERVERIFIKASI]**: salin dari Data Card Kaggle ke template A. Kewajiban yang harus dipenuhi: sebut Inside Airbnb sebagai penyedia data, sebut lokasi dan tanggal pengumpulan, tautkan sumber, dan nyatakan bahwa data telah diolah (agregasi). Setiap grafik memuat baris sumber: "Sumber: Inside Airbnb, Toronto, Sep 2026 (CC BY 4.0), diolah". Inside Airbnb juga meminta pengguna **tidak mempublikasikan ulang data** dan mengambil hanya data yang diperlukan. Karena itu: CSV mentah **tidak di-commit** ke GitHub (masuk `.gitignore`), repositori publik hanya berisi JSON agregat dan skrip.

### 4.2 Struktur menurut kamus data resmi

Tiga berkas utama, memenuhi syarat template "minimal tiga tabel relevan" bila ketiganya ada di unggahan Kaggle **[BELUM TERVERIFIKASI]**.

**listings** (satu baris per listing; versi detail sekitar 75 kolom, versi ringkas 17 kolom). Kolom yang dipakai: `id`, `neighbourhood_cleansed` (di versi ringkas `neighbourhood`), `neighbourhood_group_cleansed`, `latitude`, `longitude`, `room_type` (Entire home/apt, Private room, Shared room, Hotel), `property_type`, `accommodates`, `price` (harga harian mata uang lokal, tanda $ adalah artefak ekspor; mata uang **[BELUM TERVERIFIKASI]**, diasumsikan CAD), `minimum_nights`, `availability_365`, `number_of_reviews`, `number_of_reviews_ltm`, `last_review`, `first_review`, `review_scores_rating`, `license`, `instant_bookable`, `calculated_host_listings_count` (dan varian `_entire_homes`, `_private_rooms`), `host_since`, `host_is_superhost`. Bila hanya versi ringkas yang tersedia, kolom yang tidak ada (misalnya `review_scores_rating`, `instant_bookable`, `property_type`) membuat panel terkait turun ke Could atau dibuang; catat di C4 template.

**calendar** (satu baris per listing per hari untuk 365 hari ke depan sejak scrape): `listing_id`, `date`, `available`, `price`, `adjusted_price`, `minimum_nights`, `maximum_nights`. Ini data **ke depan**, bukan riwayat pemesanan. Hari "tidak tersedia" bisa berarti sudah dipesan **atau** diblokir host dan tidak bisa dibedakan.

**reviews** (satu baris per ulasan): `listing_id`, `id`, `date`, `reviewer_id`, `reviewer_name`, `comments`. Ini satu-satunya sumber **riwayat waktu** (tahun ke tahun) dalam dataset.

### 4.3 Keterbatasan data yang wajib dicatat (A6 template)

Data adalah potret satu waktu dari informasi publik Airbnb; listing yang sudah dihapus tidak ada di dalamnya (bias penyintas untuk analisis tren dari ulasan). Lokasi dianonimkan Airbnb sekitar 150 meter. Kalender tidak membedakan malam terpesan dan terblokir. Okupansi dan pendapatan **tidak diamati**, hanya diestimasi dari jumlah ulasan memakai model asumsi Inside Airbnb (bagian 5). Host dapat tidak memperbarui kalender. Inside Airbnb membersihkan dan mengagregasi data tetapi tidak menjamin akurasinya. Harga adalah harga tayang, bukan harga transaksi.

### 4.4 Privasi (aturan keras)

Data memuat kolom yang berisi nama orang dan teks bebas: `host_name`, `host_about`, `reviewer_name`, `reviewer_id`, `comments`, serta `host_id` dan URL gambar. Pipeline **tidak boleh** mengeluarkan satu pun kolom itu ke JSON, log, atau dokumen. Bacalah CSV dengan daftar kolom eksplisit (`usecols`) yang **tidak** menyertakan kolom nama dan teks bebas. Tidak ada panel yang memperlihatkan peringkat host individual, nama host, atau koordinat listing individual. Konsentrasi host hanya ditampilkan sebagai pita ukuran (misalnya 1, 2 sampai 3, 4 sampai 9, 10 atau lebih listing). Sel agregat dengan kurang dari 5 listing disembunyikan di tingkat wilayah dan diberi label "n < 5, disembunyikan".

### 4.5 Fakta data yang harus diisi setelah profiling

Jumlah listing, jumlah baris calendar dan reviews, rentang tanggal ulasan, jumlah wilayah (`neighbourhood`), proporsi nilai kosong per kolom (`price`, `license`, `review_scores_rating`, `availability_365`), sebaran `room_type`, jumlah listing dengan `calculated_host_listings_count` 1, 2 sampai 3, 4 sampai 9, 10 atau lebih, mata uang harga, ada tidaknya `neighbourhoods.geojson`, ukuran berkas. Semuanya **[BELUM TERVERIFIKASI]** hingga `docs/data-profile.md` ada.

## 5. Definisi KPI dan parameter

Semua parameter berada di `config.json` (satu tempat) dan dicetak ke `meta.json`, sehingga ambang bisa diubah tim tanpa mengubah kode.

| Kode | KPI | Jenis | Rumus |
|---|---|---|---|
| K1 | Proporsi Listing Berpotensi Komersial | Hasil | listing dengan `room_type` = Entire home/apt **dan** `calculated_host_listings_count` >= `HOST_MULTI_THRESHOLD` (default 2), dibagi seluruh listing dalam filter, dikali 100 |
| K2 | Estimasi Tingkat Okupansi | Hasil | per listing: `est_bookings = number_of_reviews_ltm / REVIEW_RATE`; `stay = max(DEFAULT_STAY, minimum_nights)`; `okupansi = min(est_bookings x stay / 365, OCC_CAP)`. KPI = rata-rata okupansi listing dalam filter |
| K3 | Estimasi Pendapatan Tahunan | Hasil | per listing: `okupansi x 365 x price`. Ditampilkan sebagai total dan median per listing, hanya untuk listing dengan 0 < price <= `PRICE_CAP` |
| K4 | Median Harga per Malam | Pendorong | median `price` (0 < price <= `PRICE_CAP`) dalam filter |
| K5 | Rata-rata Ketersediaan 365 Hari | Pendorong | rata-rata `availability_365` dalam filter, hari per tahun |
| K6 | Proporsi Listing Tanpa Nomor Lisensi | Pendorong | listing dengan `license` kosong dibagi seluruh listing dalam filter, dikali 100 (kategori nilai lain seperti pengecualian dicatat setelah profiling) |

Kamus ringkas untuk C1 (template mensyaratkan definisi, rumus, satuan, sumber, dimensi, target): K1 satuan persen, sumber listings, dimensi tipe kamar, wilayah, segmen host. K2 satuan persen, sumber listings (`number_of_reviews_ltm`, `minimum_nights`), dimensi tipe kamar, wilayah, segmen host, tahun (dari reviews). K3 satuan unit mata uang dataset per tahun, sumber listings, dimensi sama dengan K2. K4 satuan unit mata uang dataset per malam, sumber listings (`price`), dimensi tipe kamar, wilayah, segmen host. K5 satuan hari per tahun, sumber listings (`availability_365`), dimensi sama. K6 satuan persen, sumber listings (`license`), dimensi tipe kamar, wilayah, segmen host. Kolom target diisi setelah keputusan C3 di bawah.

Parameter awal: `HOST_MULTI_THRESHOLD = 2`, `REVIEW_RATE = 0.5`, `DEFAULT_STAY = 3` malam, `OCC_CAP = 0.70`, `PRICE_CAP` ditetapkan setelah profiling (usulan: persentil 99,5 harga) dan dicatat di `docs/cleaning-log.md`. Nilai `REVIEW_RATE`, `DEFAULT_STAY`, dan `OCC_CAP` mengikuti model yang dijelaskan di halaman asumsi Inside Airbnb; tim wajib menyebutnya sebagai asumsi model, bukan fakta. K2 dan K3 **selalu berlabel "Estimasi"** di UI dan di template, dengan tooltip "i" yang menjelaskan model. Sensitivitas: sediakan satu panel kecil atau catatan yang menunjukkan K2 untuk `REVIEW_RATE` 0,3 dan 0,72 sebagai rentang.

**Celah terhadap template C3 (menunggu keputusan tim).** Template C3 dan butir D1 mensyaratkan target **setiap** KPI diturunkan dari data historis di dalam dataset (metode M1 sampai M4) atau dari benchmark bersumber (M5), dan melarang target karangan; rubrik E1 butir 5 juga meminta tujuan SMART dengan baseline dan target. Dataset ini hanya punya riwayat waktu pada tanggal ulasan; listings adalah potret satu waktu dan calendar adalah data ke depan, bukan riwayat. Akibatnya, K4, K5, dan K6 **tidak punya periode historis** sehingga M1 sampai M4 tidak bisa dipakai apa adanya, dan K1 juga hanya potret. Hanya K2 dan K3 yang bisa dihitung per tahun dari ulasan (M2), dengan peringatan bias penyintas. Pilihan yang mungkin, dan rekomendasiku adalah A:

A. Ubah sebagian KPI menjadi berseri waktu dari ulasan: K1 menjadi "Porsi Ulasan yang Diterima Listing Berpotensi Komersial per bulan" (memakai status host saat ini, catat sebagai pendekatan), serta tambahkan pendorong berseri waktu seperti "Jumlah Listing Baru per Tahun" (dari `first_review`) atau "Ulasan per Listing Aktif per Bulan". Dengan begitu mayoritas KPI punya baseline M1 atau M2. K4 sampai K6 tetap sebagai KPI potret, tetapi target ditetapkan dengan M3 (persentil antarwilayah) hanya bila asdos menyetujui, atau dengan M5 bila ada benchmark bersumber.
B. Pertahankan KPI sekarang dan tanyakan ke asdos apakah M3 antarwilayah dan M5 dapat diterima untuk KPI potret.
C. Ganti dataset ke yang punya riwayat waktu pada semua tabel.

Sampai keputusan diambil, agen tidak menetapkan nilai target apa pun.

## 6. Lingkup dan filter

| Prioritas | Fitur | Panel |
|---|---|---|
| Must | Enam kartu KPI | V0 |
| Must | Tren aktivitas ulasan | V1 |
| Must | Sebaran geografis | V2, V3 |
| Must | Konsentrasi host | V4 |
| Must | Filter global | tipe kamar, segmen host, wilayah, rentang tahun |
| Should | Harga, ketersediaan, lisensi, komposisi | V5, V6, V7, V8 |
| Could | Kalender ke depan, harga x okupansi, skor ulasan | V9, V10, V11 |

Filter global: **Tipe kamar** (`room_type`), **Segmen host** (pita ukuran host: 1, 2 sampai 3, 4 sampai 9, 10 atau lebih listing), **Wilayah** (`neighbourhood`, bisa dipilih lewat klik di peta atau daftar), dan **Rentang tahun** (hanya memengaruhi panel berbasis waktu; panel lain menampilkan label "tidak terpengaruh filter tahun"). Semua panel membaca satu state filter yang sama dan angka antarpanel harus konsisten. Panel yang tidak bisa mematuhi suatu filter harus menyatakannya terang-terangan di UI, bukan diam-diam mengabaikannya.

## 7. Spesifikasi panel

| ID | Panel | Sumber JSON | Catatan |
|---|---|---|---|
| V0 | Enam kartu KPI (K1 sampai K6), tanda Hasil/Pendorong, K2 dan K3 berlabel Estimasi | `cube_listings.json` | Selisih terhadap seluruh Toronto (nilai tanpa filter); berubah sesuai filter |
| V1 | Garis aktivitas ulasan per bulan, satu garis per tipe kamar | `monthly_reviews.json` | Proxy permintaan, bukan pemesanan; tooltip jumlah ulasan; catatan bias penyintas; toggle "tumpuk per tahun" |
| V2 | Peta koroplet wilayah, metrik dapat diganti: K1, K4, jumlah listing, K2 | `cube_listings.json` + geometri wilayah | Skala sekuensial aman buta warna; wilayah n < 5 abu-abu berpola; jika geometri tidak ada, grid heksagon agregat (bukan titik listing) |
| V3 | Batang horizontal peringkat 15 wilayah menurut metrik yang dipilih | `cube_listings.json` | Label n di tiap batang; urut menurun; sinkron dengan metrik V2 |
| V4 | Konsentrasi host: dua batang per pita ukuran host, porsi listing dan porsi estimasi pendapatan | `host_segments.json` | Tanpa nama atau ID host; teks anotasi menjelaskan indikator bukan penilaian hukum |
| V5 | Distribusi harga per tipe kamar (histogram atau boxplot, sumbu terpotong di `PRICE_CAP`) | `hist_price.json` | Median dari histogram bin kecil, catat galat bin |
| V6 | Histogram `availability_365` per tipe kamar dengan penanda 90 dan 180 hari | `hist_availability.json` | Catatan: kalender tidak membedakan terpesan dan terblokir |
| V7 | Status lisensi per tipe kamar atau segmen host (batang 100 persen) | `license_summary.json` | Bahasa netral |
| V8 | Treemap komposisi tipe kamar lalu tipe properti | `cube_listings.json` | Tanpa donat atau pie |
| V9 | Kurva ke depan: persentase hari tersedia dan harga rata-rata per tanggal untuk 365 hari | `calendar_forward.json` | Dari calendar; catat bahwa ini potret ke depan |
| V10 | Heatmap harga (bin) x estimasi okupansi (bin), warna = jumlah listing | `price_occupancy_grid.json` | Agregat, bukan titik |
| V11 | Skor ulasan rata-rata per wilayah atau tipe kamar | `review_scores.json` | Hanya bila `review_scores_rating` ada dan cukup terisi |

Setiap panel punya judul, satuan, keterangan sumber, dan teks alternatif ringkas.

## 8. Arsitektur dan kontrak data

Pipeline: `scripts/build_data.py` membaca CSV di `data/raw/` dengan `usecols` eksplisit dan pemrosesan bertahap (calendar sangat besar, kira-kira jumlah listing dikali 365 baris **[BELUM TERVERIFIKASI]**; gunakan pembacaan per potongan atau DuckDB; jika memilih DuckDB, tulis alasan di `docs/cleaning-log.md`). Keluarannya JSON ke `public/data/`. Dashboard (Vite + vanilla JS + D3 v7) hanya memuat JSON, menghitung ulang KPI di klien dari kubus agregat sesuai filter, dan dihosting di GitHub Pages. Tidak ada pengambilan sampel: seluruh baris diagregasi, sehingga tidak ada skala N/n.

Prinsip kubus: simpan **penjumlahan dan hitungan**, bukan rasio, agar KPI dapat dihitung ulang untuk kombinasi filter apa pun. Untuk satu sel (tipe kamar x segmen host x wilayah) simpan: `n_listing`, `n_komersial`, `n_tanpa_lisensi`, `sum_availability`, `n_price`, `sum_occ`, `n_occ`, `sum_revenue`, dan histogram harga bin tetap. Median K4 untuk gabungan sel dihitung dari penjumlahan histogram (aproksimasi dengan galat paling banyak satu bin; sebut di tooltip). Untuk tren V1 kubus dimensi bulan x tipe kamar x segmen host; bila menambah wilayah membuat berkas melewati anggaran, tim memutuskan apakah V1 mengabaikan filter wilayah (dan menyatakannya di UI). Rancangan akhir dituliskan di `docs/DATA_CONTRACT.md` oleh pipeline dan menjadi acuan data contoh.

Berkas keluaran: `meta.json` (waktu build, jumlah baris sumber, parameter, aturan cleaning), `cube_listings.json`, `monthly_reviews.json`, `host_segments.json`, `hist_price.json`, `hist_availability.json`, `license_summary.json`, `neighbourhoods.geojson` atau `neighbourhoods.topojson` hasil penyederhanaan (bila sumbernya ada), serta berkas Should/Could sesuai panel. Total ukuran JSON harus di bawah 10 MB (target 3 MB).

Validasi: `scripts/validate.py` menghitung ulang semua KPI secara terpisah (pandas atau SQL berbeda dari jalur pipeline) untuk kondisi tanpa filter dan untuk minimal lima kombinasi filter acak bersemai tetap, lalu membandingkan dengan nilai yang dihitung dari JSON (toleransi nol untuk hitungan, satu bin untuk median). Cek invarian: jumlah sel sama dengan total listing; jumlah per segmen host sama dengan total; tidak ada nilai negatif; ukuran total JSON di bawah batas; tidak ada kolom terlarang (bagian 4.4) di JSON mana pun.

## 9. Aturan cleaning awal (dikonfirmasi setelah profiling)

`price` dibersihkan dari simbol mata uang dan pemisah ribuan lalu diubah ke angka; nilai kosong atau 0 atau di atas `PRICE_CAP` dikeluarkan dari K3, K4, dan V5 tetapi tetap dihitung dalam K1, K5, K6. `license` yang kosong atau hanya spasi dihitung "tidak tercantum"; nilai lain dikategorikan setelah profiling. `availability_365` di luar 0 sampai 365 dikeluarkan dan dicatat. `number_of_reviews_ltm` kosong dianggap 0. Listing dengan `room_type` = Hotel dipertahankan sebagai kategori tersendiri. Ulasan dengan tanggal di masa depan atau tidak terbaca dibuang dan dicatat. Duplikat `id` listing diperiksa dan dilaporkan; jika ada, simpan satu. Setiap aturan dicatat di `docs/cleaning-log.md`: kolom, temuan, keputusan, alasan, dampak (jumlah baris).

## 10. Kebutuhan non-fungsional

Desktop 1280 px ke atas, tetap terbaca di 768 px. Warna aman buta warna; kontras memadai; tooltip dan filter dapat dioperasikan dengan keyboard. Tidak ada angka yang ditulis tangan di kode. Selama data nyata belum tersambung, tampilkan banner "DATA CONTOH (MOCK)". Waktu muat wajar di koneksi biasa (diukur dengan Lighthouse, target internal tim). Gaya visual sobar dan editorial: latar putih hangat, panel putih berbingkai tipis tanpa bayangan, satu keluarga huruf sans-serif dengan angka tabular, warna hanya untuk makna (satu warna sekuensial untuk peta, satu warna tiap tipe kamar, abu-abu untuk selebihnya), pelabelan langsung alih-alih legenda, tanpa gradien, glassmorphism, ikon dekoratif, atau 3D.

## 11. Risiko

| Risiko | Dampak | Penanganan |
|---|---|---|
| Isi berkas Kaggle berbeda dari kamus data (kolom hilang, hanya versi ringkas) | Panel dan KPI harus disesuaikan | Profiling dulu; revisi PRD dan matriks C2 sebelum membangun |
| Berkas calendar sangat besar | Memori habis, build lambat | Baca per potongan atau DuckDB, `usecols`, tipe ringkas |
| Okupansi dan pendapatan hanya estimasi | Angka disalahartikan sebagai fakta | Label Estimasi, tooltip model, rentang sensitivitas, catatan di A6 |
| Bias penyintas pada tren ulasan | Tren tampak lebih rendah di masa lalu | Catatan wajib di V1 |
| Ambang "komersial" bersifat asumsi | Hasil K1 sensitif | Ambang di config, panel sensitivitas atau catatan, jelaskan di laporan |
| Data pribadi: berkas sumber **memang memuat** nama host, nama reviewer, dan teks ulasan, padahal checklist A4 butir 5 dan skor A5 butir 8 mensyaratkan tidak ada data pribadi sensitif (contohnya nama) | Jawaban jujur di template adalah "Sebagian", bukan "Ya"; asdos bisa menolak (rubrik E1 butir 3) | Kolom itu dibuang di pipeline dan tidak pernah sampai ke dashboard atau repo; tulis itu di bukti A4 dan tanyakan ke asdos apakah dapat diterima. Cek `validate.py` memastikan tidak ada kolom terlarang di JSON |
| Lisensi Kaggle belum diverifikasi, Inside Airbnb melarang publikasi ulang data | Masalah lisensi | CSV tidak di-commit, hanya agregat, atribusi lengkap, catat lisensi Data Card |
| Dataset mungkin sudah dipakai kelompok lain | Melanggar syarat unik | Konfirmasi ke asdos sebelum terlalu jauh |
| Domain dataset | Ringan: daftar domain template menyebut pariwisata dan layanan publik serta "dll." | Tulis domain "Pariwisata / layanan publik (kebijakan perumahan kota)" di A1 dan konfirmasi asdos |

## 12. Peran dan alur GitHub

Anggota 1 (BA, ketua): template, lisensi, matriks C2, koordinasi asdos. Anggota 2 (Data Engineer): profiling, cleaning log, pipeline, validasi. Anggota 3 (Dashboard Developer): panel D3. Anggota 4 (UX Designer): tata letak, palet, anotasi. Cabang `main` dilindungi; satu issue per panel (V0 sampai V11) berlabel Must/Should/Could; satu pekerjaan, satu cabang, satu pull request ditinjau minimal satu anggota lain. Repo publik tidak memuat CSV mentah.

## 13. Milestone

M0 setup dan profiling. M1 cleaning log, kontrak data, data contoh. M2 kartu KPI, V1, V2, V3, V4, filter global dengan data contoh. M3 pipeline nyata dan validasi, sambung data nyata, lalu Should (V5 sampai V8). M4 Could bila waktu ada, polesan, audit aksesibilitas dan performa. Tenggat dashboard belum diketahui.

## 14. Kriteria penerimaan

Enam KPI di dashboard sama dengan hasil hitung independen `validate.py` untuk tanpa filter dan semua kombinasi uji. Tidak ada panel yang menampilkan angka berbeda untuk metrik yang sama. Total JSON di bawah 10 MB. Panel Must berfungsi di Chrome dan Firefox terbaru. Setiap grafik punya judul, satuan, dan sumber dengan atribusi Inside Airbnb. K2 dan K3 berlabel Estimasi dengan penjelasan model. Tidak ada kolom terlarang, nama, atau koordinat listing individual di JSON atau repo. Banner mock hilang hanya setelah data nyata tersambung dan `validate.py` lulus.

## 15. Pertanyaan terbuka

Apakah dataset ini belum dipakai kelompok lain (template: satu dataset hanya untuk satu kelompok)? Apakah asdos menerima dataset yang memuat nama host dan reviewer di berkas sumber bila kolom itu dibuang dari pipeline (jawaban A4 butir 5 "Sebagian")? Pilihan A, B, atau C untuk target C3 (lihat bagian 5)? Apa lisensi pada Data Card Kaggle? Berkas apa saja yang benar-benar ada di unggahan Kaggle (listings detail atau ringkas, calendar, reviews, geojson)? Apakah syarat "minimal tiga tabel" terpenuhi? Metode target C3 untuk K1, K4, K5, K6? Apakah ambang `HOST_MULTI_THRESHOLD = 2` dan parameter model diterima asdos? Tenggat dashboard?

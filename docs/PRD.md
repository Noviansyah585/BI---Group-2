# PRD: Dashboard BI Pembatalan Booking Hotel

| | |
|---|---|
| Proyek | Dashboard interaktif D3.js, Tugas Business Intelligence Kelas B |
| Dataset | Hotel Booking Demand (Kaggle, jessemostipak; sumber: Antonio, Almeida & Nunes, 2019) |
| Versi / status | 0.1 / Draft untuk disepakati tim |
| Tanggal | 6 Desember 2026 |
| Tim | Anggota 1 BA/Ketua, Anggota 2 Data Engineer, Anggota 3 Dashboard Developer, Anggota 4 UX Designer |

> Dokumen ini ditulis agar bisa dibaca manusia dan agen AI (Antigravity). Semua angka di bagian 4 sudah dihitung dari file data. Angka itu **belum melalui pembersihan**, jadi pipeline data wajib menghitung ulang dan hasilnya menjadi satu-satunya sumber angka di dashboard.

## 1. Latar belakang dan masalah

Dataset berisi 119.390 booking dari dua hotel sungguhan di Portugal (City Hotel di Lisbon dan Resort Hotel di Algarve), dengan tanggal kedatangan 1 Juli 2015 sampai 31 Agustus 2017. Dalam skenario asumsi kelompok, Revenue Manager dan Manajer Reservasi kedua hotel ingin menekan pembatalan booking, karena kamar yang batal sering berakhir kosong dan pendapatan hilang. Skenario ditulis sebagai **analisis historis 2015 sampai 2017**, bukan seolah-olah hotel beroperasi hari ini.

Masalah yang didukung data: 37,0% booking batal (City Hotel 41,7%, Resort Hotel 27,8%); pembatalan Januari sampai Agustus 2017 lebih tinggi daripada 2016 di 7 dari 8 bulan; booking dengan lead time di atas 90 hari batal 50,7% dibanding 26,8% untuk yang 90 hari ke bawah; segmen Groups batal 61,1% sedangkan Direct 15,3%. Keputusan manajemen soal tarif, deposit, dan jadwal saat ini belum berbasis pola-pola ini.

## 2. Tujuan dan non-tujuan

Tujuan bisnis (pola SMART, angka baseline dan target diisi dari pipeline, tidak dikarang): menurunkan Cancellation Rate dari baseline ke target dalam 12 bulan, dan menekan pendapatan yang hilang akibat pembatalan serta menaikkan pendapatan terealisasi.

Tujuan produk: dashboard interaktif satu halaman yang menjawab tiga pertanyaan bisnis. **P1**: hotel, segmen, atau periode mana yang pembatalannya tertinggi, dan apakah itu berkaitan dengan lead time. **P2**: saluran distribusi dan tipe deposit mana yang paling berisiko. **P3**: bagaimana tren pendapatan terealisasi dibanding pendapatan hilang per bulan.

Non-tujuan: model prediksi (machine learning), data real-time, login pengguna, dan backend server. Dashboard murni statis.

## 3. Pengguna

| Persona | Keputusan | Frekuensi | Kebutuhan utama |
|---|---|---|---|
| Revenue Manager | Kebijakan tarif dan deposit per segmen | Bulanan | Cancellation Rate per segmen/saluran, pendapatan hilang, ADR |
| Manajer Reservasi | Pengingat, konfirmasi ulang, overbooking terkendali | Mingguan | Pola lead time, status booking, tren bulanan per hotel |

## 4. Data dan fakta terverifikasi

File: `hotels.csv`, 119.390 baris, 32 kolom, satu tabel datar, 16,9 MB. Tidak ada nama tamu atau alamat; agen, perusahaan, dan tipe kamar berupa kode, negara memakai kode ISO 3 huruf. README sumber tidak menyebut lisensi dataset, jadi **lisensi harus dicatat dari Data Card Kaggle**. Mata uang `adr` tidak dinyatakan, tulis "satuan mata uang dataset".

| Fakta | Nilai |
|---|---|
| Rentang kedatangan | 2015-07-01 sampai 2017-08-31 (26 bulan; 2015 hanya Jul sampai Des, 2017 hanya Jan sampai Agu) |
| Booking per hotel | City Hotel 79.330; Resort Hotel 40.060 |
| Status akhir | Check-Out 75.166; Canceled 43.017; No-Show 1.207 (`is_canceled = 1` mencakup Canceled dan No-Show) |
| Cancellation Rate | 37,04% total; City 41,73%; Resort 27,76% |
| Per tahun (City / Resort) | 2015: 43,9 / 25,7; 2016: 40,4 / 26,6; 2017: 42,5 / 30,8 |
| Lead time rata-rata | Batal 144,8 hari; tidak batal 80,0 hari |
| Lead time > 90 hari | 42,8% dari booking; batal 50,7% vs 26,8% untuk lead time ≤ 90 |
| Segmen pasar (porsi / batal) | Online TA 47,3% / 36,7%; Offline TA/TO 20,3% / 34,3%; Groups 16,6% / 61,1%; Direct 10,6% / 15,3%; Corporate 4,4% / 18,7% |
| Saluran distribusi | TA/TO 82,0% dari booking, batal 41,0%; Direct batal 17,5%; Corporate 22,1% |
| Tipe deposit | No Deposit batal 28,4%; Refundable 22,2% (hanya 162 baris); **Non Refund 99,4%** (janggal, lihat bagian 11) |
| Tamu berulang | 3,19% |
| Kamar berbeda dari yang dipesan | 18,8% dari booking yang tidak batal |
| Negara asal tamu | Portugal 40,9%; Inggris 10,2%; Prancis 8,8%; Spanyol 7,2%; Jerman 6,1%; lima teratas 73,2% |
| Musiman | Jumlah booking per bulan kalender (digabung lintas tahun) tertinggi Agustus (13.877) dan terendah Januari (5.929), tetapi Agustus punya tiga tahun data dan Januari hanya dua, jadi bandingkan per tahun. ADR rata-rata Agustus 144,7 vs Januari 68,9 |
| ADR rata-rata (tidak batal, ADR > 0) | City Hotel 108,3; Resort Hotel 92,9 |

## 5. Ruang lingkup fitur

Saran asdos mencakup enam area masalah. Template mensyaratkan **minimal 5 KPI** dan dashboard D3.js, jadi enam area dipetakan ke prioritas berikut.

| Prioritas | Area | Panel |
|---|---|---|
| Must | Tingginya pembatalan | KPI Cards, V1, V2, V3 |
| Must | Alur status booking | V5 |
| Must | Pendapatan hilang vs terealisasi | V6 |
| Must | Filter global | hotel, tahun, segmen pasar |
| Should | Musiman dan permintaan | V4, V7 |
| Should | Ketergantungan saluran distribusi | V2 (toggle saluran), V11 |
| Could | Tipe deposit | V8 (wajib dengan catatan anomali) |
| Could | Ketidaksesuaian kamar dan tamu berulang | V9 |
| Could | Konsentrasi pasar geografis | V10 |
| Won't | ML, real-time, login, backend | n/a |

Catatan untuk dua saran asdos: dataset **tidak** punya bukti "pembatalan fiktif" sehingga kalimat itu tidak dipakai; dan "penetapan harga tidak selaras permintaan" tidak dibuktikan oleh data (ADR justru naik di musim ramai), jadi panel V7 hanya menampilkan hubungan volume dan ADR tanpa klaim bahwa harga salah.

## 6. KPI (minimal 5, ada hasil dan pendorong)

| No | KPI | Jenis | Rumus | Kolom sumber |
|---|---|---|---|---|
| 1 | Cancellation Rate | Hasil | booking `is_canceled=1` dibagi total booking | `is_canceled` |
| 2 | Pendapatan Hilang akibat Pembatalan | Hasil | Σ `adr` × (`stays_in_weekend_nights` + `stays_in_week_nights`) untuk `is_canceled=1` | `adr`, kedua kolom malam, `is_canceled` |
| 3 | Realized Revenue | Hasil | rumus yang sama untuk `reservation_status = Check-Out` | `adr`, kolom malam, `reservation_status` |
| 4 | Rata-rata Lead Time | Pendorong | rata-rata `lead_time` (hari), dipisah batal dan tidak batal | `lead_time`, `is_canceled` |
| 5 | ADR | Pendorong | rata-rata `adr` untuk booking Check-Out dengan `adr > 0` | `adr`, `reservation_status` |
| 6 | Proporsi Booking Lead Time Panjang | Pendorong | booking `lead_time > 90` dibagi total booking (batas 90 hari adalah pilihan tim yang harus dijustifikasi) | `lead_time` |

Metrik pendukung (bukan KPI utama): Tingkat No-Show (1.207 dari 119.390, sekitar 1,0%), porsi Online TA, tamu berulang, dan kamar berbeda.

Target (C3) ditetapkan dari data historis, bukan dikarang. Karena datanya musiman dan tidak seimbang per tahun, pembanding utama adalah **bulan yang sama antartahun**. Rata-rata Juli sampai September 2015 (42,0%) bukan baseline netral karena musim ramai; rata-rata seluruh periode (37,0%) lebih netral. Angka target diputuskan tim.

## 7. Spesifikasi visualisasi (D3 v7)

| Kode | Visual | Data | Interaksi dan catatan |
|---|---|---|---|
| V0 | 6 kartu KPI | `kpi_summary.json` | Selisih terhadap baseline; berubah sesuai filter |
| V1 | Grafik garis Cancellation Rate bulanan per hotel (26 bulan) | `monthly_by_hotel.json` | Tooltip dengan jumlah booking; toggle tumpuk tahun untuk bulan yang sama |
| V2 | Grafik batang Cancellation Rate per segmen pasar, toggle ke saluran distribusi | `segment_summary.json` | Urut menurun; label jumlah booking supaya persentase dari sampel kecil tidak menyesatkan |
| V3 | Sebaran lead time batal vs tidak batal (histogram per bin atau boxplot) | `leadtime_bins.json` | Garis penanda 90 hari |
| V4 | Heatmap bulan × hotel (atau bulan × tahun) Cancellation Rate | `monthly_by_hotel.json` | Skala warna sekuensial, aman buta warna |
| V5 | Sankey atau funnel: total booking menjadi Check-Out, Canceled, No-Show | `status_flow.json` | Dapat dipecah per hotel |
| V6 | Grafik area pendapatan terealisasi vs hilang per bulan | `monthly_revenue.json` | Satuan mata uang dataset; catat 2017 belum setahun penuh |
| V7 | Kombinasi batang volume booking dan garis ADR per bulan kalender | `seasonality.json` | Tanpa klaim harga optimal |
| V8 | Batang Cancellation Rate per tipe deposit | `deposit_summary.json` | Anotasi wajib: Non Refund 99,4% adalah pola janggal dalam data, bukan bukti sebab-akibat |
| V9 | Matriks atau Sankey kamar dipesan ke kamar diberikan | `room_mismatch.json` | Hanya booking tidak batal |
| V10 | Peta koroplet negara asal tamu | `country_summary.json` | Kode negara ISO 3 huruf perlu dipetakan ke ID peta; 488 baris negara kosong |
| V11 | Treemap atau donat porsi segmen dan saluran | `segment_summary.json` | Pelengkap V2 |

Filter global: hotel (City, Resort, Semua), tahun kedatangan, dan segmen pasar. Semua panel membaca satu state filter yang sama dan angka antarpanel harus konsisten.

## 8. Arsitektur dan alur data

Dashboard statis yang di-host di GitHub Pages. Proposal teknologi (boleh diubah tim): Vite dan JavaScript murni (modul ES) dengan D3 v7 yang di-pin versinya; pipeline data Python (pandas).

Pipeline `scripts/build_data.py` membaca `data/raw/hotels.csv` (tidak ikut dideploy) dan menulis JSON agregat ke `public/data/`. Browser tidak pernah memuat 119 ribu baris mentah. Ukuran total JSON dengan target di bawah 2 MB (batas template 10 MB untuk file ke D3; estimasi ini harus dikonfirmasi setelah pipeline jalan). Setiap berkas JSON memuat metadata (`generated_at`, jumlah baris sumber, aturan pembersihan).

Struktur repo yang disarankan: `data/raw/`, `scripts/`, `public/data/`, `src/` (komponen per panel), `docs/` (PRD, kamus data, hasil A1 sampai A6), `.agents/skills/` (skill agen yang ikut di-commit), `AGENTS.md` (aturan untuk agen, merujuk dokumen ini).

## 9. Kebutuhan non-fungsional

Layar target desktop 1280 px ke atas dengan tata letak tetap terbaca di 768 px. Warna aman buta warna dan kontras teks memadai; tooltip dan filter dapat dioperasikan dengan keyboard; tiap grafik punya judul, satuan, dan teks alternatif ringkas. Tidak ada angka yang ditulis tangan di kode; semuanya dari JSON hasil pipeline. Halaman memuat dalam waktu wajar di koneksi biasa (target internal tim, diukur dengan Lighthouse).

## 10. Aturan pembersihan data (usulan, dikonfirmasi Anggota 2 dan dicatat di A6)

| Temuan | Jumlah | Usulan |
|---|---|---|
| `company` kosong | 112.593 (94,3%) | Tidak dipakai sebagai dimensi |
| `agent` kosong | 16.340 (13,7%) | Tidak dipakai sebagai dimensi utama |
| `country` kosong | 488 | Kategori "Tidak diketahui" |
| `children` kosong | 4 | Isi 0 |
| Baris duplikat penuh | 31.994 | Tidak dihapus buta karena tidak ada ID booking; keputusan dicatat |
| `adr` ≤ 0 | 1.960 (minimum −6,38) | Nilai negatif dikeluarkan dari KPI uang dan ADR; nol dikecualikan dari rata-rata ADR |
| `adr` ekstrem | 1 baris 5.400 | Dikeluarkan dari KPI uang dan ADR |
| Nol malam menginap | 715 | Tetap dihitung sebagai booking, nilai uang 0 |
| Tanpa tamu | 180 | Tetap dihitung; catat |

## 11. Risiko dan batasan

Data tidak seimbang per musim dan tahun, jadi tren lintas tahun harus dibandingkan per bulan yang sama. `is_canceled` mencampur pembatalan dan no-show. Tipe deposit Non Refund tercatat batal 99,4%, pola yang janggal secara bisnis; dashboard menampilkannya sebagai pola data dengan anotasi, tanpa klaim penyebab. Dataset historis dari dua hotel di Portugal sehingga kesimpulan tidak digeneralisasi ke hotel lain. Syarat template "minimal 3 data relevan" belum terkonfirmasi oleh asdos karena file ini berupa satu tabel; bila ditolak, tim harus memecah menjadi tabel fakta dan dimensi atau mengganti dataset.

## 12. Peran dan alur kerja GitHub

Anggota 1 memegang PRD, kamus KPI, dan narasi wawasan. Anggota 2 memegang pipeline data, JSON, dan kamus data. Anggota 3 memegang komponen D3 dan interaksi. Anggota 4 memegang tata letak, palet warna, dan aksesibilitas.

Cabang `main` dilindungi dan hanya menerima perubahan lewat pull request yang ditinjau minimal satu anggota lain. Satu issue per panel (V0 sampai V11) dengan label prioritas Must, Should, Could. Pesan commit ringkas dan deskriptif.

## 13. Milestone

Tanggal diisi tim setelah tenggat dashboard diketahui (belum tercantum di dokumen yang kami miliki).

| Tahap | Isi | Keluaran |
|---|---|---|
| M0 | Setup repo, struktur, skill agen, `AGENTS.md` | Repo siap |
| M1 | Pipeline data dan kamus data | JSON agregat, angka KPI terverifikasi |
| M2 | Kartu KPI, V1, V2, V3, filter global | Prototipe pertama |
| M3 | V5, V6, lalu Should (V4, V7, V11) | Dashboard fungsional |
| M4 | Could bila waktu ada, polesan, audit aksesibilitas dan performa | Dashboard siap uji |
| M5 | Deploy GitHub Pages, dokumentasi, uji akhir | Rilis |

## 14. Kriteria penerimaan

Keenam KPI di dashboard sama dengan hasil hitung independen dari pandas untuk semua kombinasi filter. Tidak ada panel yang menampilkan angka berbeda untuk metrik yang sama. Total JSON di bawah 10 MB (target 2 MB). Setiap panel Must berfungsi di Chrome dan Firefox versi terbaru. Setiap grafik punya judul, satuan, dan keterangan sumber. Anotasi anomali Non Refund muncul bila V8 dibangun. Tidak ada data pribadi di repositori yang dipublikasikan.

## 15. Pertanyaan terbuka

Apakah asdos menerima dataset satu file dengan tabel dimensi buatan? Apa tenggat dashboard? Lisensi pada Data Card Kaggle apa? Apakah template mewajibkan D3.js murni atau boleh dipadukan dengan pustaka lain? Berapa batas lead time panjang yang dipakai tim, dan apa justifikasinya?

## Lampiran: skill agen yang disarankan (Antigravity)

Skill proyek ditaruh di `.agents/skills/<nama-skill>/` (jalur lama `.agent/skills` masih didukung) dan di-commit agar seluruh tim memakai versi yang sama. Antigravity membatasi anggaran token seluruh skill (sekitar 20.000 token), jadi pasang sedikit saja: Impeccable untuk tinjauan desain dan deteksi pola generik, skill `d3-viz` untuk kode D3, dan UI UX Pro Max bila perlu panduan palet dan jenis grafik. Tinjau isi SKILL.md dan skrip tiap skill sebelum dipakai.

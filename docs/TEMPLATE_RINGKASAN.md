# Ringkasan template Tugas 1 BI (Business Understanding dan KPI)

Ini ringkasan buatan tim dari file asli `Template_Tugas_1_BI_Business_Understanding_dan_KPI.docx`. Yang berlaku tetap file aslinya; taruh di folder ini. Bila ada beda, file asli menang. Agen tidak mengisi template.

## Aturan umum

Kolom putih diisi kelompok, kolom kuning khusus asisten atau dosen. Skenario organisasi ditulis sebagai asumsi, bukan fakta. Karena data bukan dari organisasi, tidak ada target internal: target KPI ditetapkan dari data historis sebelumnya di dataset sebagai pembanding (C3), dan **tidak boleh dikarang**. Satu dataset tidak boleh dipakai lebih dari satu kelompok. Cantumkan sumber dataset dan, bila memakai AI, isi D2. Pengumpulan: PDF terisi, diunggah ketua, batas awal Jumat 27 November 2026 pukul 23.59.

## Bagian A (dataset)

A1 identitas: judul sesuai Kaggle, tautan, pemilik dan lisensi sesuai Data Card, periode (ideal minimal 12 bulan), domain (contoh: ritel, perbankan, kesehatan, pendidikan, transportasi, pariwisata, SDM, energi, pertanian, layanan publik, dan lain-lain), tanggal pembaruan terakhir. A2 daftar tabel atau file, **minimal 3 data relevan**, dengan grain, jumlah baris, jumlah kolom, kolom kunci penghubung. A3 profil kolom: grain tabel utama, kolom waktu, minimal 3 dimensi kategorikal, minimal 2 ukuran numerik. A4 checklist enam butir: ukuran sekitar 200 baris dan 5 kolom per data dan minimal 3 data relevan; ada kolom waktu, kategori, ukuran numerik; dapat diturunkan ke minimal 5 KPI bermakna; konteks keputusan realistis; **informasi jelas dan tidak berisi data pribadi sensitif (nama, NIK, alamat lengkap)**; kualitas data cukup baik (missing dan duplikat boleh). A5 skor kelayakan 10 kriteria skala 0-1-2, minimal total 14 dari 20 (termasuk lisensi jelas dan tanpa data pribadi sensitif, dan ukuran akhir dashboard sebaiknya 10 MB atau kurang setelah agregasi). A6 risiko kualitas data.

## Bagian B (bisnis)

B1 organisasi dan skenario (asumsi) dan keterkaitan dengan kolom atau tabel. B2 persona pengguna dashboard. B3 masalah bisnis dan ruang lingkup. B4 satu sampai tiga tujuan strategis pola SMART dengan baseline dan target. B5 minimal 3 pertanyaan bisnis dan keputusan.

## Bagian C (KPI)

C1 kamus KPI, minimal 5, tandai Hasil atau Pendorong, lengkap dengan definisi, rumus, satuan, sumber, dimensi, target; hindari KPI pajangan seperti jumlah baris. C2 matriks keterlacakan tujuan, pertanyaan, KPI, kolom sumber, dengan uji dapat dihitung, mendukung tujuan, mengarah ke tindakan (Y atau T); KPI yang gagal dibuang. C3 target dari data historis, metode M1 rata-rata periode awal (3 atau 6 bulan pertama), M2 periode yang sama tahun sebelumnya, M3 persentil historis, M4 rata-rata historis penuh plus persentase perbaikan, M5 benchmark rujukan dengan sumber. C4 dimensi analisis yang dipakai (sebut kolom) dan KPI yang dibuang beserta alasan.

## Bagian D dan E

D1 checklist mandiri (termasuk: target tiap KPI dari data historis atau benchmark, bukan dikarang; tidak ada KPI pajangan; campuran hasil dan pendorong; tidak menyalin dashboard atau analisis dari Kaggle tanpa pengakuan; semua anggota memahami seluruh isi). D2 pernyataan penggunaan AI (alat, bagian yang dibantu, untuk apa). D3 pernyataan kelompok dan tanda tangan. E1 rubrik asdos: kelayakan dataset, keunikan, etika dan lisensi, skenario dan pengguna, masalah dan tujuan, pertanyaan bisnis, kamus KPI, keterlacakan.

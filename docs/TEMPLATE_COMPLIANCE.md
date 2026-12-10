# TEMPLATE_COMPLIANCE.md: kelayakan dataset terhadap template dan bukti yang harus disiapkan

Dokumen ini menyatakan seberapa jauh dataset Inside Airbnb Toronto (Sep 2026) memenuhi template Tugas 1, mana yang belum bisa dipastikan, dan bukti apa yang harus kamu hasilkan dari data. Kamu tidak mengisi template; kamu menyiapkan bukti untuk manusia. Status di bawah adalah **penilaian awal sebelum data diprofil**, bukan fakta. Perbarui setelah profiling dan tandai tiap baris Terverifikasi atau Tidak.

## Checklist A4 (enam butir)

| No | Ketentuan | Penilaian awal | Yang harus dibuktikan dari data |
|---|---|---|---|
| 1 | Sekitar 200 baris dan 5 kolom per data, minimal 3 data relevan | Kemungkinan besar Ya. Deskripsi Kaggle menyebut listing, ulasan, dan kalender | Daftar berkas nyata, jumlah baris dan kolom tiap berkas. Jika hanya ada 1 atau 2 berkas, tandai Sebagian atau Tidak |
| 2 | Ada kolom waktu, kategori, ukuran numerik | Ya, dengan catatan: riwayat waktu hanya di tanggal ulasan | Rentang tanggal ulasan (awal, akhir, jumlah bulan), kolom kategori dan numerik yang benar-benar terisi |
| 3 | Dapat diturunkan ke minimal 5 KPI bermakna | Ya (enam KPI di PRD) | Semua kolom yang dibutuhkan K1 sampai K6 ada dan cukup terisi |
| 4 | Konteks keputusan realistis | Ya, sebagai skenario asumsi | Tidak perlu data |
| 5 | Tidak berisi data pribadi sensitif (nama, NIK, alamat lengkap) | **Sebagian.** Berkas sumber memuat nama host dan reviewer serta teks ulasan | Daftar kolom yang berisi nama atau teks bebas (tanpa mencetak isinya) dan bukti bahwa pipeline membuangnya |
| 6 | Kualitas data cukup baik, missing dan duplikat boleh | Kemungkinan Ya | Persentase kosong per kolom utama, duplikat id, anomali harga |

## Skor A5 (0, 1, 2 per butir, minimal 14 dari 20)

Perkiraan awal 17 sampai 18, dengan butir 5 dan 8 sebagai yang paling rawan. Butir 1 ukuran, 2 kolom waktu, 3 tiga dimensi kategorikal, 4 dua ukuran numerik, 6 fakta dan dimensi, 7 skenario, 9 kualitas, dan 10 ukuran akhir diperkirakan 2. Butir 5 (lima KPI dapat diturunkan) bisa 1 bila target historis tidak bisa dibuat (lihat bawah). Butir 8 (lisensi jelas dan tanpa data pribadi sensitif) kemungkinan 1 karena ada nama di berkas sumber dan lisensi Kaggle belum dicek. Hasilkan **bukti** untuk tiap butir, bukan skor final; manusia yang mengisi skor.

## Lima risiko terhadap template (urut kepentingan)

1. **Target C3.** Template mewajibkan target tiap KPI dari data historis di dalam dataset (M1 sampai M4) atau benchmark bersumber (M5), dan melarang target karangan. Riwayat waktu hanya ada di tanggal ulasan; listings adalah potret satu waktu dan calendar berisi data ke depan. Jangan menetapkan nilai target apa pun sebelum tim memutuskan opsi A, B, atau C di PRD bagian 5. Yang boleh kamu lakukan: hitung baseline historis dari ulasan per bulan dan per tahun (K2, K3, dan versi berseri waktu dari K1 bila opsi A dipilih).
2. **Nama di berkas sumber.** Jangan pernah mengeluarkan kolom nama dan teks bebas. Bukti kepatuhan: `validate.py` memeriksa tidak ada kolom terlarang di JSON.
3. **Keunikan dataset** (satu dataset hanya untuk satu kelompok). Tidak bisa dicek dari data; urusan manusia dengan asdos.
4. **Lisensi.** Inside Airbnb menyatakan CC BY 4.0. Lisensi pada Data Card Kaggle tidak bisa dicek dari berkas data; manusia yang mencatatnya.
5. **Estimasi.** Okupansi dan pendapatan bukan data teramati. Template meminta KPI yang dapat dihitung dari kolom; estimasi dibenarkan hanya bila model, parameter, dan sumber asumsinya ditulis terang (PRD bagian 5).

## Bukti yang harus dihasilkan pada profiling

Selain `docs/data-profile.md`, tulis `docs/template-evidence.md` berisi, tanpa interpretasi: bahan A1 (periode data awal dan akhir menurut data, tanggal pembaruan terakhir menurut berkas), bahan A2 (tabel nama berkas, grain, jumlah baris, jumlah kolom, kolom kunci penghubung), bahan A3 (grain tabel utama, kolom waktu beserta format dan rentang, minimal tiga dimensi kategorikal beserta jumlah nilai unik, minimal dua ukuran numerik beserta satuan), bahan A4 dan A5 (bukti per butir seperti tabel di atas), dan bahan A6 (risiko kualitas data nyata: kolom dengan nilai kosong terbanyak, duplikat, format tanggal atau harga tidak konsisten, outlier, masing-masing dengan angka dan dampaknya pada KPI). Tandai setiap angka dengan nama berkas dan perintah atau skrip yang menghasilkannya.

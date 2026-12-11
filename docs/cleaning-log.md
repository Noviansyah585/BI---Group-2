# Cleaning Log: Pipeline Inside Airbnb Toronto (Sep 2026)

- Sumber folder: `..\dataset` (tidak di-commit ke git)
- Dihasilkan oleh: `scripts/build_data.py` pada `2026-12-11T15:40:34.712849Z`
- Parameter (`config.json`): `HOST_MULTI_THRESHOLD=2`, `REVIEW_RATE=0.5` (sensitivitas [0.3, 0.72]), `DEFAULT_STAY=3`, `OCC_CAP=0.7`, `PRICE_CAP=1630.54`

## Ringkasan Aturan Cleaning dan Dampak (Terverifikasi dari Skrip)

| Kolom / Berkas | Temuan | Keputusan | Alasan | Dampak (Jumlah Baris) |
|---|---|---|---|---:|
| `listings.id` | Duplikat ID listing | Cek duplikat; jika ada, simpan kemunculan pertama | Menjaga grain 1 baris = 1 listing unik | 0 baris dibuang |
| Kolom sensitif (`listings.csv`, `reviews.csv`) | 13 kolom sensitif di listings, 3 di reviews | Tidak dibaca (allowlist eksplisit) dan memakai `reviews_summary.csv` | Kepatuhan privasi (`AGENTS.md` aturan 5) | 100% dikecualikan dari seluruh JSON |
| `listings.price` kosong | Nilai kosong/NA | Dikeluarkan dari K3, K4, V5, V10; tetap dihitung di K1, K5, K6 | Harga tidak tersedia tidak boleh diisi angka rekaan | 5,290 listing |
| `listings.price <= 0` | Harga nol atau negatif | Dikeluarkan dari K3, K4, V5, V10 | Tidak valid untuk tarif malam | 0 listing |
| `listings.price > PRICE_CAP` (1630.54) | Outlier di atas persentil 99,5 | Dikeluarkan dari K3, K4, V5, V10; tetap dihitung di K1, K5, K6 | Mencegah distorsi ekstrem pada estimasi pendapatan & histogram | 84 listing |
| `listings.minimum_nights` kosong | Nilai kosong | Diisi `DEFAULT_STAY` (3 malam) khusus untuk rumus K2 | Mencegah nilai `NaN` pada estimasi okupansi tanpa membuang listing | 51 listing |
| `listings.availability_365` | Cek rentang `0..365` | Nilai di luar `0..365` dikeluarkan dari K5 & V6 | Ketersediaan tahunan harus pada rentang 0–365 hari | 0 listing |
| `listings.number_of_reviews_ltm` kosong | Cek nilai kosong | Dianggap `0` | Sesuai PRD bagian 9 | 0 listing |
| `listings.license` | Kosong / STR / Exempt / Lainnya | Diklasifikasikan ke 4 kategori netral tanpa mencetak nomor lisensi | K6 & V7 memakai bahasa netral & menjaga privasi | 10,222 tanpa nomor tercantum |
| `reviews_summary.date` | Cek tanggal tidak valid / melebihi `last_scraped` | Baris tidak valid atau di masa depan dibuang | Menjaga integritas tren bulanan V1 | 0 baris dibuang; 0 tanpa ID listing |
| `calendar.csv` | Tidak ada kolom `price` / `adjusted_price` | Hanya agregasi `% hari tersedia` & rata-rata `minimum_nights` harian (V9) | Menyesuaikan skema aktual berkas Kaggle (`8.048.251` baris diproses streaming) | 8,048,251 baris diagregasi ke 366 hari |

## Penanganan Data Besar (Alasan Arsitektur)

`calendar.csv` (278,20 MB, 8.048.251 baris) dan `reviews_summary.csv` (17,39 MB, 729.202 baris) diproses secara **streaming baris per baris** menggunakan pustaka standar Python `csv.reader`, sehingga penggunaan memori tetap rendah tanpa ketergantungan eksternal tambahan.

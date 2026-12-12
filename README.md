# Dashboard BI Inside Airbnb Toronto (Sep 2026)

Proyek Tugas 1 Business Intelligence (Kelas B, ITK Sistem Informasi): pipeline data Python (streaming, bebas data pribadi) + kontrak JSON kubus agregat + dashboard statis **Vite + vanilla JS + D3.js v7**.

> **Status saat ini (12 Desember 2026):** Pipeline data, validasi independen, dan seluruh panel dashboard **Must (V0–V4) & Should (V5–V8)** berbasis **Vite + vanilla JS + D3.js v7** sudah selesai dibangun dengan tata letak sidebar gelap yang dapat dilipat (*collapsible*), kanvas putih menyatu, 6 KPI dengan acuan target M3, peta choropleth kartografis 140 wilayah (`V2`), serta peringkat seluruh wilayah yang dapat di-scroll (`V3`), dan lulus `npm run check` (`validate.py` + `vite build`). Panel Could (V9–V11) belum dibangun sesuai lingkup awal.

Jalankan dashboard lokal setelah `npm install`:
```powershell
npm run dev
```

---

## 1. Sumber Data & Privasi

- **Sumber**: Inside Airbnb Toronto, snapshot September 2026 (`2026-09-17` s.d. `2026-09-18`), via Kaggle (`vladimirkondratev/inside-airbnb-toronto-sep-2026`). Atribusi wajib di tiap grafik: **`Sumber: Inside Airbnb, Toronto, Sep 2026 (CC BY 4.0), diolah`**.
- **CSV mentah tidak di-commit**: folder `data/raw/` dan `DATA/` ada di `.gitignore`. Letakkan berkas CSV Kaggle secara lokal di `DATA/` (atau `data/raw/`) sebelum menjalankan pipeline.
- **Privasi keras (`AGENTS.md` aturan 5)**: seluruh skrip hanya membaca kolom *allowlist* eksplisit. Kolom `host_name`, `host_about`, `reviewer_name`, `reviewer_id`, `comments`, `host_id`, `host_profile_id`, URL, teks bebas, koordinat listing individual, dan nomor lisensi asli tidak pernah diekspor ke JSON maupun log.

---

## 2. Cara Menjalankan Pipeline & Validasi

Prasyarat: **Python 3.10+** (hanya pustaka standar Python — tanpa `pip install`) dan **Node.js 18+**.

```powershell
# 1. Pasang dependensi frontend (Vite dan D3 v7)
npm install

# 2. (Opsional) Profil seluruh berkas CSV mentah secara streaming
python scripts/profile.py --input-dir DATA

# 3. Bangun seluruh 12 berkas agregat ke public/data/ + docs/cleaning-log.md
python scripts/build_data.py --input-dir DATA --config config.json --out public/data

# 4. Validasi kontrak, invarian, audit privasi, & uji silang SQLite independen
npm run validate
```

*(Bila ingin menguji mode data contoh / mock dengan banner `"DATA CONTOH (MOCK)"`, jalankan `python scripts/make_mock_data.py --out public/data --seed 42`, lalu jalankan kembali `scripts/build_data.py` untuk mengembalikan data nyata.)*

---

## 3. Keluaran Data di `public/data/` (12 Berkas, 1,57 MB)

Lihat skema lengkap di [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md):

| Berkas | Panel | Isi |
|---|---|---|
| `meta.json` | Global | Status `mock`, parameter model dari `config.json`, acuan target M3, periode, atribusi, ringkasan cleaning |
| `cube_listings.json` | V0, V2, V3, V4, V5 | Kubus aditif `room_type × host_segment × neighbourhood` + `price_bins` (lebar bin 20) |
| `neighbourhoods.geojson` | V2 | Geometri poligon 140 wilayah resmi Toronto (kompresi 4 desimal, 818,6 KB, 100% cocok `neighbourhood_cleansed`) |
| `monthly_reviews.json` | V1 | Aktivitas ulasan bulanan (`ym × room_type × host_segment`, 2010–2026) |
| `host_segments.json` | Cadangan V4 | Porsi listing & estimasi pendapatan per pita jumlah listing host (`1`, `2-3`, `4-9`, `10+`) |
| `hist_price.json` | Cadangan V5 | Histogram harga per malam (`0 < price <= 1630.54`, bin 20) |
| `hist_availability.json` | V6 | Histogram `availability_365` (bin 30 hari; batas 90 & 180 hari) |
| `license_summary.json` | V7 | Status registrasi lisensi dalam 4 kategori netral |
| `property_composition.json` | V8 | Komposisi `room_type × property_group` untuk treemap |
| `calendar_forward.json` | V9 (Could) | Persentase hari tersedia & rata-rata `minimum_nights` 366 hari ke depan (tanpa kolom harga) |
| `price_occupancy_grid.json` | V10 (Could) | Grid agregat harga × estimasi okupansi |
| `review_scores.json` | V11 (Could) | Rata-rata `review_scores_rating` per wilayah/tipe kamar |

---

## 4. Ringkasan Dokumen Kunci di `docs/`

- [docs/PANDUAN_TIM.md](docs/PANDUAN_TIM.md) — **Mulai dari sini (Panduan Lengkap Tim)**: alur data, arti 6 KPI, penjelasan panel V0–V8, pembagian peran, cara run, dan bekal tanya jawab.
- [docs/PRD.md](docs/PRD.md) — Spesifikasi KPI K1–K6, panel V0–V11, dan risiko (sumber kebenaran).
- [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md) — Kontrak struktur JSON untuk pengembangan UI D3.js.
- [docs/data-profile.md](docs/data-profile.md) — Profil terverifikasi 7 berkas Inside Airbnb Toronto.
- [docs/data-profile-vs-prd.md](docs/data-profile-vs-prd.md) — Perbandingan data nyata vs asumsi PRD.
- [docs/template-evidence.md](docs/template-evidence.md) — Bukti faktual untuk pengisian Template Tugas 1 (A1–A6).
- [docs/cleaning-log.md](docs/cleaning-log.md) — Log aturan pembersihan dan jumlah baris terdampak.
- [docs/data-dictionary.md](docs/data-dictionary.md) — Kamus kolom sumber, kolom terlarang, dan kolom turunan.
- [docs/PROGRESS.md](docs/PROGRESS.md) — Status tahap pengerjaan dan usulan keputusan tim.

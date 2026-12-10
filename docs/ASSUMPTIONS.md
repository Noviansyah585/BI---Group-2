# ASSUMPTIONS.md: Catatan Asumsi Teknis (Inside Airbnb Toronto, Sep 2026)

Dokumen ini mencatat asumsi teknis yang diambil selama perombakan pipeline & kontrak data Inside Airbnb Toronto (sebelum desain visualisasi baru dikerjakan).

1. **Mata uang harga (`CAD`)**: Berkas `listings.csv` mencantumkan simbol `$` pada 16.760 harga valid. Atas keputusan tim (sesuai lokasi Toronto dan dokumentasi Inside Airbnb bahwa harga memakai mata uang lokal), label mata uang di `config.json` dan dashboard ditetapkan menjadi `"CAD"`.
2. **Batas atas harga (`PRICE_CAP = 1630.54`)**: Mengikuti usulan PRD bagian 5 (persentil 99,5 harga valid hasil `scripts/profile.py`, memotong 84 listing outlier tertinggi hingga `$9.049,10`). Dapat diubah kapan saja lewat `config.json` lalu menjalankan ulang `scripts/build_data.py`.
3. **Penanganan 51 baris `minimum_nights` kosong**: Diisi `DEFAULT_STAY = 3` khusus dalam rumus K2 (`stay = max(DEFAULT_STAY, minimum_nights)`) agar listing tersebut tetap terhitung pada K2 tanpa membuang baris.
4. **Penyembunyian sel wilayah `n < 5` vs konsistensi total**: `cube_listings.json` menyimpan seluruh hitungan agregat non-PII (0 kolom sensitif, 0 koordinat listing) agar total KPI kota Toronto selalu sama persis dengan 22.050 listing (`validate.py` toleransi 0). Aturan penyembunyian `n < 5` diterapkan pada lapisan tampilan tingkat wilayah (V2, V3, V11) dengan label `"n < 5, disembunyikan"`.
5. **Ruang lingkup filter V1 (`monthly_reviews.json`)**: Dimensi V1 adalah `ym × room_type × host_segment` (192,5 KB) agar ukuran total JSON tetap jauh di bawah 3 MB. UI V1 wajib menyatakan `"tidak terpengaruh filter wilayah"` sesuai PRD bagian 6 & 8.
6. **Jalur data mentah (`DATA/` dan `data/raw/`)**: Karena tim menaruh CSV di `DATA/`, kedua folder dimasukkan ke `.gitignore`, dan skrip `profile.py`, `build_data.py`, serta `validate.py` otomatis mendukung keduanya.
7. **Status visualisasi (`src/` & `index.html`)**: Atas instruksi pengguna, berkas UI visualisasi lama **tidak diubah** pada tahap ini karena desain dashboard Inside Airbnb Toronto akan dikerjakan langsung oleh Claude berdasarkan `docs/DATA_CONTRACT.md` dan `public/data/*.json`.
8. **Audit keamanan skill**: `.agents/skills/impeccable` (Apache-2.0, tanpa folder `scripts/` peluncur biner eksternal) dan `.agents/skills/d3-viz` (tanpa file `LICENSE` di repo sumber) tetap terpasang sejak tahap sebelumnya.

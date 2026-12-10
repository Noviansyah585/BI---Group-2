# AGENTS.md: aturan untuk agen AI di repo ini

Proyek ini adalah Tugas 1 Business Intelligence (Kelas B, ITK Sistem Informasi): dashboard BI D3.js untuk dataset Inside Airbnb Toronto (Sep 2026). Kamu pembantu pengembangan, bukan pengambil keputusan. Keputusan ada di tim.

## Baca dulu, urut

1. `docs/PROJECT_CONTEXT.md` (tugas, tujuan, dataset, keputusan, batasan)
2. `docs/PRD.md` (spesifikasi, KPI, panel V0 sampai V11, kontrak data, kriteria penerimaan)
3. `docs/PROGRESS.md` (status; perbarui setiap selesai satu pekerjaan)
4. `docs/template/` (ringkasan dan template asli; aturan penilaian)
5. `docs/TEMPLATE_COMPLIANCE.md` (kelayakan dataset terhadap template, risiko, bukti yang harus disiapkan)
6. `docs/KUALITAS_KERJA_AGEN.md` (cara bekerja teliti, status klaim, format laporan akhir; berlaku setiap sesi)
7. `WORKFLOW.md` dan `SKILLS.md` bila relevan

## Aturan keras

1. Jangan mengarang angka. Setiap angka di dashboard berasal dari JSON hasil `scripts/build_data.py`. Jangan menulis angka KPI manual di kode, teks, atau dokumen. Angka di PRD yang bertanda **[BELUM TERVERIFIKASI]** belum boleh dipakai sebagai fakta.
2. Jangan mengubah daftar KPI, rumus, parameter model, atau ruang lingkup di PRD. Usulan perubahan ditulis di `docs/PROGRESS.md` bagian "Usulan perubahan" lalu berhenti menunggu persetujuan manusia.
3. Jangan mengisi dokumen template (bagian A sampai E, pernyataan AI, pernyataan kelompok). Itu dikerjakan manusia. Kamu hanya menyiapkan bahan angka yang diverifikasi.
4. Tetap pakai D3.js v7 dengan Vite dan vanilla JS. Jangan ganti library chart.
5. **Privasi:** jangan pernah membaca, mencetak, menyimpan, atau mengeluarkan kolom `host_name`, `host_about`, `reviewer_name`, `reviewer_id`, `comments`, `host_id`, atau URL gambar ke JSON, log, atau dokumen. Baca CSV dengan `usecols` eksplisit tanpa kolom itu. Jangan menampilkan peringkat host individual atau koordinat listing individual. Sembunyikan sel agregat dengan n < 5.
6. **Data mentah:** `data/raw/` ada di `.gitignore`. Jangan commit CSV mentah atau turunannya yang berisi baris listing, ulasan, atau kalender. Hanya JSON agregat di `public/data/` yang boleh di-commit. Jangan mengubah file di `data/raw/`.
7. Jangan mengunduh data dari situs lain atau men-scrape apa pun. Data diberikan manual oleh tim di `data/raw/`.
8. Okupansi dan pendapatan adalah **estimasi**; selalu berlabel "Estimasi" dengan penjelasan model. Jangan menyebut listing atau host "ilegal", "pelanggar", atau "tidak berizin". Gunakan "berpotensi komersial" dan "tidak tercantum nomor lisensi".
9. Mata uang harga belum terverifikasi. Tulis "CAD (asumsi)" sampai profiling mengonfirmasi, lalu perbarui.
10. Jangan memasang skill, paket, atau dependensi di luar `SKILLS.md`, PRD, dan `requirements.txt` yang disetujui tanpa izin. Baca SKILL.md dan skripnya sebelum mengaktifkan skill.
11. Selama data nyata belum tersambung, dashboard memakai data contoh dan wajib menampilkan banner "DATA CONTOH (MOCK)".
12. Setiap grafik memuat baris sumber "Sumber: Inside Airbnb, Toronto, Sep 2026 (CC BY 4.0), diolah".

## Cara bekerja

Satu pekerjaan, satu cabang, satu pull request. Setelah selesai: jalankan `python scripts/validate.py` bila ada, perbarui `docs/PROGRESS.md`, lalu laporkan apa yang berubah, apa yang belum, dan hal yang kamu ragukan. Bila instruksi pengguna bertentangan dengan berkas ini atau PRD, tanyakan dulu. Gambar mockup di `docs/design/` (bila ada) hanya acuan tata letak dan gaya; PRD yang utama. Bila data nyata berbeda dari asumsi PRD, laporkan perbedaannya, jangan menyesuaikan diam-diam.

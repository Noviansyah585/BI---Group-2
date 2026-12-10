# SKILLS.md: skill agen untuk proyek Dashboard BI Inside Airbnb Toronto

Dokumen ini untuk **agen AI (Antigravity)** dan tim. Rujukan utama proyek tetap `docs/PRD.md`. Skill hanya membantu cara membangun, dan tidak boleh mengubah KPI, angka, atau ruang lingkup di PRD.

Informasi di bawah diperiksa dari halaman repo, `skills.sh`, dan dokumentasi resmi Antigravity pada 5 sampai 6 Desember 2026. Hal yang belum terverifikasi ditandai **(belum terverifikasi)**.

## Aturan pemasangan

Skill proyek dipasang di `<root-repo>/.agents/skills/<nama-skill>/` (jalur lama `.agent/skills/` masih didukung) dan **di-commit ke GitHub** agar seluruh anggota memakai versi yang sama. Antigravity membagi anggaran sekitar 20.000 token untuk semua skill, dan isi SKILL.md di atas 24.000 byte dipotong saat dimuat. Karena itu **pasang hanya skill pada daftar di bawah, jangan menambah skill lain** tanpa persetujuan tim.

## Daftar skill yang dipasang

| No | Skill | Wajib? | Fungsi dalam proyek | Lisensi |
|---|---|---|---|---|
| 1 | `impeccable` | Ya | Tinjauan desain (`critique`, `audit`, `polish`) dan deteksi pola desain generik ala AI | Apache-2.0 |
| 2 | `d3-viz` | Ya | Panduan menulis kode D3.js: grafik kustom, transisi, interaksi, peta | Tidak tertera di halaman yang diperiksa; cek file LICENSE di repo |
| 3 | `ui-ux-pro-max` | Opsional | Panduan palet warna, pasangan font, dan jenis grafik | MIT |

### 1. Impeccable (wajib)

Sumber: https://github.com/pbakaus/impeccable. Antigravity tercantum sebagai agen yang didukung.

```bash
# dari root repo proyek
npx impeccable install
# reload Antigravity, lalu jalankan:
/impeccable init
```

Setelah pemasangan, pastikan folder `impeccable` berada di `.agents/skills/`. Bila terpasang di folder agen lain (misalnya `.claude/`), salin folder `impeccable` ke `.agents/skills/impeccable/`. Cara manual: salin `skills/impeccable` dari repo ke `.agents/skills/`.

### 2. d3-viz (wajib)

Sumber: https://github.com/chrisvoncsefalvay/claude-d3js-skill (halaman: https://skills.sh/chrisvoncsefalvay/claude-d3js-skill/d3-viz).

```bash
npx skills add https://github.com/chrisvoncsefalvay/claude-d3js-skill --skill d3-viz
```

**Belum terverifikasi** apakah CLI di atas menulis ke jalur Antigravity. Setelah perintah selesai, cek bahwa file `.agents/skills/d3-viz/SKILL.md` ada. Jika tidak ada: `git clone` repo ke folder sementara di luar repo proyek, cari folder berisi `SKILL.md` bernama `d3-viz`, lalu salin ke `.agents/skills/d3-viz/`. Periksa juga file LICENSE di repo sumber dan catat hasilnya di bagian bawah dokumen ini.

### 3. UI UX Pro Max (opsional)

Sumber: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill. Pasang hanya bila Anggota 4 membutuhkan panduan palet dan tipografi; fungsinya sebagian tumpang tindih dengan Impeccable. Butuh Python 3 untuk skrip pencarian di dalamnya.

```bash
npm install -g ui-ux-pro-max-cli
uipro init --ai antigravity
```

Perintah di atas memasang ke `.agents/skills/ui-ux-pro-max/`. **Jangan** memakai opsi `--global`: halaman repo menyebut lokasi global `~/.agents/skills/`, sedangkan dokumentasi Antigravity menyebut jalur global `~/.gemini/config/skills/`, jadi hasilnya belum pasti terbaca.

## Pemeriksaan keamanan sebelum diaktifkan

Skill adalah instruksi dan kadang skrip yang dijalankan di komputer anggota tim. Sebelum mengaktifkan setiap skill, agen harus membaca `SKILL.md` dan semua berkas di `scripts/` miliknya, lalu melaporkan ke tim bila ada yang mengunduh dan menjalankan kode dari luar, membaca berkas di luar repo proyek, atau mengirim data ke layanan eksternal. Jangan menjalankan skrip skill dengan hak akses lebih dari yang diperlukan. Catat versi atau commit yang dipasang.

## Cara memakai skill selama pengembangan

Gunakan `d3-viz` saat menulis atau mengubah komponen grafik di `src/`. Gunakan `impeccable` setelah satu panel selesai, dengan `/impeccable critique` untuk tinjauan UX dan `/impeccable audit` untuk kualitas teknis, lalu `/impeccable polish` sebelum rilis. Gunakan `ui-ux-pro-max` hanya untuk memilih palet dan jenis grafik di awal. Hasil skill tidak boleh bertentangan dengan PRD: angka dashboard hanya boleh berasal dari JSON hasil `scripts/build_data.py`, grafik harus aman buta warna, dan anotasi catatan metodologi estimasi wajib pada setiap panel yang memakai KPI estimasi.

## Prompt untuk ditempel ke Antigravity

> Baca `docs/PRD.md` dan `SKILLS.md` di repo ini. Pasang skill `impeccable` dan `d3-viz` ke `.agents/skills/` sesuai langkah di SKILLS.md (dan `ui-ux-pro-max` hanya jika saya minta). Jangan memasang skill lain. Sebelum mengaktifkan tiap skill, baca SKILL.md dan skripnya dan laporkan hal yang mencurigakan. Setelah selesai, tampilkan daftar isi `.agents/skills/` dan konfirmasi bahwa `SKILL.md` tiap skill terdeteksi. Jangan mengubah file selain `.agents/skills/`.

## Catatan verifikasi (diisi tim)

| Skill | Versi/commit terpasang | Tanggal pasang | Hasil cek LICENSE | Diperiksa oleh |
|---|---|---|---|---|
| impeccable | | | | |
| d3-viz | | | | |
| ui-ux-pro-max | | | | |

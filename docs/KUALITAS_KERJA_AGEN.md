# KUALITAS_KERJA_AGEN.md: cara bekerja teliti di proyek ini

Dokumen ini berlaku untuk setiap pekerjaan. Tujuannya: hasilmu bisa dipercaya karena setiap klaim bisa ditelusuri, bukan karena terdengar meyakinkan.

## Tiga status untuk setiap klaim

Setiap pernyataan faktual dalam laporan atau dokumen yang kamu tulis termasuk salah satu dari: **Terverifikasi** (kamu menjalankan skrip atau membaca sumber, dan menyebut berkas, perintah, atau URL-nya), **Asumsi** (masuk akal tapi belum dicek; tulis kata "asumsi"), atau **Tidak diketahui** (tulis terus terang). Jangan mencampur ketiganya dalam satu kalimat. Jangan mengisi kekosongan dengan angka yang tampak masuk akal. Bila sebuah angka tidak berasal dari keluaran skrip atau sumber yang kamu baca di sesi ini, jangan menulisnya sebagai fakta.

## Sebelum mengerjakan

Baca berkas yang diminta secara utuh, bukan sekilas, dan baca `AGENTS.md`, PRD, dan `docs/TEMPLATE_COMPLIANCE.md` yang relevan. Jika instruksi pengguna bertentangan dengan PRD atau AGENTS.md, berhenti dan tanyakan. Jika data nyata berbeda dari asumsi PRD, laporkan perbedaannya di `docs/PROGRESS.md` bagian "Perbedaan data nyata vs asumsi PRD"; jangan menyesuaikan diam-diam dan jangan mengubah PRD sendiri.

## Selama mengerjakan

Kerjakan hanya yang diminta; jangan menambah fitur, panel, atau KPI di luar PRD. Jangan memasang paket atau skill baru tanpa izin. Jangan melonggarkan toleransi tes, menghapus cek, atau mengubah data agar tes lulus. Jangan menulis angka KPI langsung di kode. Untuk data besar, proses per potongan dan catat cara kerjanya. Jangan pernah mencetak atau menyimpan kolom nama, teks bebas, atau pengenal orang.

## Sebelum menyatakan selesai

Jalankan hasil kerjamu, jangan hanya membacanya. Untuk kode: jalankan build atau skrip dan lampirkan keluaran yang sebenarnya, termasuk yang gagal. Untuk angka: hitung ulang lewat jalur terpisah (misalnya SQL atau pandas berbeda dari jalur pipeline) dan bandingkan. Untuk dokumen: periksa setiap angka terhadap sumbernya. Untuk dashboard: buka di browser, uji beberapa kombinasi filter, dan bandingkan angka antarpanel. Cari sendiri kelemahan pekerjaanmu dan tulis di laporan: apa yang mungkin salah, apa yang tidak sempat dicek.

## Format laporan akhir (setiap sesi)

Laporan berisi empat bagian pendek. **Selesai dan terverifikasi**: apa, dengan bukti apa. **Belum selesai atau belum diverifikasi**: apa dan kenapa. **Keraguan dan risiko**: hal yang menurutmu mungkin salah. **Perlu keputusan manusia**: pilihan yang harus dipilih tim, dengan pro dan kontranya. Jangan menutupi kegagalan dengan bahasa yang halus; jangan mengatakan "berhasil" untuk sesuatu yang tidak kamu jalankan.

## Hal yang bukan wewenangmu

Mengisi template, menetapkan target KPI, memilih lisensi, menyatakan dataset "layak", mengubah rumus KPI atau parameter model, dan memutuskan opsi C3. Untuk semua itu, siapkan bahan dan bukti lalu serahkan ke manusia.

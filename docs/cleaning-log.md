# Cleaning Log: Pipeline Data Hotel Booking

- Sumber CSV: `DATA\hotel_bookings.csv`
- Dibuat pada: `2026-12-06T12:18:42.498201Z`
- Baris dibaca: **119,390** | Baris dibuang: **0**

## Ringkasan Aturan Pembersihan dan Dampak

| Kolom / Aspek | Temuan (jumlah baris) | Keputusan | Alasan |
|---|---:|---|---|
| Baris duplikat penuh | 31,994 | Tidak dihapus | Tidak ada kolom ID booking unik sehingga baris identik dapat mewakili reservasi terpisah |
| `adr < 0` | 1 | Nilai booking = 0; dikeluarkan dari `adr_sum_co` & `adr_n_co` | Harga negatif tidak valid untuk pendapatan maupun rata-rata ADR |
| `adr > 1000` (ekstrem) | 1 | Nilai booking = 0; dikeluarkan dari `adr_sum_co` & `adr_n_co` | Outlier ekstrem (mis. 5.400) mendistorsi KPI uang dan ADR |
| `adr == 0` | 1,959 | Nilai booking = 0; dikeluarkan dari `adr_sum_co` & `adr_n_co` | Tarif nol tidak dihitung dalam rata-rata ADR sesuai kontrak |
| Nol malam menginap (`weekend + week == 0`) | 715 | Tetap dihitung sebagai booking; nilai booking = 0 | Tetap merupakan catatan reservasi historis |
| Tanpa tamu (`adults + children + babies == 0`) | 180 | Tetap dihitung sebagai booking | Dicatat sebagai anomali data tanpa menghapus baris |
| `company` kosong / NULL | 112,593 | Tidak dipakai sebagai dimensi | Mayoritas kosong sehingga tidak dimasukkan ke kubus |
| `agent` kosong / NULL | 16,340 | Tidak dipakai sebagai dimensi | Di luar lingkup dimensi kubus kontrak data |
| `country` kosong / NULL | 488 | Tidak dipakai di kubus saat ini | Panel peta negara berada di luar lingkup Must & Should |
| `children` kosong / NA | 4 | Tidak dipakai di kubus (diperlakukan 0 saat cek tamu) | Tidak memengaruhi enam KPI utama |

## Verifikasi Total Populasi

- Total bookings: **119,390**
- Check-Out: **75,166**
- Canceled (`is_canceled = 1`): **44,224** (43,017 Canceled + 1,207 No-Show)
- Cancellation Rate: **37.04%**

# KONTRAK DATA

Tiga berkas di public/data/. Semua berupa JSON.

1. meta.json
```json
{
  "generated_at": "ISO-8601",
  "is_mock": true,
  "sampled": false,
  "scale": 1,
  "source_rows": 119390,
  "rows_used": 119390,
  "period": { "from": "2015-07", "to": "2017-08" },
  "targets": {
    "cancellation_rate": null,
    "pendapatan_hilang": null,
    "realized_revenue": null,
    "lead_time_avg": null,
    "adr": null,
    "lead_long_share": null
  },
  "notes": ["teks bebas, mis. aturan pembersihan yang dipakai"]
}
```
scale = jumlah baris populasi / jumlah baris yang dipakai (1 bila data penuh).

2. cube.json: larik objek. Grain: hotel x year x month x segment x channel. Hanya kombinasi yang punya booking yang ditulis.
```json
{
  "hotel": "City Hotel" | "Resort Hotel",
  "year": 2015 | 2016 | 2017,
  "month": 1..12,
  "ym": "YYYY-MM",
  "segment": "Online TA" | "Offline TA/TO" | "Groups" | "Direct" | "Corporate" | "Complementary" | "Aviation" | "Undefined",
  "channel": "TA/TO" | "Direct" | "Corporate" | "GDS" | "Undefined",
  "bookings": int,            // jumlah booking
  "canceled": int,            // is_canceled = 1 (termasuk no-show)
  "no_show": int,             // reservation_status = No-Show
  "check_out": int,           // reservation_status = Check-Out
  "lead_sum_all": number,     // jumlah lead_time seluruh booking
  "lead_sum_canceled": number,// jumlah lead_time booking canceled = 1
  "lead_long": int,           // jumlah booking lead_time > 90
  "rev_lost": number,         // jumlah nilai booking canceled = 1
  "rev_realized": number,     // jumlah nilai booking Check-Out
  "adr_sum_co": number,       // jumlah adr booking Check-Out dengan adr > 0
  "adr_n_co": int             // jumlah booking Check-Out dengan adr > 0
}
```
Nilai booking = adr x (stays_in_weekend_nights + stays_in_week_nights), hanya bila 0 <= adr <= 1000; selain itu nilai 0.
Invarian: bookings = check_out + canceled; canceled >= no_show; lead_long <= bookings; adr_n_co <= check_out.

3. leadtime_bins.json: larik objek. Grain: hotel x year x segment x canceled x bin.
```json
{
  "hotel": "...", "year": 2015..2017, "segment": "...",
  "canceled": 0 | 1,
  "bin_start": 0 | 30 | 60 | ... | 360,
  "count": int
}
```
Bin lebar 30 hari; bin terakhir (bin_start = 360) berarti 360 hari atau lebih. Garis penanda 90 hari jatuh di batas bin.
Jumlah count untuk satu kombinasi (hotel, year, segment, canceled) harus sama dengan jumlah bookings pada cube untuk kombinasi itu.

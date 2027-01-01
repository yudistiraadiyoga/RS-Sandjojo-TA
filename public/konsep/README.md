# Gambar halaman Konsep

Taruh gambar di folder ini dengan nama persis di bawah, lalu jalankan `npm run build`. Gambar langsung menggantikan tempat kosongnya; kode tidak perlu diubah. Selain `.webp`, akhiran `.jpg`, `.png`, dan `.avif` juga dikenali.

| Berkas | Tempat tampil | Ukuran yang disarankan |
| --- | --- | --- |
| `transformasi-kawasan.webp` | Bentuk, Transformasi Kawasan | 1920 × 1080 |
| `transformasi-massa-1.webp` sampai `transformasi-massa-5.webp` | Bentuk, tombol Langkah 1 sampai 5 | 1920 × 1080 |
| `konsep-massa.webp` | Bentuk, Konsep Massa | 1920 × 1080 |
| `zoning.webp` | Orientasi & View, Zoning | 1920 × 1080 |
| `terintegrasi-fk.webp` | Orientasi & View, Terintegrasi FK | 1920 × 1080 |
| `fasad.webp` | Fasad | 1920 × 1080 |
| `denah-berwarna-block-plan.webp` | Tata Ruang, Denah Berwarna | A3 mendatar, lebar 2800 |
| `denah-berwarna-basement.webp`, `denah-berwarna-semi-basement.webp`, `denah-berwarna-ground-floor.webp` | Tata Ruang, Denah Berwarna | A3 mendatar, lebar 2800 |
| `denah-berwarna-lantai-1.webp` sampai `denah-berwarna-lantai-7.webp` | Tata Ruang, Denah Berwarna | A3 mendatar, lebar 2800 |
| `denah-berwarna-roof-top.webp` | Tata Ruang, Denah Berwarna | A3 mendatar, lebar 2800 |
| `ruang-pendidikan-<ruang>.webp` | Tata Ruang, Ruang Pendidikan | 1800 × 1200 |

Nilai `<ruang>`: `l7-aud`, `l7-edu`, `l7-osce`, `l6-library`, `l1-coas`, `gf-library`, `f6-aud200`, `f6-aud100`, `f6-diskusi`, `f4-selatan`, `f3-selatan`, `f2-mikro`, `f1-komputer`, `fg-anatomi`, `fg-museum`.

Nama langkah, keterangan, dan jumlah langkah diatur di `src/data/pendingAssetsConfig.js`.

Berkas `model-*.webp` dibuat oleh `npm run build:views` dari model 3D. Jalankan perintah itu lagi setelah model eksterior berubah.

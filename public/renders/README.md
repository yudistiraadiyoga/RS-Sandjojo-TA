# Hasil render

Taruh gambar di folder ini dengan nama persis di bawah, lalu jalankan `npm run build`. Selain akhiran yang tertulis, `.webp`, `.jpg`, `.png`, dan `.avif` juga dikenali.

| Berkas | Tempat tampil | Ukuran yang disarankan |
| --- | --- | --- |
| `a3-01.webp` sampai `a3-05.webp` | Galeri Render di halaman Visualisasi 3D | A3 mendatar (1,414 : 1), lebar 2400 |
| `render_<id instalasi>.jpg` | Kartu Hasil Render pada Select Instalasi | 3 : 2, lebar 1800 |

`a3-01` tampil paling besar. Judul dan keterangan galeri diatur di `src/data/pendingAssetsConfig.js`.

Nama berkas untuk setiap instalasi tertulis pada kartunya, pada kunci `suggestedFile` di `src/data/hospitalFloors.js`, `parkingFloors.js`, dan `fkFloors.js`, serta di tombol "Panduan mengganti aset" di kaki halaman. Contoh: `render_gf_ugd.jpg`.

# Website presentasi RS Pendidikan Sandjojo Soegijapranata

Website presentasi tugas akhir Putri Pramesti Ferari (61200528), Arsitektur UKDW. Isinya model 3D yang bisa dijelajahi per lantai, denah CAD, dan penjelasan 56 instalasi rumah sakit serta 41 ruang Gedung FK.

Dibangun dengan Vite, JavaScript biasa, dan Three.js.

## Menjalankan

Perlu [Node.js](https://nodejs.org) versi 20 atau lebih baru.

```bash
npm install      # sekali saja
npm run dev      # membuka http://localhost:5173
```

Di Windows, klik dua kali `start-latihan.bat` setelah `npm install`.

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Server lokal, halaman diperbarui saat berkas disimpan |
| `npm run check` | Memeriksa data, gambar, dan nama node model 3D |
| `npm run build` | Membuat versi siap unggah di `dist/` |
| `npm run preview` | Melihat hasil `dist/` di http://localhost:4173 |

Font dimuat dari Google Fonts. Tanpa internet, halaman tetap berjalan dengan font bawaan komputer.

## Struktur folder

```
public/
  models/   model 3D (.glb)
  denah/    lembar denah CAD (.webp), dan `_hd.webp` untuk diperbesar
  potongan/ gambar potongan 3D dan lembar potongan 2D (.webp)
  renders/  hasil render instalasi
  interior/ model potongan lantai dan ruang (.glb), peta cahaya (.webp), dan letak perabot serta orang (.json)
  draco/    pembaca kompresi untuk isi interior/
scripts/
  checkData.js        pemeriksaan untuk npm run check
  checkFloors.js      membuka semua lantai di Chrome, untuk npm run check:floors
  makePoster.js       gambar halaman pertama, untuk npm run poster
  exterior/           pembuat model eksterior .glb, untuk npm run build:exterior
src/
  config/
    projectConfig.js  judul, penulis, path model, kamera, gedung, skala denah
    masterPlan.js     garis jalan, plaza, dan taman dari 0.MASTER PLAN.dwg
    siteContext.js    taman, massa sekitar, rute kendaraan, dan jalur orang pada tampilan 3D
  data/
    hospitalFloors.js lantai dan instalasi rumah sakit
    parkingFloors.js  dek dan instalasi parkir
    fkFloors.js       lantai dan ruang Gedung FK
    sectionShapes.js  kontur ruang di atas denah
    cutaways.js       daftar dan teks potongan 3D
    cutawayShapes.js  letak setiap lantai pada gambar potongan
    editorial.js      teks halaman di bawah model 3D
    index.js          penggabung data dan fungsi pencarian lantai
  components/         satu berkas untuk satu bagian tampilan
  three/              material, tekstur, langit, vegetasi, bangunan konteks, kendaraan, dan orang pada tampilan 3D
  styles/             main.css mengimpor berkas lainnya
  utils/dom.js        fungsi bantu tampilan
  main.js             menghubungkan data dengan komponen
```

## Memperbarui model 3D luar

Tampilan luar ketiga gedung digambar oleh `npm run build:exterior`, yang menulis `public/models/RS_Sandjojo_Sample.glb`.

1. Ubah sumbernya di `scripts/exterior/`:
   - `hospital.json`: kontur, dinding luar, kolom, teras, dan ramp tiap lantai RS dan parkir, dibaca dari denah. Satuannya meter, dengan sumbu yang sama seperti di `siteContext.js`.
   - `hospital.mjs`: elevasi lantai dari potongan A-A, lalu dek parkir split-level dengan rampnya.
   - `faculty.mjs`: Gedung FK dan jembatannya.
   - `skin.bin` dan `skin.json`: fasad kedua gedung dari model SketchUp arsitek, dengan tinggi yang sudah dicocokkan ke elevasi DWG.
2. Jalankan `npm run build:exterior`, lalu `npm run check`. Pemeriksaan ini menyebut nama lantai yang tidak ada di model. Nama lantainya tetap: `Hospital_B1` sampai `Hospital_RF`, `Parking_SB` sampai `Parking_L4`, dan `FK_SB` sampai `FK_RF`.
3. Bila ukuran atau letak bangunan berubah, sesuaikan `cameraPresets` di `projectConfig.js`.
4. Jalankan `npm run build`, `npm run poster`, lalu `npm run build` lagi, supaya gambar halaman pertama ikut baru.

Ekspor `.glb` langsung dari SketchUp tidak bisa dipasang di sini, karena halaman ini memerlukan data tambahan yang ditulis oleh `npm run build:exterior`.

## Mengganti denah

1. Simpan lembar sebagai WebP lossless berukuran 2770 × 1742 piksel ke `public/denah/`, misalnya `denah_GF.webp`. Simpan juga gambar yang sama berukuran 5540 × 3484 piksel dengan akhiran `_hd`, misalnya `denah_GF_hd.webp`; berkas ini baru diunduh saat denah diperbesar.
2. Bila nama berkasnya baru, ubah `planImage` pada lantai terkait.
3. Bila batas ruang bergeser, ubah koordinatnya di `sectionShapes.js`. Satuannya piksel pada lembar denah, sehingga posisi kursor di aplikasi gambar bisa langsung dipakai.

Ukuran lembar tercatat di `drawing.sheet`, dan skala tiap gedung di `buildings` (`pxPerMetre`), keduanya di `projectConfig.js`.

## Mengganti potongan 3D

Setiap gambar punya dua berkas di `public/potongan/`: `<id>.webp` selebar 1800 piksel, dan `<id>_hd.webp` untuk diperbesar. Lembar potongan 2D memakai akhiran `_2d` dan `_2d_hd`. Bila sudut pandangnya berubah, `cutawayShapes.js` harus ikut diganti, karena berkas itu mencatat letak lantai yang bisa diklik.

## Model 3D lantai dan ruangan

Lantai yang tercantum di `interiorFloors` (`src/config/projectConfig.js`) punya model potongan yang bisa diputar. Lantai lain langsung menampilkan denah CAD. Berkas satu lantai baru diunduh saat lantai itu dibuka, lalu lantai di atas dan di bawahnya disiapkan dengan prioritas rendah.

- Dinding, partisi, kolom, pintu, tangga, dan letak perabot dibaca dari gambar kerja (DWG untuk GF sampai 4F; PDF untuk 5F ke atas, B1, SB, dan parkir, karena DWG lantai atas versi lama). Warna, cahaya, kendaraan, dan kegiatan orang bersifat indikatif.
- `kit.glb` berisi perabot, alat medis, dan orang. `teknik.glb` berisi kendaraan, mesin, dan alat dapur, dan baru diunduh saat lantai yang memakainya dibuka.
- Alamat berkas di `public/` diberi kode isi (`?v=...`) saat build, sehingga browser boleh menyimpannya selama setahun dan tidak pernah mencampur versi lama dengan versi baru. Kode baru di `src/` memanggil berkas lewat `asset()` dari `src/utils/assets.js`.
- `npm run check:floors` membuka semua lantai di Chrome dan gagal bila ada model atau denah yang tidak tampil, error di konsol, atau berkas 404. Jalankan setelah `npm run build`, atau tambahkan `-- https://rsa-sandjojo.my.id` untuk memeriksa situs yang tayang.
- Isi `public/interior/` dibuat di Blender dengan skrip di folder `blender-pipeline/`, di luar repo ini. Jangan menyuntingnya dengan tangan.
- Setelah berkas lantai baru ada di `public/interior/`, tambahkan `id` lantainya ke `interiorFloors` di `src/config/projectConfig.js`, lalu jalankan `npm run check`.
- Berkas DWG dan DXF tidak disimpan di repo.

## Memasukkan render Google Flow

1. Simpan gambar JPG atau WebP ke `public/renders/`. Nama berkas yang disarankan tertulis di slot render yang kosong. Lebar 1600 sampai 2000 piksel sudah cukup.
2. Pada instalasi terkait di `hospitalFloors.js`, `parkingFloors.js`, atau `fkFloors.js`, ganti `renderImage: null` menjadi:

   ```js
   renderImage: '/renders/render_gf_ugd.jpg',
   ```

3. Jalankan `npm run check`.

## Menyunting teks

- Judul, penulis, dan pembimbing: `src/config/projectConfig.js`
- Lantai dan instalasi: `src/data/hospitalFloors.js`, `src/data/parkingFloors.js`, dan `src/data/fkFloors.js`
- Halaman konsep dan susunan lantai: `src/data/editorial.js`

Jangan mengubah nilai `id` dan `meshName`, karena keduanya menghubungkan teks dengan denah dan model.

## Menerbitkan ke VPS (Nginx)

Di VPS Ubuntu atau Debian, jalankan perintah ini sebagai `root`. Perintah yang sama dipakai untuk memasang pertama kali dan memperbarui setelah ada commit baru di `main`.

```bash
curl -fsSL https://raw.githubusercontent.com/yudistiraadiyoga/RS-Sandjojo-TA/main/deploy/deploy.sh -o /root/deploy-sandjojo.sh && bash /root/deploy-sandjojo.sh
```

Situs dilayani di `http://IP_VPS:8080`. Bila tidak bisa dibuka, pastikan TCP 8080 diizinkan di firewall penyedia VPS.

### Domain dan HTTPS

Situs juga disiapkan untuk `rsa-sandjojo.my.id` dan `www.rsa-sandjojo.my.id`.

1. Di panel domain, buat dua A record menuju `49.128.190.56`: nama `@` dan nama `www`. Hapus A atau AAAA record lain pada kedua nama itu.
2. Pastikan TCP 80 dan 443 dari internet diteruskan ke VPS (firewall atau NAT penyedia).
3. Jalankan perintah deploy di atas, lalu setelah DNS menyebar, pasang HTTPS sekali saja:

```bash
bash /opt/rs-sandjojo/deploy/ssl.sh
```

Certbot memperpanjang sertifikat secara otomatis. Setelah HTTPS terpasang, skrip deploy tidak menimpa `/etc/nginx/sites-available/rs-sandjojo-domain`. Pengaturan cache dan gzip di `deploy/snippet.conf` tetap ikut diperbarui.

## Menerbitkan ke Vercel

Lewat GitHub: unggah folder ini ke sebuah repositori, pilih **Add New Project** di Vercel, lalu impor repositori tersebut. Vercel mengenali Vite dengan sendirinya (perintah `npm run build`, folder hasil `dist`).

Lewat terminal:

```bash
npx vercel          # pratinjau
npx vercel --prod   # alamat utama
```

## Memakai untuk proyek lain

1. Ganti isi `src/config/projectConfig.js`.
2. Ganti data di `src/data/`. Setiap lantai harus memakai `building` yang terdaftar di `buildings`.
3. Ganti aset di `public/`.
4. Jalankan `npm run check` sampai tidak ada masalah tersisa.

Diagram susunan lantai dirancang untuk dua blok yang berdampingan. Proyek dengan jumlah blok lain perlu menyesuaikan `src/components/floorStack.js`.

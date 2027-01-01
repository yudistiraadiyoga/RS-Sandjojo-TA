# Website presentasi Rumah Sakit Pendidikan Utama Sandjojo Soegijapranata

Website presentasi tugas akhir Putri Pramesti Ferari (61200528), Arsitektur UKDW. Isinya lima halaman: Konsep (lima bab), Visualisasi 3D, Arsitektural, Struktural, dan MEP.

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
| `npm run check` | Memeriksa data, gambar, dan nama node model 3D, lalu menyebut gambar yang masih ditunggu |
| `npm run build` | Membuat versi siap unggah di `dist/` |
| `npm run preview` | Melihat hasil `dist/` di http://localhost:4173 |
| `npm run check:routes` | Membuka semua halaman dan menu di Chrome, pada lebar laptop dan ponsel |
| `npm run check:floors` | Membuka semua lantai di Chrome |
| `npm run build:exterior` | Membuat model eksterior |
| `npm run build:views` | Memotret model untuk halaman Konsep |

Font dimuat dari Google Fonts. Tanpa internet, halaman tetap berjalan dengan font bawaan komputer.

## Struktur folder

```
public/
  models/   model eksterior (.glb)
  section/  model Potongan A-A sampai D-D (.glb)
  xray/     struktur dan jaringan MEP (.json)
  lembar/   denah 2D sebagai garis (.sheet)
  denah/    lembar denah di tampilan lantai (.webp), dan `_hd.webp` untuk diperbesar
  interior/ model potongan lantai dan ruang (.glb), peta cahaya (.webp), dan letak perabot serta orang (.json)
  konsep/   gambar halaman Konsep
  renders/  render A3 dan render instalasi
  branding/ foto arsitek dan logo UKDW
  draco/    pembaca kompresi model
scripts/
  checkData.js, checkRoutes.js, checkFloors.js   pemeriksaan
  makePoster.js, makeExternalView.js             gambar yang dipotret dari model 3D
  exterior/                                      pembuat model eksterior dan Section View
src/
  routes.js           alamat, judul, dan deskripsi setiap halaman
  router.js           perpindahan halaman
  pages/              satu berkas untuk satu halaman; bab Konsep di pages/konsep/
  config/
    projectConfig.js  judul, penulis, path model, kamera, View Menu, gedung, skala denah
    sectionConfig.js  letak bidang potong, sudut pandang, dan elevasi Section View
    masterPlan.js     garis jalan, plaza, dan taman kawasan
    siteContext.js    taman, massa sekitar, rute kendaraan, dan jalur orang pada tampilan 3D
  data/
    pendingAssetsConfig.js  semua gambar dan teks yang menyusul
    hospitalFloors.js, parkingFloors.js, fkFloors.js   lantai dan instalasi
    conceptText.js    teks bab Bentuk, Orientasi & View, dan Fasad
    capacity.js, landUse.js      angka bab Rasio Tata Guna Lahan
    bridges.js        jembatan antargedung
    sheets.js         daftar lembar halaman Arsitektural
    structure.js, mep.js, mepEquipment.js   isi halaman Struktural dan MEP
    sectionShapes.js  kontur ruang di atas denah
  components/         satu berkas untuk satu bagian tampilan
  three/              material, langit, vegetasi, kendaraan, orang, dan Section View pada tampilan 3D
  styles/             main.css mengimpor gaya bersama; gaya satu halaman diimpor halamannya
```

## Memasang gambar dan teks yang menyusul

Semua bahan yang ditunggu tercatat di `src/data/pendingAssetsConfig.js`. Simpan gambar dengan nama persis yang tertulis pada bingkai kosongnya, lalu jalankan `npm run build`. Gambar terpasang tanpa mengubah kode. Daftar nama dan ukurannya ada di `public/konsep/README.md`, `public/renders/README.md`, dan `public/branding/README.md`, juga di tombol **Panduan mengganti aset** di kaki halaman.

Teks Latar Belakang diisi pada `background.paragraphs` di berkas yang sama.

## Memperbarui model 3D luar

Tampilan luar ketiga gedung digambar oleh `npm run build:exterior`, yang menulis `public/models/RS_Sandjojo_Sample.glb`. Isinya mengikuti `RS_Terintegrasi_Fasad_Belakang.skp`.

1. Sumbernya ada di `scripts/exterior/`:
   - `skin.bin` dan `skin.json`: fasad, pelat, parkir split-level, jembatan, taman, dan atap dari model SketchUp.
   - `hospital.json`: garis pelat, kolom, dan letak mobil tiap lantai. Satuannya meter, dengan sumbu yang sama seperti di `siteContext.js`.
   - `hospital.mjs` dan `faculty.mjs`: bidang yang bisa diklik dan isi yang tidak ada di model SketchUp.
2. Jalankan `npm run build:exterior`, lalu `npm run check`. Pemeriksaan ini menyebut nama lantai yang tidak ada di model. Nama lantainya tetap: `Hospital_B1` sampai `Hospital_RF`, `Parking_SB` sampai `Parking_L4`, dan `FK_SB` sampai `FK_RF`.
3. Bila ukuran atau letak bangunan berubah, sesuaikan `cameraPresets` di `projectConfig.js`.
4. Jalankan `npm run build:views`, `npm run build`, `npm run poster`, lalu `npm run build` lagi, supaya gambar yang dipotret dari model ikut baru.

Ekspor `.glb` langsung dari SketchUp tidak bisa dipasang di sini, karena halaman ini memerlukan data tambahan yang ditulis oleh `npm run build:exterior`. Skrip yang membaca SketchUp ada di folder `cad-source/`, di luar repo ini.

## Section View

`public/section/A.glb` sampai `D.glb` ditulis oleh `node scripts/exterior/section.mjs <folder hasil potong>`. Folder itu dibuat oleh skrip di `cad-source/v6/section/`, di luar repo ini. Sudut pandang, keterangan, dan kode elevasinya diatur di `src/config/sectionConfig.js`.

## Mengganti denah

1. Simpan lembar sebagai WebP lossless berukuran 2770 × 1742 piksel ke `public/denah/`, misalnya `denah_GF.webp`. Simpan juga gambar yang sama berukuran 5540 × 3484 piksel dengan akhiran `_hd`, misalnya `denah_GF_hd.webp`; berkas ini baru diunduh saat denah diperbesar.
2. Bila nama berkasnya baru, ubah `planImage` pada lantai terkait.
3. Bila batas ruang bergeser, ubah koordinatnya di `sectionShapes.js`. Satuannya piksel pada lembar denah, sehingga posisi kursor di aplikasi gambar bisa langsung dipakai.

Ukuran lembar tercatat di `drawing.sheet`, dan skala tiap gedung di `buildings` (`pxPerMetre`), keduanya di `projectConfig.js`.

## Model 3D lantai dan ruangan

Lantai yang tercantum di `interiorFloors` (`src/config/projectConfig.js`) punya model potongan yang bisa diputar. Lantai lain langsung menampilkan denah CAD. Berkas satu lantai baru diunduh saat lantai itu dibuka, lalu lantai di atas dan di bawahnya disiapkan dengan prioritas rendah.

- Dinding, partisi, kolom, pintu, tangga, dan letak perabot dibaca dari gambar kerja (DWG untuk GF sampai 4F; PDF untuk 5F ke atas, B1, SB, dan parkir, karena DWG lantai atas versi lama). Warna, cahaya, kendaraan, dan kegiatan orang bersifat indikatif.
- `kit.glb` berisi perabot, alat medis, dan orang. `teknik.glb` berisi kendaraan, mesin, dan alat dapur, dan baru diunduh saat lantai yang memakainya dibuka.
- Alamat berkas di `public/` diberi kode isi (`?v=...`) saat build, sehingga browser boleh menyimpannya selama setahun dan tidak pernah mencampur versi lama dengan versi baru. Kode baru di `src/` memanggil berkas lewat `asset()` dari `src/utils/assets.js`.
- `npm run check:floors` membuka semua lantai di Chrome dan gagal bila ada model atau denah yang tidak tampil, error di konsol, atau berkas 404. Jalankan setelah `npm run build`, atau tambahkan `-- https://rsa-sandjojo.my.id` untuk memeriksa situs yang tayang.
- Isi `public/interior/` dibuat di Blender dengan skrip di folder `blender-pipeline/`, di luar repo ini. Jangan menyuntingnya dengan tangan.
- Setelah berkas lantai baru ada di `public/interior/`, tambahkan `id` lantainya ke `interiorFloors` di `src/config/projectConfig.js`, lalu jalankan `npm run check`.
- Berkas DWG, DXF, SKP, BLEND, dan PDF tidak disimpan di repo.

## Menyunting teks

- Judul, penulis, dan pembimbing: `src/config/projectConfig.js`
- Lantai dan instalasi: `src/data/hospitalFloors.js`, `src/data/parkingFloors.js`, dan `src/data/fkFloors.js`
- Bab Konsep: `src/data/conceptText.js`
- Latar Belakang dan bio arsitek: `src/data/pendingAssetsConfig.js`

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

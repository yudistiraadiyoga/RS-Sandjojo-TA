/**
 * Gambar potongan 3D di bagian "Potongan 3D". `id` sama dengan nama berkas di public/potongan/ dan
 * kunci di cutawayShapes.js. `sheet: true` berarti lembar potongan 2D-nya ada di `<id>_2d.webp`.
 */
export const cutawaySection = {
  title: 'Potongan 3D mengikuti garis potong gambar kerja',
  lead: [
    'Bidang yang dipotong berwarna hitam dan tanah diarsir. Tinggi lantai, balok, dan ramp mengikuti elevasi pada lembar potongan A sampai D.',
    'Klik lantai pada gambar untuk membuka model dan denahnya.',
  ],
};

export const cutaways = [
  { id: 'INTEGRASI', label: 'Integrasi', name: 'Rumah sakit, parkir, dan Gedung FK', text: 'Dipotong di dua sisi, melalui jembatan parkir di sisi Jl. H. Subeno dan jembatan ke Gedung FK.' },
  { id: 'SPLIT', label: 'Parkir split-level', name: 'Parkir split-level', text: 'Dek sisi Gedung FK berada setengah lantai di bawah dek sisi Jl. H. Subeno: 2,10 m pada 2F sampai 4F, dan 3,10 m pada 1F. Dua ramp pendek menyambung keduanya di setiap lantai.' },
  { id: 'AA', sheet: true, label: 'A-A', name: 'Potongan A-A', text: 'Memanjang lewat lobby, eskalator, jembatan parkir, IPAL, dan ground water tank.' },
  { id: 'BB', sheet: true, label: 'B-B', name: 'Potongan B-B', text: 'Memanjang lewat UGD, Garden, roof garden, dan dek parkir sisi Gedung FK.' },
  { id: 'CC', sheet: true, label: 'C-C', name: 'Potongan C-C', text: 'Melintang lewat ramp parkir, dengan rawat inap di lantai 5 dan 6 serta pendidikan di lantai 7.' },
  { id: 'DD', sheet: true, label: 'D-D', name: 'Potongan D-D', text: 'Melintang lewat inti lift rumah sakit, jembatan 1F dan 2F, sampai auditorium Gedung FK.' },
];

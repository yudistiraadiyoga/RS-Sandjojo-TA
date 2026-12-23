/** Teks halaman editorial di bawah model 3D. `floor` adalah id lantai yang dibuka tombolnya. */

export const concept = {
  title: 'Pelayanan medis dan pendidikan dalam satu bangunan',
  lead: [
    'Rancangan ini memakai pendekatan Integrated Academic-Medical Design dan Cross-Programming. Blok Timur, 64 × 62 m, menampung rumah sakit. Blok Barat, 35 × 38 m, menampung parkir, lalu berubah menjadi rawat inap dan kantor manajemen mulai lantai 5. Gedung Fakultas Kedokteran, 57 × 26 m, berdiri di selatan rumah sakit.',
    'University Access Road melintas di antara Blok Barat dan Blok Timur. Jembatan di lantai 1, 2, 4, dan 5 menghubungkan rumah sakit dengan Gedung FK.',
  ],
  feature: {
    title: 'Tiga pintu untuk tiga pengguna',
    text: 'Pengunjung masuk lewat lobby setinggi 6,20 m, pasien darurat langsung ke UGD, dan mahasiswa lewat Student Access di sisi Garden. Radiologi berada di tengah agar dapat dicapai dari MCU dan UGD.',
    floor: 'GF',
    button: 'Buka denah Ground Floor',
  },
  topics: [
    {
      title: 'Zona kritis di lantai 2, sterilisasi di lantai 3',
      text: 'Lima kamar operasi, Cathlab, dan 21 tempat tidur intensif berada di lantai 2. CSSD berada satu lantai di atasnya, bersama hemodialisis, kemoterapi, dan rehabilitasi medik.',
      floor: 'L2',
      button: 'Buka denah lantai 2',
    },
    {
      title: 'Dua blok menyatu mulai lantai 5',
      text: 'Lantai 5 dan 6 berisi 147 tempat tidur rawat inap dengan akses ke Roof Garden. Lantai 7 berisi kantor manajemen, auditorium 50 dan 25 kursi, serta taman.',
      floor: 'L7',
      button: 'Buka denah lantai 7',
    },
    {
      title: 'Parkir terhubung datar dengan klinik',
      text: 'Jembatan di lantai 2, 3, dan 4 membawa pengunjung dari dek parkir ke ruang tunggu ICU, lantai terapi, dan Poliklinik BPJS tanpa memakai lift.',
      floor: 'P4',
      button: 'Buka denah parkir 4F',
    },
    {
      title: 'Kampus dan rumah sakit berbagi elevasi',
      text: 'Lantai dengan nomor yang sama berada pada elevasi yang sama di kedua gedung. Mahasiswa berjalan dari skill lab dan ruang tutorial ke bangsal lewat jembatan, tanpa tangga atau lift.',
      floor: 'F4',
      button: 'Buka denah Gedung FK 4F',
    },
  ],
};

export const stackSection = {
  title: 'Susunan lantai menurut elevasi',
  lead: [
    'Tinggi tiap lantai mengikuti elevasi FFL pada gambar kerja, dan lebar blok mengikuti bentang grid 35 m, 64 m, dan 57 m. Pilih lantai untuk membuka denahnya.',
  ],
  facts: [
    { value: '43,80 m', label: 'Selisih elevasi Basement ke atap' },
    { value: '8,00 m', label: 'Modul grid struktur' },
    { value: '147', label: 'Tempat tidur rawat inap di lantai 5 dan 6' },
    { value: '144 dan 120', label: 'Slot mobil dan motor di dek GF sampai 4F' },
  ],
};

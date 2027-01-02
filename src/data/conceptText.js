/**
 * Teks bab Bentuk, Orientasi & View, dan Fasad. Ukuran, nama jalan, dan fungsi lantai diambil dari gambar kerja
 * dan data lantai di src/data. Paparan gagasan dari PPT Konsep ditambahkan di sini setelah bahannya diterima.
 */

export const bentuk = {
  kawasan: [
    'Tapak berada di sudut Jl. H. Subeno dan Jl. Perkebunan. Kawasan terdiri atas rumah sakit, gedung parkir, dan Gedung Fakultas Kedokteran.',
    'University Access Road melintas di antara Blok Barat dan Blok Timur. Gedung Fakultas Kedokteran berdiri di belakang rumah sakit, di seberang Garden.',
  ],
  massa: [
    'Pilih langkah untuk mengganti gambar.',
  ],
  /** `storeys` adalah id lantai yang ditonjolkan pada diagram massa. */
  views: [
    { id: 'semua', label: 'Semua massa', storeys: [], text: 'Lantai dengan nomor yang sama di rumah sakit dan Gedung FK berada pada elevasi yang sama. Jembatan di lantai 1, 2, 3, 4, dan 6 menyambung keduanya; yang di lantai 2 dan 4 berupa taman terbuka.' },
    { id: 'timur', label: 'Blok Timur', storeys: ['GF', 'L1', 'L2', 'L3', 'L4'], text: 'Blok Timur, 64 × 62 m, menampung rumah sakit dari lobby dan UGD di lantai dasar sampai Poliklinik BPJS di lantai 4.' },
    { id: 'barat', label: 'Blok Barat', storeys: ['PG', 'P1', 'P2', 'P3', 'P4'], text: 'Blok Barat, 35 × 38 m, menampung parkir sampai lantai 4. Jembatan di lantai 2, 3, dan 4 membawa pengunjung dari dek parkir ke rumah sakit tanpa lift.' },
    { id: 'satu', label: 'Lantai 5 ke atas', storeys: ['L5', 'L6', 'L7', 'RF'], text: 'Mulai lantai 5 kedua blok menyatu. Lantai 5 dan 6 berisi 151 tempat tidur rawat inap dengan akses ke Roof Garden. Lantai 7 berisi kantor manajemen, auditorium, dan area pendidikan.' },
    { id: 'fk', label: 'Gedung FK', storeys: ['FG', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'FR'], text: 'Gedung Fakultas Kedokteran, 57 × 26 m, berisi laboratorium, skill lab, ruang tutorial, kantor dosen, dan auditorium di lantai teratas.' },
  ],
  sumber: 'Digambar dari kontur tiap lantai pada model eksterior. Lantai di bawah tanah tidak ditampilkan.',
};

export const orientasi = {
  zoning: 'Layanan publik, diagnostik, dan gawat darurat berada di lantai dasar. Zona kritis berada di lantai 2, rawat inap di lantai 5 dan 6, lalu pendidikan dan manajemen di lantai 7. Logistik dan utilitas berada di bawah tanah.',
  eksternal: 'Ambulans dan mobil pengantar datang dari Jl. Perkebunan, lalu berpisah. Ambulans masuk ke kanopi UGD. Mobil pengantar berhenti di drop-off lobby dan keluar lewat jalur dalam Jl. H. Subeno, yang juga menjadi jalan masuk ke gedung parkir.',
  eksternalSumber: 'Gambar diambil dari model 3D. Jalur mengikuti siteplan. Garis putus-putus pada jalur kendaraan berarti bagian itu tertutup bangunan.',
  vertikal: 'Bangunan dibuat tembus pandang supaya lift, tangga, dan eskalator terlihat dari lantai bawah sampai atap. Pilih jalur untuk melihat pengguna dan lantai yang dilayaninya.',
  terintegrasi: 'Lantai dengan nomor yang sama berada pada elevasi yang sama di rumah sakit dan Gedung FK. Jembatan di lantai 1, 2, 3, 4, dan 6 menyambung laboratorium, skill lab, ruang tutorial, dan kantor dosen dengan ruang pelayanan. Jembatan di lantai 2 dan 4 berupa taman terbuka.',
  terintegrasiSumber: 'Potongan D-D dari model 3D: Gedung FK di kiri, rumah sakit di kanan.',
};

export const fasad = {
  pembuka: 'Pilih sisi bangunan untuk melihat fasadnya pada model 3D.',
  sumber: 'Gambar diambil dari model 3D.',
  /** Dipotret oleh scripts/makeExternalView.js. */
  sisi: [
    { id: 'subeno', title: 'Jl. H. Subeno', src: '/konsep/model-fasad-subeno.webp', alt: 'Fasad rumah sakit dan gedung parkir dari Jl. H. Subeno' },
    { id: 'perkebunan', title: 'Jl. Perkebunan', src: '/konsep/model-fasad-perkebunan.webp', alt: 'Fasad rumah sakit dan Gedung FK dari Jl. Perkebunan' },
    { id: 'belakang', title: 'Sisi belakang', src: '/konsep/model-fasad-belakang.webp', alt: 'Fasad Gedung FK dan bagian belakang rumah sakit dari Boulevard Kawasan' },
    { id: 'lapangan', title: 'Sisi lapangan', src: '/konsep/model-fasad-lapangan.webp', alt: 'Fasad gedung parkir dan Gedung FK dari arah lapangan' },
  ].map((side) => ({ ...side, expected: `public${side.src}`, ratio: 16 / 9, caption: '' })),
};

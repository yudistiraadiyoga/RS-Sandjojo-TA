/**
 * Semua identitas dan pengaturan proyek. Untuk memakai website ini pada proyek lain,
 * ganti berkas ini, isi src/data, dan aset di folder public.
 *
 * Nilai teks juga dipakai index.html lewat penanda {{project.shortName}} dan sejenisnya.
 */

export const project = {
  shortName: 'Sandjojo',
  heroTitle: 'Rumah Sakit Pendidikan Sandjojo Soegijapranata',
  fullName: 'Rumah Sakit Pendidikan Utama Terintegrasi Sandjojo Soegijapranata',
  byline: 'Tugas akhir Arsitektur UKDW, Putri Pramesti Ferari (61200528)',
  author: 'Putri Pramesti Ferari, 61200528',
  supervisor: 'Dr.-Ing. Gregorius Sri Wuryanto P. U., S.T., M.Arch.',
  institution: 'Program Studi Arsitektur, Universitas Kristen Duta Wacana',
  pageTitle: 'RS Pendidikan Sandjojo Soegijapranata, Tugas Akhir Arsitektur',
  pageDescription:
    'Presentasi tugas akhir Putri Pramesti Ferari: model 3D, denah CAD, dan penjelasan tiap instalasi rumah sakit.',
};

export const labels = {
  heroHint: 'Klik lantai untuk membuka denah. Seret untuk memutar model.',
  canvas: 'Model 3D rumah sakit. Pilih lantai lewat daftar lantai.',
  unit: 'instalasi',
};

export const model = {
  url: '/models/RS_Sandjojo_Sample.glb',
  // Gambar tampilan awal selama model disiapkan. Perbarui dengan `npm run poster` bila eksterior berubah.
  poster: '/hero/poster.webp',
  siteNode: 'Site_Context',
  // Lantai yang tetap padat pada mode X-ray.
  undergroundNodes: ['Hospital_B1', 'Hospital_SB', 'Parking_SB'],
  // Lantai yang berkasnya diambil lebih awal, setelah tampilan pertama siap.
  floorsAhead: ['GF', 'L1'],
};

/** Preset pertama adalah tampilan awal. Satuan meter, sumbu y ke atas. */
export const cameraPresets = [
  { id: 'hero', label: 'Perspektif', pos: [118, 58, -176], target: [3, 14, 0], xray: false },
  { id: 'parking', label: 'Sisi parkir', pos: [-160, 48, -134], target: [2, 13, 0], xray: false },
  { id: 'basement', label: 'X-ray basement', pos: [104, 34, -158], target: [4, 6, 0], xray: true },
  { id: 'top', label: 'Tampak atas', pos: [3, 268, 40], target: [3, 8, 0], xray: false },
];

/** `id` sama dengan `building` pada data lantai; `camera` adalah id preset kamera. */
export const buildings = [
  { id: 'hospital', label: 'Rumah sakit', name: 'Gedung Rumah Sakit', camera: 'hero' },
  { id: 'parking', label: 'Parkir', name: 'Gedung Parkir', camera: 'parking' },
];

// Lantai yang punya model potongan di public/interior/. Lantai lain langsung menampilkan denah.
export const interiorFloors = ['GF', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'RF', 'B1', 'SB', 'PSB', 'PG', 'P1', 'P2', 'P3', 'P4'];

export const drawing = {
  source: '61200528_GAMBAR KERJA.pdf',
  // Ukuran piksel lembar denah; semua lembar harus sama.
  sheet: { w: 2770, h: 1742 },
  // Grid 8,00 m terukur 141,8 piksel pada setiap lembar.
  pxPerMetre: 141.8 / 8,
  gridModule: '8,00 m',
};

/** Diagram susunan lantai. Lebar dalam meter, elevasi mengikuti data lantai. */
export const floorStack = {
  west: { building: 'parking', label: 'Blok Barat', width: 35 },
  gap: 9,
  east: { building: 'hospital', label: 'Blok Timur', width: 64 },
  // Mulai elevasi ini gedung timur juga menempati blok barat.
  joinedAbove: 20,
  bridgeFloors: ['P2', 'P3', 'P4'],
  topFloorHeight: 4.2,
};

/**
 * Semua identitas dan pengaturan proyek. Untuk memakai website ini pada proyek lain,
 * ganti berkas ini, isi src/data, dan aset di folder public.
 *
 * Nilai teks juga dipakai index.html lewat penanda {{project.shortName}} dan sejenisnya.
 */

export const project = {
  // Nama resmi, dipakai di bilah atas, halaman pertama, dan kaki halaman.
  officialName: 'Rumah Sakit Pendidikan Utama Sandjojo Soegijapranata',
  shortName: 'Sandjojo',
  architect: 'Putri Pramesti Ferari',
  studentId: '61200528',
  supervisor: 'Dr.-Ing. Gregorius Sri Wuryanto P. U., S.T., M.Arch.',
  program: 'Program Studi Arsitektur',
  university: 'Universitas Kristen Duta Wacana',
  thesisTitle:
    'Perancangan Rumah Sakit Pendidikan Utama Terintegrasi Sandjojo Soegijapranata dengan Pendekatan Integrated Academic – Medical Design dan Cross-Programming',
  pageDescription:
    'Presentasi tugas akhir Putri Pramesti Ferari: model 3D, konsep, gambar kerja, struktur, dan MEP Rumah Sakit Pendidikan Utama Sandjojo Soegijapranata.',
};

export const labels = {
  canvas: 'Model 3D rumah sakit dan Gedung FK. Pilih lantai lewat daftar lantai.',
  // Satu sebutan untuk bagian lahan di Bab Rasio Tata Guna Lahan, dipakai di semua navigasi.
  landUse: 'Lahan Hijau & Lahan Pengerasan',
};

export const model = {
  url: '/models/RS_Sandjojo_Sample.glb',
  // Gambar tampilan awal selama model disiapkan. Perbarui dengan `npm run poster` bila eksterior berubah.
  poster: '/hero/poster.webp',
  siteNode: 'Site_Context',
  // Lantai yang tetap padat pada mode X-ray.
  undergroundNodes: ['Hospital_B1', 'Hospital_SB', 'Parking_SB', 'FK_SB'],
  // Lantai yang berkasnya diambil lebih awal, setelah tampilan pertama siap.
  floorsAhead: ['GF', 'L1'],
};

/**
 * Sudut pandang kamera. Preset pertama adalah tampilan awal dan dasar gambar poster.
 * Satuan meter, sumbu y ke atas. Nama yang tampil di menu ada di `viewMenu`.
 */
export const cameraPresets = [
  { id: 'hero', pos: [118, 58, -176], target: [3, 14, 0], xray: false },
  { id: 'masterplan', pos: [150, 330, -330], target: [-26, 0, 42], xray: false },
  { id: 'parking', pos: [-160, 48, -134], target: [2, 13, 0], xray: false },
  { id: 'basement', pos: [104, 34, -158], target: [4, 6, 0], xray: true },
  { id: 'faculty', pos: [137.68, 46.01, 174.08], target: [59.1, 17.48, 74.6], xray: false },
];

/** Isi View Menu di halaman Visualisasi 3D, berurutan. `preset` adalah id pada cameraPresets. */
export const viewMenu = [
  { preset: 'masterplan', label: 'Masterplan' },
  { preset: 'hero', label: 'Gedung Hospital' },
  { preset: 'parking', label: 'Gedung Parkir' },
  { preset: 'basement', label: 'Basement' },
  { preset: 'faculty', label: 'Gedung FK' },
];

/** Potongan pada menu Section View. `id` diteruskan ke createSectionView().show(). */
export const sectionViews = [
  { id: 'A', label: 'Potongan A-A' },
  { id: 'B', label: 'Potongan B-B' },
  { id: 'C', label: 'Potongan C-C' },
  { id: 'D', label: 'Potongan D-D' },
];

/**
 * `id` sama dengan `building` pada data lantai; `camera` adalah id preset kamera.
 * `grid` adalah modul kolom, `pxPerMetre` skala lembar denahnya, dan `unit` sebutan untuk bagian lantainya.
 */
export const buildings = [
  // Grid 8,00 m terukur 141,8 piksel pada setiap lembar RS dan parkir.
  { id: 'hospital', label: 'Rumah sakit', name: 'Gedung Rumah Sakit', camera: 'hero', grid: '8,00 m', pxPerMetre: 141.8 / 8, unit: 'instalasi' },
  { id: 'parking', label: 'Parkir', name: 'Gedung Parkir', camera: 'parking', grid: '8,00 m', pxPerMetre: 141.8 / 8, unit: 'instalasi' },
  { id: 'faculty', label: 'Gedung FK', name: 'Gedung Fakultas Kedokteran', camera: 'faculty', grid: '7,90 m', pxPerMetre: 32, unit: 'ruang' },
];

// Lantai yang punya model potongan di public/interior/. Lantai lain langsung menampilkan denah.
export const interiorFloors = ['GF', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'RF', 'B1', 'SB', 'PSB', 'PG', 'P1', 'P2', 'P3', 'P4', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'FG', 'FSB', 'FR'];

export const drawing = {
  source: '61200528_GAMBAR KERJA.pdf',
  // Ukuran piksel lembar denah; semua lembar harus sama.
  sheet: { w: 2770, h: 1742 },
};

/**
 * Struktur di bawah lantai terendah. Pelat bawahnya diberi elevasi; tombolnya membuka lantai tempat instalasi itu digambar.
 * `outline` adalah dinding bak menurut denah dan Potongan A-A, [x, z] dalam meter pada sumbu model; tutupnya pelat lantai di atasnya.
 * `inner` adalah sekat antarbak menurut denah, [x0, z0, x1, z1].
 */
export const pits = [
  { building: 'parking', name: 'Ground Water Tank', code: 'GWT', elevation: '-6,00 m', height: 2.8, floor: 'PSB', inst: 'psb-gwt', outline: [[-51.85, -31.23], [-33.45, -31.23], [-33.45, -18.88], [-45.95, -18.88], [-45.95, -22.48], [-51.85, -22.48]], inner: [[-45.89, -31.23, -45.89, -22.48], [-45.78, -28.69, -33.45, -28.69], [-45.78, -26.09, -33.45, -26.09], [-45.78, -22.57, -33.45, -22.57]] },
  { building: 'hospital', name: 'Instalasi Pengolahan Air Limbah', code: 'IPAL', elevation: '-11,00 m', height: 3.6, floor: 'B1', inst: 'b1-ipal', outline: [[-3.65, -26.53], [21.25, -26.53], [21.25, -20.88], [-3.65, -20.88]] },
];

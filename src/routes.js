/**
 * Alamat, judul, dan keterangan tiap halaman. Dipakai router di browser dan vite.config.js saat build,
 * yang menyalin index.html ke folder tiap rute supaya alamatnya bisa dibuka langsung.
 */

const SITE = 'Rumah Sakit Pendidikan Utama Sandjojo Soegijapranata';
const titled = (name) => `${name} | ${SITE}`;

export const HOME = '/';

/** Lima bab halaman Konsep, berurutan. `slug` juga nama yang dipakai src/pages/konsep/index.js. */
export const CHAPTERS = [
  { slug: 'bentuk', label: 'Bentuk', description: 'Transformasi kawasan, transformasi massa, dan konsep massa rumah sakit, gedung parkir, dan Gedung FK.' },
  { slug: 'orientasi-view', label: 'Orientasi & View', description: 'Zoning, sirkulasi eksternal, sirkulasi internal vertikal, dan hubungan rumah sakit dengan Gedung FK.' },
  { slug: 'tata-ruang', label: 'Tata Ruang', description: 'Denah berwarna tiap lantai dan ruang pendidikan.' },
  { slug: 'rasio-tata-guna-lahan', label: 'Rasio Tata Guna Lahan', description: 'Stacking diagram, kapasitas, serta lahan hijau dan lahan pengerasan.' },
  { slug: 'fasad', label: 'Fasad', description: 'Fasad rumah sakit dan Gedung FK.' },
].map((chapter) => ({ ...chapter, path: `/konsep/${chapter.slug}`, title: titled(`Konsep ${chapter.label}`) }));

/** `page` adalah nama modul di src/pages. */
export const ROUTES = [
  { path: HOME, page: 'landing', title: `${SITE}, Tugas Akhir Arsitektur` },
  ...CHAPTERS.map(({ path, title, description, slug }) => ({ path, page: 'konsep', title, description, params: { chapter: slug } })),
  { path: '/arsitektural', page: 'arsitektural', title: titled('Gambar Arsitektural'), description: 'Denah 2D tiap lantai rumah sakit, gedung parkir, dan Gedung FK, beserta block plan dan situasi kawasan.' },
  { path: '/struktural', page: 'struktural', title: titled('Struktural'), description: 'Model struktur tembus pandang: kolom, balok, pelat, dan fondasi.' },
  { path: '/mep', page: 'mep', title: titled('MEP'), description: 'Model mekanikal, elektrikal, dan plambing tembus pandang.' },
];

/** Halaman untuk alamat yang tidak ada di atas. */
export const NOT_FOUND = { path: '/404', page: 'tidakAda', title: titled('Halaman tidak ditemukan'), description: 'Alamat ini tidak ada di situs.' };

/** Alamat lain yang diarahkan ke salah satu rute di atas. */
export const ALIASES = { '/konsep': CHAPTERS[0].path };

/** Alamat tanpa garis miring di ujung, sesudah alias. */
export const canonical = (pathname) => {
  const path = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '') || HOME;
  return ALIASES[path] ?? path;
};

export const findRoute = (pathname) => ROUTES.find((r) => r.path === canonical(pathname)) ?? null;

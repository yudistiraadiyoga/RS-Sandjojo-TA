/**
 * SATU TEMPAT UNTUK SEMUA BAHAN YANG MENYUSUL.
 *
 * Gambar: simpan berkasnya dengan nama persis seperti di `expected`. Jenisnya boleh .webp, .jpg, atau .png.
 * Gambar langsung terpasang pada build berikutnya, tanpa mengubah kode. Bila namanya lain, isi `src`,
 * misalnya src: '/konsep/foto-saya.jpg'.
 * Teks: isi `paragraphs` di bawah, satu kalimat petik untuk satu paragraf.
 *
 * Selama bahannya belum ada, halaman menampilkan bingkai kosong yang menyebut nama berkas yang ditunggu.
 */

import { findPublic } from '../utils/publicFiles.js';

const A3 = 420 / 297;
const WIDE = 16 / 9;

/** @param {{ id: string, title: string, expected: string, src?: string, caption?: string, ratio?: number }} entry */
const slot = (entry) => ({ caption: '', ratio: WIDE, ...entry, src: entry.src ?? findPublic(entry.expected) });

/* ---------- Halaman Visualisasi 3D ---------- */

/** Teks Latar Belakang dari Bab 1 skripsi. */
export const background = {
  title: 'Latar Belakang',
  source: 'Bab 1 skripsi',
  paragraphs: [],
};

/** Lima render A3 mendatar (420 x 297 mm, misalnya 2400 x 1697 piksel). */
export const galleryRenders = [1, 2, 3, 4, 5].map((n) =>
  slot({ id: `render-a3-${n}`, title: `Render ${n}`, expected: `public/renders/a3-0${n}.webp`, ratio: A3 })
);

/** Foto arsitek. Foto berwarna boleh, halaman menampilkannya hitam putih. `bio` boleh dikosongkan. */
export const architect = {
  photo: slot({ id: 'foto-arsitek', title: 'Foto arsitek', expected: 'public/branding/putri-pramesti-ferari.webp', ratio: 4 / 5 }),
  bio: [],
};

/** Logo UKDW, sebaiknya .svg atau .png dengan latar tembus. */
export const institutionLogo = slot({ id: 'logo-ukdw', title: 'Logo UKDW', expected: 'public/branding/logo-ukdw.svg', ratio: 1 });

/* ---------- Konsep: gambar dari PPT Konsep ---------- */

const konsep = (id, title, extra = {}) => slot({ id, title, expected: `public/konsep/${id}.webp`, ...extra });

export const conceptImages = {
  transformasiKawasan: konsep('transformasi-kawasan', 'Transformasi kawasan'),
  konsepMassa: konsep('konsep-massa', 'Konsep massa'),
  zoning: konsep('zoning', 'Zoning'),
  terintegrasiFk: konsep('terintegrasi-fk', 'Terintegrasi FK'),
  fasad: konsep('fasad', 'Konsep fasad'),
};

/**
 * Langkah transformasi massa. Tambah, kurangi, atau ganti `title` sesuai PPT Konsep.
 * `text` tampil di bawah gambar bila diisi.
 */
export const massingSteps = [1, 2, 3, 4, 5].map((n) =>
  konsep(`transformasi-massa-${n}`, `Langkah ${n}`, { text: '' })
);

/* ---------- Konsep: Tata Ruang ---------- */

/** Denah berwarna resmi. `floor` adalah id lantai, atau null untuk Block Plan. */
export const coloredPlans = [
  ['block-plan', 'Block Plan', null],
  ['basement', 'Basement Plan', 'B1'],
  ['semi-basement', 'Semi Basement Plan', 'SB'],
  ['ground-floor', 'Ground Floor Plan', 'GF'],
  ['lantai-1', '1st Floor Plan', 'L1'],
  ['lantai-2', '2nd Floor Plan', 'L2'],
  ['lantai-3', '3rd Floor Plan', 'L3'],
  ['lantai-4', '4th Floor Plan', 'L4'],
  ['lantai-5', '5th Floor Plan', 'L5'],
  ['lantai-6', '6th Floor Plan', 'L6'],
  ['lantai-7', '7th Floor Plan', 'L7'],
  ['roof-top', 'Roof Top Plan', 'RF'],
].map(([name, title, floor]) => ({ ...konsep(`denah-berwarna-${name}`, title, { ratio: A3 }), floor }));

/** Gambar pop-up ruang pendidikan. `inst` adalah id instalasi pada data lantai. */
export const teachingRooms = [
  ['l7-aud', 'Auditorium 50 dan 25 Kursi'],
  ['l7-edu', 'Ruang Kelas, Library, dan Ruang Dosen'],
  ['l7-osce', 'Ruang OSCE dan Skills Lab'],
  ['l6-library', 'Medical Digital Library Lantai 6'],
  ['l1-coas', 'Coas Room dan Doctor Lounge'],
  ['gf-library', 'Student Access dan Medical Digital Library'],
  ['f6-aud200', 'Auditorium 200 Orang Gedung FK'],
  ['f6-aud100', 'Dua Auditorium 100 Orang Gedung FK'],
  ['f6-diskusi', 'Ruang Diskusi Gedung FK'],
  ['f4-selatan', 'Ruang Tutorial Gedung FK'],
  ['f3-selatan', 'Skill Lab Gedung FK'],
  ['f2-mikro', 'Laboratorium Mikrobiologi'],
  ['f1-komputer', 'Laboratorium Komputer'],
  ['fg-anatomi', 'Laboratorium Anatomi'],
  ['fg-museum', 'Museum Anatomi'],
].map(([inst, title]) => ({ ...konsep(`ruang-pendidikan-${inst}`, title, { ratio: 3 / 2 }), inst }));

/* ---------- Render tiap instalasi ---------- */
// Nama berkasnya tercatat pada `suggestedFile` di data lantai (src/data/*Floors.js), semuanya di public/renders/.

/** Semua gambar yang ditunggu, untuk panduan di kaki halaman dan pemeriksaan. */
export const pendingImages = [
  { place: 'Halaman Visualisasi 3D', entries: [...galleryRenders, architect.photo, institutionLogo] },
  { place: 'Konsep Bentuk', entries: [conceptImages.transformasiKawasan, ...massingSteps, conceptImages.konsepMassa] },
  { place: 'Konsep Orientasi & View', entries: [conceptImages.zoning, conceptImages.terintegrasiFk] },
  { place: 'Konsep Fasad', entries: [conceptImages.fasad] },
  { place: 'Konsep Tata Ruang', entries: [...coloredPlans, ...teachingRooms] },
];

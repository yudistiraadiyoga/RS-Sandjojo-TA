/** Penutup lahan dua tapak rumah sakit, diukur dari poligon lembar A-03 (Ground Floor Plan, 1:400). */

import { labels } from '../config/projectConfig.js';
import { AREAS, SHAPES } from './landUseData.js';

/** Brief menulis "Lahan Pengesahan", dibaca sebagai lahan perkerasan. Sebutannya diubah di `labels.landUse`, projectConfig.js. */
export const LAND_USE_LABEL = labels.landUse;
const PAVED_LABEL = LAND_USE_LABEL.split('&').pop().trim();

const KINDS = [
  { id: 'build', name: 'Bangunan', color: '#8fa3ab', method: 'Garis luar bangunan di Ground Floor dan bak utilitas di sisi baratnya' },
  { id: 'paved', name: PAVED_LABEL, color: '#dcd4c3', method: 'Jalur kendaraan, drop-off, dan pelataran: sisa tapak setelah bangunan dan hijau' },
  { id: 'beds', name: 'Taman tepi tapak', color: '#7fa577', method: 'Arsiran hijau pada lembar, hanya yang berada di dalam garis tapak' },
  { id: 'garden', name: 'Garden', color: '#b5d1a5', method: 'Bidang bertulis GARDEN; sekitar 450 m² di antaranya berada di atas Semi Basement' },
];

const total = (id) => AREAS.rs[id] + AREAS.parkir[id];
export const site = { all: total('site'), hospital: AREAS.rs.site, parking: AREAS.parkir.site };
export const cover = KINDS.map((kind) => ({ ...kind, area: total(kind.id), share: total(kind.id) / site.all, shapes: [...SHAPES.rs[kind.id], ...SHAPES.parkir[kind.id]] }));
export const boundaries = [...SHAPES.rs.site, ...SHAPES.parkir.site];

const areaOf = (id) => cover.find((kind) => kind.id === id).area;
export const green = { all: areaOf('beds') + areaOf('garden'), beds: areaOf('beds') };
export const paved = areaOf('paved');

/** Luas lantai GF sampai 7F pada P-06, parkir ikut dihitung. */
const FLOOR_AREA = 32537;
export const ratios = [
  { name: 'Koefisien dasar bangunan', short: 'KDB', value: areaOf('build') / site.all, unit: '%', how: 'bangunan di Ground Floor dibagi luas tapak' },
  { name: 'Koefisien dasar hijau', short: 'KDH', value: green.all / site.all, unit: '%', how: `taman tepi dan Garden dibagi luas tapak; tanpa Garden ${((green.beds / site.all) * 100).toFixed(1).replace('.', ',')}%` },
  { name: 'Koefisien lantai bangunan', short: 'KLB', value: FLOOR_AREA / site.all, unit: '', how: 'luas lantai GF sampai 7F pada P-06, termasuk parkir, dibagi luas tapak' },
];

/** Arsiran hijau pada denah lantai atas, diukur dari lembar A-05 sampai A-10. */
export const roofGardens = [['2F', 122], ['3F', 217], ['4F', 245], ['5F', 241], ['6F', 313], ['7F', 167]];

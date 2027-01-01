/**
 * Luas lantai dan kapasitas menurut gambar kerja. Angka di sini tertulis pada lembar yang disebut, bukan hasil hitung situs,
 * kecuali jumlah per lantai yang dihitung dari label ruang (18 tempat tidur isolasi pada A-04, dan seterusnya).
 */

import { FLOORS, getFloorById } from './index.js';
import { SECTION_SHAPES } from './sectionShapes.js';

/** Kelompok fungsi pada diagram tumpuk. `dark` berarti teks di atasnya putih. */
export const PROGRAMMES = {
  inap: { name: 'Rawat inap dan isolasi', color: '#e2ab78' },
  kritis: { name: 'Gawat darurat, bedah, intensif, persalinan', color: '#b04e54', dark: true },
  klinik: { name: 'Klinik, terapi, diagnostik', color: '#337f8d', dark: true },
  didik: { name: 'Pendidikan', color: '#efd374' },
  publik: { name: 'Publik dan kantor', color: '#75649f', dark: true },
  servis: { name: 'Servis dan utilitas', color: '#97a2a5' },
  parkir: { name: 'Parkir', color: '#a9c3de' },
  taman: { name: 'Taman dan teras', color: '#b3d6a2' },
};

/**
 * Isi tiap lantai dari kiri ke kanan: [instalasi, kelompok, nama pendek, nomor ring bila konturnya memuat dua hal].
 * `area` luas lantai pada P-06, tabel luas lantai rumah sakit dan parkir.
 */
const TOWER = [
  { floor: 'L7', area: 3283, rooms: [['l7-mgmt', 'publik', 'Kantor manajemen'], ['l7-aud', 'didik', 'Auditorium'], ['l7-edu', 'didik', 'Kelas'], ['l7-osce', 'didik', 'OSCE'], ['l7-garden', 'taman', 'Sky garden']] },
  { floor: 'L6', area: 3364, beds: 67, rooms: [['l6-west', 'inap', 'Rawat inap standar'], ['l6-north', 'inap', 'Non-standar'], ['l6-east', 'inap', 'Non-standar timur'], ['l6-library', 'didik', 'Library'], ['l6-garden', 'taman', 'Roof garden']] },
  { floor: 'L5', area: 3968, beds: 84, rooms: [['l5-nonstd', 'inap', 'Rawat inap non-standar'], ['l5-mc-std', 'inap', 'Ibu dan anak'], ['l5-mc-nonstd', 'inap', 'Ibu dan anak'], ['l5-garden', 'taman', 'Roof garden']] },
  { floor: 'L4', area: 4205, deck: '+17,50', cars: 24, motos: 30, rooms: [['p4-car', 'parkir', 'Mobil'], ['p4-moto', 'parkir', 'Motor'], ['l4-bpjs', 'klinik', 'Poliklinik BPJS'], ['l4-delivery', 'kritis', 'Persalinan'], ['l4-comm', 'publik', 'Komersial'], ['l4-fk-bridge', 'taman', 'Taman, jembatan']] },
  { floor: 'L3', area: 4232, deck: '+13,30', cars: 24, motos: 30, rooms: [['p3-car', 'parkir', 'Mobil'], ['p3-moto', 'parkir', 'Motor'], ['l3-hd', 'klinik', 'Hemodialisis'], ['l3-chemo', 'klinik', 'Kemoterapi'], ['l3-odc', 'klinik', 'One Day Care'], ['l3-rehab', 'klinik', 'Rehabilitasi'], ['l3-cssd', 'servis', 'CSSD'], ['l3-garden', 'taman', 'Roof garden']] },
  { floor: 'L2', area: 4352, deck: '+9,10', beds: 21, cars: 24, motos: 30, rooms: [['p2-car', 'parkir', 'Mobil'], ['p2-moto', 'parkir', 'Motor'], ['l2-ok', 'kritis', 'Kamar operasi'], ['l2-cathlab', 'kritis', 'Cathlab'], ['l2-icu', 'kritis', 'ICU, ICCU'], ['l2-picu-nicu', 'kritis', 'PICU, NICU']] },
  { floor: 'L1', area: 3790, deck: '+3,90', beds: 18, cars: 27, motos: 30, rooms: [['p1-car', 'parkir', 'Mobil'], ['p1-moto', 'parkir', 'Motor'], ['l1-exec', 'klinik', 'Executive clinic'], ['l1-lab', 'klinik', 'Laboratorium'], ['l1-isolasi', 'inap', 'Isolasi'], ['l1-coas', 'didik', 'Coas room']] },
  { floor: 'GF', area: 5343, cars: 21, rooms: [['pg-car', 'parkir', 'Mobil'], ['gf-ugd', 'kritis', 'UGD dan PONEK'], ['gf-radiologi', 'klinik', 'Radiologi'], ['gf-mcu', 'klinik', 'MCU'], ['gf-lobby', 'publik', 'Lobby, admisi'], ['gf-library', 'didik', 'Library', 0], ['gf-library', 'taman', 'Garden', 1]] },
  { floor: 'SB', area: 4718, rooms: [['psb-gwt', 'servis', 'GWT'], ['psb-gen', 'servis', 'Genset, workshop'], ['sb-loading', 'servis', 'Loading dock'], ['sb-pharmacy', 'servis', 'Farmasi'], ['sb-nutrition', 'servis', 'Gizi'], ['sb-medgas', 'servis', 'Gas medis']] },
  { floor: 'B1', area: 1744, rooms: [['b1-tps', 'servis', 'TPS, loading'], ['b1-mortuary', 'servis', 'Mortuary'], ['b1-laundry', 'servis', 'Laundry'], ['b1-ipal', 'servis', 'IPAL']] },
];

/** Gedung FK tidak punya tabel luas pada gambar kerja; luas lantainya diukur dari DWG Gedung FK (data lantai situs). */
const FACULTY = [
  { floor: 'F6', rooms: [['f6-aud200', 'didik', 'Auditorium'], ['f6-aud100', 'didik', 'Auditorium'], ['f6-diskusi', 'didik', 'Diskusi'], ['f6-prefunction', 'publik', 'Pre-function']] },
  { floor: 'F5', rooms: [['f5-dosen', 'publik', 'Dosen'], ['f5-dekanat', 'publik', 'Dekanat'], ['f5-prodi', 'publik', 'Prodi'], ['f5-rapat', 'publik', 'Rapat'], ['f5-admin', 'publik', 'Admin']] },
  { floor: 'F4', rooms: [['f4-selatan', 'didik', 'Tutorial'], ['f4-utara', 'didik', 'Tutorial'], ['f4-penunjang', 'servis', 'Penunjang']] },
  { floor: 'F3', rooms: [['f3-selatan', 'didik', 'Skill lab'], ['f3-utara', 'didik', 'Skill lab'], ['f3-penunjang', 'servis', 'Penunjang'], ['f3-atap', 'taman', 'Teras']] },
  { floor: 'F2', rooms: [['f2-mikro', 'didik', 'Lab'], ['f2-biosel', 'didik', 'Lab'], ['f2-farmako', 'didik', 'Lab'], ['f2-hewan', 'didik', 'Lab'], ['f2-penunjang', 'servis', 'Penunjang'], ['f2-atap', 'taman', 'Teras']] },
  { floor: 'F1', rooms: [['f1-histologi', 'didik', 'Lab'], ['f1-parasitologi', 'didik', 'Lab'], ['f1-komputer', 'didik', 'Lab'], ['f1-fisiologi', 'didik', 'Lab'], ['f1-penunjang', 'servis', 'Penunjang']] },
  { floor: 'FG', rooms: [['fg-anatomi', 'didik', 'Anatomi'], ['fg-museum', 'didik', 'Museum'], ['fg-cadaver', 'didik', 'Cadaver'], ['fg-klinik', 'didik', 'Simulasi'], ['fg-bedah', 'didik', 'Simulasi'], ['fg-igd', 'didik', 'Triage'], ['fg-lobi', 'publik', 'Lobi']] },
  { floor: 'FSB', cars: 48, motos: 59, rooms: [['fsb-mobil', 'parkir', 'Parkir mobil'], ['fsb-motor', 'parkir', 'Motor'], ['fsb-lobi', 'servis', 'Lobby lift'], ['fsb-servis', 'servis', 'Servis']] },
];

/** Piksel sectionShapes.js per meter: denah rumah sakit dan denah Gedung FK berbeda skala. */
const PIXELS = { hospital: 17.725, faculty: 32 };
const installations = new Map(FLOORS.flatMap((floor) => floor.installations.map((inst) => [inst.id, { ...inst, scale: PIXELS[floor.building] ?? PIXELS.hospital }])));

const areaOf = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => {
  const [u, v] = ring[(i + 1) % ring.length];
  return sum + x * v - u * y;
}, 0) / 2);

/** Kontur parkir Semi Basement FK memuat jalur di luar dinding, jadi dipakai luas ruangnya pada data lantai. */
const STATED = { 'fsb-mobil': 1300 };

/** Luas dari teks data, "1.460 m²" menjadi 1460. */
const squareMetres = (text) => Number(text.replace(/\s*m².*/, '').replace('.', ''));

/**
 * Luas satu ruang dalam m2, diukur dari konturnya pada denah. Bila selisihnya dengan data lantai paling banyak 3%, dipakai angka data.
 * @param {string} id
 * @param {number} [ring] satu ring saja, untuk kontur yang memuat dua hal
 */
export function measuredArea(id, ring) {
  const inst = installations.get(id);
  const rings = ring === undefined ? SECTION_SHAPES[id] : [SECTION_SHAPES[id][ring]];
  const measured = rings.reduce((sum, r) => sum + areaOf(r), 0) / inst.scale ** 2;
  const stated = squareMetres(inst.area);
  return STATED[id] ?? (Math.abs(measured / stated - 1) <= 0.03 ? stated : Math.round(measured));
}

const metres = (text) => Number(text.match(/[+-]?\d+,\d+/)[0].replace(',', '.'));

function ready(rows, top) {
  let above = top;
  return rows.map(({ floor: id, area, rooms, ...row }) => {
    const floor = getFloorById(id);
    const level = metres(floor.elevation);
    const height = above - level;
    above = level;
    return {
      ...row, id, level, height,
      code: id.startsWith('F') ? id.slice(1).replace(/^(\d)$/, '$1F').replace(/^G$/, 'GF') : floor.code,
      elevation: floor.elevation.split(' ')[0].replace('-', '−'),
      area: area ?? squareMetres(floor.area),
      rooms: rooms.map(([inst, programme, short, ring]) => ({
        programme, short, name: ring === undefined ? installations.get(inst).name : short, area: measuredArea(inst, ring),
      })),
    };
  });
}

export const stacks = {
  hospital: { name: 'Rumah Sakit dan Gedung Parkir', roof: 36.4, floors: ready(TOWER, 36.4) },
  faculty: { name: 'Gedung Fakultas Kedokteran', roof: 34.34, floors: ready(FACULTY, 34.34) },
};

/** Ringkasan kapasitas; `where` menyebut lantai dan lembarnya. */
export const capacities = [
  { value: '169', name: 'tempat tidur rawat inap dan isolasi', where: '1F isolasi 18, 5F 84, 6F 67', sheet: 'G-01, A-04, A-08, A-09' },
  { value: '21', name: 'tempat tidur intensif', where: '2F: ICU 8, ICCU 3, ICU isolasi 2, PICU 4, NICU 4', sheet: 'G-01, A-05' },
  { value: '7', name: 'ruang operasi', where: '2F: OK 1 sampai 5 dan ruang operasi isolasi; GF: OK Cito', sheet: 'A-03, A-05' },
  { value: '1', name: 'cathlab', where: '2F', sheet: 'A-05' },
  { value: '7', name: 'ruang persalinan', where: '4F: 6 ruang bersalin dan 1 isolasi', sheet: 'A-07' },
  { value: '10', name: 'tempat tidur hemodialisis', where: '3F', sheet: 'G-01' },
  { value: '120', name: 'mobil dan 120 motor di Gedung Parkir', where: 'mobil GF sampai 4F, motor 1F sampai 4F', sheet: 'A-03 sampai A-07' },
  { value: '48', name: 'mobil dan 59 motor atau sepeda di Gedung FK', where: 'Semi Basement', sheet: 'T-04' },
];

/** Jumlah pada P-06; E-01 membaginya menjadi 30.273 m² rumah sakit dan 8.727 m² parkir. */
export const floorTotal = { all: 39000, hospital: 30273, parking: 8727 };

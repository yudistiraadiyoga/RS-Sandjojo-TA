/**
 * Lembar denah dari gambar kerja (GAMBAR_KERJA_LENGKAP_RS_PENDIDIKAN_UTAMA.pdf, plot dari 03_ARSITEKTUR.dwg
 * dan siteplan). Berkas .sheet dibuat oleh cad-source/v6/lembar: lihat src/components/sheetViewer.js.
 * Urutan tiap kelompok dari atas ke bawah, seperti lantainya.
 *
 * `code` nomor lembar pada gambar, `short` kode lantai, `levels` elevasi FFL yang tertulis pada lembar,
 * `scale` skala cetak A3, `north` putaran panah utara searah jarum jam dari atas, dalam derajat.
 */

const TURN = 41.46; // the hospital stands this far off the north of the site plan
const file = (name) => `/lembar/${name}.sheet`;

const site = [
  { id: 'T-02', code: 'T-02', short: 'T-02', name: 'Situasi', levels: [], scale: 1500 },
  { id: 'T-01', code: 'T-01', short: 'T-01', name: 'Block Plan', levels: [], scale: 1500 },
];

/** Hospital and parking building share a sheet. `deck` is the half level of the parking building. */
const FLOORS = [
  { floor: 'RF', short: 'RF', name: 'Roof Top Floor Plan', at: '+36,40' },
  { floor: 'L7', short: '7F', name: '7th Floor Plan', at: '+32,20' },
  { floor: 'L6', short: '6F', name: '6th Floor Plan', at: '+28,00' },
  { floor: 'L5', short: '5F', name: '5th Floor Plan', at: '+23,80' },
  { floor: 'L4', short: '4F', name: '4th Floor Plan', at: '+19,60', deck: '+17,50' },
  { floor: 'L3', short: '3F', name: '3rd Floor Plan', at: '+15,40', deck: '+13,30' },
  { floor: 'L2', short: '2F', name: '2nd Floor Plan', at: '+11,20', deck: '+9,10' },
  { floor: 'L1', short: '1F', name: '1st Floor Plan', at: '+7,00', deck: '+3,90' },
  { floor: 'GF', short: 'GF', name: 'Ground Floor Plan', at: '+0,80' },
  { floor: 'SB', short: 'SB', name: 'Semi Basement Floor Plan', at: '−3,20' },
  { floor: 'B1', short: 'B1', name: 'Basement Floor Plan', at: '−7,40' },
];
const number = (i, first) => String(FLOORS.length - 1 - i + first).padStart(2, '0');

const hospital = FLOORS.map(({ at, deck, ...floor }, i) => ({
  id: `A-${number(i, 1)}`, code: `A-${number(i, 1)}`, ...floor, scale: 400, north: TURN,
  levels: deck ? [['Rumah Sakit', at], ['Parkir', `${at} dan ${deck}`]] : [['', at]],
}));

const faculty = [
  { id: 'FR', code: 'T-13', name: 'Atap Gedung FK', at: '+34,34' },
  { id: 'F6', code: 'T-11', name: 'Gedung FK Lantai 6', at: '+28,00 dan +30,16' },
  { id: 'F5', code: 'T-10', name: 'Gedung FK Lantai 5', at: '+23,80' },
  { id: 'F4', code: 'T-09', name: 'Gedung FK Lantai 4', at: '+19,60' },
  { id: 'F3', code: 'T-08', name: 'Gedung FK Lantai 3', at: '+15,40' },
  { id: 'F2', code: 'T-07', name: 'Gedung FK Lantai 2', at: '+11,20' },
  { id: 'F1', code: 'T-06', name: 'Gedung FK Lantai 1', at: '+7,00' },
  { id: 'FG', code: 'T-05', name: 'Gedung FK Ground Floor', at: '+0,80' },
  { id: 'FSB', code: 'T-04', name: 'Gedung FK Semi Basement', at: '−3,20' },
].map(({ at, ...sheet }) => ({ ...sheet, floor: sheet.id, short: sheet.id.slice(1).replace(/^G$/, 'GF'), levels: [['', at]], scale: 750, north: TURN }));

const SITE_NAMES = { RF: 'Siteplan Roof Floor', SB: 'Siteplan Semibasement', B1: 'Siteplan Basement' };
const integrated = FLOORS.map(({ floor, short, name, at }, i) => ({
  id: `T-${number(i, 3)}`, code: `T-${number(i, 3)}`, floor, short, name: SITE_NAMES[floor] ?? `Siteplan ${name.replace(' Plan', '')}`, levels: [['', at]], scale: 750,
}));

const ready = (list) => list.map((sheet) => ({ north: 0, ...sheet, file: file(sheet.id) }));

export const SHEET_GROUPS = [
  { id: 'kawasan', label: 'Kawasan', sheets: ready(site) },
  { id: 'rumah-sakit', label: 'Rumah Sakit dan Parkir', short: 'RS dan Parkir', sheets: ready(hospital) },
  { id: 'gedung-fk', label: 'Gedung FK', sheets: ready(faculty) },
  { id: 'terintegrasi', label: 'Siteplan Terintegrasi', short: 'Terintegrasi', sheets: ready(integrated) },
];

export const SHEETS = SHEET_GROUPS.flatMap((group) => group.sheets);
export const sheetById = (id) => SHEETS.find((sheet) => sheet.id === id) ?? null;
/** The A-.. or Gedung FK sheet of a floor of the data. */
export const sheetOfFloor = (floor) => [...SHEET_GROUPS[1].sheets, ...SHEET_GROUPS[2].sheets].find((s) => s.floor === floor) ?? null;

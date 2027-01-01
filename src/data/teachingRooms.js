/** Ruang pendidikan: daftar untuk pop-up dan jumlah ruang per lantai menurut nama ruang pada gambar kerja. */

import { measuredArea } from './capacity.js';
import { FLOORS } from './index.js';
import { teachingRooms as pictures } from './pendingAssetsConfig.js';

const GROUPS = [
  { building: 'hospital', name: 'Rumah Sakit Pendidikan' },
  { building: 'faculty', name: 'Gedung Fakultas Kedokteran' },
];

const placed = new Map(FLOORS.flatMap((floor) => floor.installations.map((room) => [room.id, { room, floor }])));

/** `{ name, rooms: [{ room, floor, picture, area }] }`, urut dari lantai teratas seperti di pendingAssetsConfig.js. */
export const teachingGroups = GROUPS.map(({ building, name }) => ({
  name,
  rooms: pictures
    .filter((picture) => placed.get(picture.inst)?.floor.building === building)
    .map((picture) => ({ ...placed.get(picture.inst), picture, area: `${measuredArea(picture.inst).toLocaleString('id-ID')} m²` })),
}));

/**
 * Jumlah label ruang pada lembar A-01 sampai A-10, dihitung oleh cad-source/v6/lembar/teach.py.
 * Semi Basement tidak memuat ruang pendidikan.
 */
export const roomCounts = {
  floors: [['B1', 'B1'], ['GF', 'GF'], ['1F', 'L1'], ['2F', 'L2'], ['3F', 'L3'], ['4F', 'L4'], ['5F', 'L5'], ['6F', 'L6'], ['7F', 'L7']],
  rows: [
    { name: 'Student Access', note: 'pintu masuk khusus mahasiswa', counts: [1, 2, 1, 1, 1, 3, 1, 3, 0] },
    { name: 'Coas Room', note: 'ruang dokter muda', counts: [0, 0, 1, 1, 1, 2, 2, 2, 0] },
    { name: 'Ruang diskusi', note: 'Discussion Room', counts: [1, 3, 2, 1, 1, 2, 2, 2, 0] },
    { name: 'Ruang observasi bedah', note: 'Surgical Observation Room', counts: [1, 1, 0, 0, 0, 0, 0, 0, 0] },
    { name: 'Medical Digital Library', note: 'termasuk Library di 7F', counts: [0, 1, 1, 0, 0, 0, 0, 1, 1] },
    { name: 'Auditorium', note: '50 dan 25 kursi', counts: [0, 0, 0, 0, 0, 0, 0, 0, 2] },
    { name: 'Ruang kelas', note: 'Classroom', counts: [0, 0, 0, 0, 0, 0, 0, 0, 3] },
    { name: 'Ruang OSCE', note: 'ujian keterampilan klinik', counts: [0, 0, 0, 0, 0, 0, 0, 0, 7] },
  ],
};

/**
 * Lapisan halaman Struktural. Bentuknya ada di public/xray/*.json, diukur dari 04_STRUKTUR.dwg (lembar S-01 s/d S-19).
 * Jumlah dan ukuran di bawah ini dihitung dari gambar yang sama. `facts` berisi [nama, nilai].
 */

export const STRUCTURE_LEVELS = [
  ['-7,400', -7.4], ['-3,200', -3.2], ['+0,800', 0.8], ['+7,000', 7], ['+11,200', 11.2], ['+15,400', 15.4],
  ['+19,600', 19.6], ['+23,800', 23.8], ['+28,000', 28], ['+32,200', 32.2], ['+36,400', 36.4],
];

const TONE = {
  cap: 0xb58a55, pile: 0xd3bd97, tie: 0x8d6a42, earth: 0x8c9189, tank: 0x6fa3b5,
  column: 0x2e7d8c, extra: 0x86b6bd, liftRoom: 0x1d4f5c,
  slab: 0xb9c7c9, beam: 0x6f8792, ramp: 0xc9a24f,
  core: 0xb3614a,
};

export const structureLayers = [
  {
    id: 'fondasi',
    label: 'Foundation Plan',
    file: '/xray/fondasi.json',
    legend: [
      ['cap', 'Pile cap'], ['pile', 'Tiang pancang'], ['tie', 'Tie beam dan sloof'], ['earth', 'Dinding penahan tanah'], ['tank', 'Dinding GWT dan IPAL'],
    ],
    facts: [
      ['Pile cap', '117 buah, 13 tipe'],
      ['Tiang', '1.121 spun pile Ø450 mm, K-500'],
      ['Ujung tiang', '-26,000 m, menunggu hasil sondir'],
      ['Tie beam', '415 bentang, 200 × 400 s/d 500 × 800 mm'],
      ['Dinding penahan', 'tebal 250 mm'],
      ['Dasar GWT', '-6,000 m'],
      ['Dasar IPAL', '-11,000 m'],
    ],
  },
  {
    id: 'kolom',
    label: 'Column Plan',
    file: '/xray/kolom.json',
    legend: [
      ['column', 'K1 dan K2, 800 × 800 mm'], ['extra', 'K*, kolom menerus yang belum ada di denah arsitektur'], ['liftRoom', 'K5, 500 × 500 mm, ruang mesin lift'],
    ],
    facts: [
      ['Titik kolom', '139 titik K1 dan K2'],
      ['Basement', '47 kolom'],
      ['Semi basement', '125 kolom'],
      ['Lantai dasar dan 1', '129 kolom per lantai'],
      ['Lantai 7', '83 kolom'],
      ['Beton', "fc' 35 MPa"],
    ],
  },
  {
    id: 'lantai',
    label: 'Floor Plan',
    file: '/xray/lantai.json',
    legend: [['slab', 'Pelat lantai'], ['beam', 'Balok'], ['ramp', 'Ramp kendaraan']],
    facts: [
      ['Pelat', 'S1 dan S2 150 mm, S3 200 mm'],
      ['Balok', '2.678 bentang, 200 × 400 s/d 500 × 800 mm'],
      ['Lantai dasar', '5.343 m²'],
      ['Lantai 2', '4.352 m²'],
      ['Lantai 7', '3.283 m²'],
      ['Parkir', 'split level, beda tinggi 2,1 sampai 3,1 m'],
    ],
  },
  {
    id: 'dinding',
    label: 'Shearwall Plan',
    file: '/xray/dinding.json',
    legend: [['core', 'Dinding geser, inti lift dan tangga'], ['earth', 'Dinding penahan tanah']],
    facts: [
      ['SW1', 'tebal 300 mm'],
      ['SW2', 'tebal 400 mm'],
      ['SW3', 'tebal 450 mm'],
      ['Pit lift L3 s/d L6', '-9,000 m'],
      ['Pit lift L2 dan L7', '-4,800 m'],
      ['Beton', "fc' 40 MPa"],
    ],
  },
].map((layer) => ({ ...layer, legend: layer.legend.map(([tone, text]) => ({ color: TONE[tone], text })) }));

export const STRUCTURE_TONES = TONE;
export const STRUCTURE_NOTE = 'Rancangan awal dari set gambar struktur RS dan gedung parkir, wajib diverifikasi perencana struktur. Struktur Gedung FK belum ada di set ini.';

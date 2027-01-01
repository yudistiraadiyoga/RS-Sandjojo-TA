/**
 * Konteks tapak dalam sumbu model: meter, x ke timur laut (Jl. Perkebunan), z ke tenggara (Gedung FK).
 * Koordinat diukur dari lembar 02 "Situasi" (1:1500) dan lembar 05 "Siteplan Ground Floor" (1:750)
 * pada 61200528_GAMBAR KERJA.pdf. Kotak ditulis [x0, z0, x1, z1].
 *
 * Jalan umum, median, jalur kampus, plaza, taman, dan halaman RS ada di masterPlan.js, langsung dari DWG.
 *
 * Yang tidak ada ukurannya di gambar dan hanya indikatif: tinggi blok kampus, massa sekitar, trek dan garis lapangan,
 * letak pohon tambahan, lampu, lalu lintas, dan figur manusia.
 */

/** Kapling RS dan gedung parkir. */
export const parcels = {
  hospital: [-9, -44.4, 68.6, 36],
  parking: [-54.8, -44.4, -16.9, 9.5],
};

/** Kapling Gedung FK. */
export const facultyParcel = [-9.3, 36, 68.6, 84.3];

/** Tinggi tanah kawasan. Jalan pada model SketchUp berada di -1,35 m; lantai dasar RS di +0,80 m. */
export const groundLevel = -1.35;

/**
 * Batas tapak yang digambar oleh model SketchUp arsitek: podium RS, gedung parkir, Gedung FK, dan jalan taman di
 * belakang RS. Di dalamnya kawasan tidak digambar lagi, kecuali `fillers` untuk celah yang kosong pada model.
 */
export const siteOutline = [
  [-53.9, -44.5], [68.7, -44.5], [68.7, 82.2], [-4.2, 82.2], [-9.6, 76.8], [-9.6, 69], [-21.5, 69], [-21.5, 18.9], [-45, 18.9], [-45, 9.2], [-53.9, 9.2],
];
export const fillers = {
  paving: [[-15.7, -35.3, -9.3, 9.4], [-53.9, 7.4, -15, 9.4]],
  grass: [[-19.8, 36.6, -11.6, 55]],
};
/** Bukaan jalan masuk di trotoar, dari tepi jalan ke tapak: kotak dan tinggi kedua ujungnya dari `groundLevel`. */
export const gates = {
  subeno: [[24, 29, 0.33], [31.6, 35.6, 0.33], [-51, -46.2, 0.33], [-15.5, -8, 0]],
  perkebunan: [[-21, -12.6, 0.33], [32.2, 41.8, 0]],
};

/** Ramp kendaraan ke Semi Basement, tinggi dari muka jalan. */
export const basementRamp = { box: [0.94, -35, 8.14, -27.4], from: 1, to: -1.75 };

/**
 * Lapangan di tengah kawasan: lapangan bola yang dilingkari trek lari, di blok 68 x 102 m dari Master Plan.
 * `ring` mulai dari sudut barat laut, searah jarum jam; `bands` diukur dari sisi utara.
 *
 * Ukuran trek dari World Athletics Track and Field Facilities Manual, Figure 8.3.6c (Standard Short Track):
 * jari-jari tepi dalam 17,205 m dan enam lintasan 1 m. Bagian lurus dihitung agar garis lari lintasan 1 tepat 200 m.
 * Kemiringan tikungan 10 derajat tidak digambar. Lapangan bola 56 x 30 m adalah yang muat di dalamnya dengan jarak
 * aman 1,2 m ke trek; Master Plan hanya menggambar dua gawang, jadi garisnya indikatif.
 */
export const field = {
  ring: [[-90.1, 21.4], [-22.1, 20.9], [-21.4, 122.9], [-89.4, 123.4]],
  bands: [0, 14.2, 37.3, 62.3, 85.4, 102],
  track: { center: [34, 51], radius: 17.205, straight: 45.022, lanes: 6, lane: 1 },
  pitch: { width: 30, length: 56, circle: 5, area: [18, 8], goalArea: [9, 3], spot: 6, goal: [5, 2] },
};

/**
 * `campus`: tinggi blok kampus, berurutan dengan `buildings` di masterPlan.js. Tingginya tidak digambar sehingga hanya indikatif.
 * `center`: Innovative Program Center. Master Plan hanya menulis namanya, jadi bentuk, tinggi, dan garis lantainya
 * (`storeys`, tinggi lantai di atas dasar) diambil dari model SketchUp arsitek, diletakkan mengikuti Gedung FK.
 */
export const masses = {
  campus: [15, 13, 14, 14],
  center: [
    {
      ring: [[-3.1, 112.9], [-4.5, 169.7], [52.4, 170.7], [53.7, 115]],
      holes: [[[13, 153.6], [13.7, 130.2], [36.6, 130.8], [35.9, 154.3]]],
      height: 25.2,
      storeys: [7, 12.6, 16.8, 21],
    },
    { ring: [[35.2, 170.7], [35, 181.2], [2.1, 180.2], [1.7, 194.4], [51.7, 195.8], [52.4, 170.7]], height: 12.6, storeys: [7] },
  ],
};

/** Orang yang berdiri di [x, z, tinggi pijakan], di luar jalur kendaraan dan jalur jalan kaki. */
export const people = [
  [36, -33.4, 0.66], [30.6, -33, 0.66], [12.6, -33.4, 0.66], [23.4, -33.1, 0.66], [59.4, 3, 0.66], [59, 22.6, 0.66],
  [7.1, 20.6, 0.71], [7.9, 20.1, 0.71], [13.1, 30.2, 0.71], [-7.4, 31.2, 0.71], [22, 46, 0.66], [35.4, 36.6, 0.66], [-20, -46.4, -1.21], [-18.6, 20, -1.3],
  [51.6, -29.7, 0.81], [52.3, -29.1, 0.81], [56.6, -23.1, 0.81], [47.2, -32.9, 0.66],
];

/** Jalur jalan lingkar dari Master Plan: `west` dan `east` di jalur luar (mobil, motor), `inner` di sisi kampus. */
const ringRoad = {
  west: [
    [430, -67.7], [119.9, -67.7], [45.9, -68.3], [-117.9, -68.5], [-129.3, -68], [-144.5, -65.4], [-154, -62.8], [-162.5, -59.6],
    [-183.7, -49.1], [-189.6, -45.1], [-197.2, -39.1], [-205.3, -31.2], [-214.1, -21.2], [-224.1, -6.4], [-228.6, 1.9], [-235, 17.3],
    [-238, 30.7], [-239.9, 41.8], [-241.3, 73.4], [-240.9, 103.2], [-241.6, 122.2], [-248.6, 145.6], [-254.8, 160.9], [-259.7, 170.6],
  ],
  westBike: [
    [430, -67], [119.9, -67], [45.9, -67.6], [-117.9, -67.8], [-129.2, -67.3], [-144.3, -64.7], [-153.7, -62.2], [-162.2, -59],
    [-183.4, -48.5], [-189.2, -44.6], [-196.8, -38.6], [-204.8, -30.7], [-213.6, -20.8], [-223.5, -6.1], [-228, 2.2], [-234.3, 17.5],
    [-237.3, 30.8], [-239.2, 41.9], [-240.6, 73.4], [-240.2, 103.2], [-240.9, 122.3], [-247.9, 145.8], [-254.2, 161.2], [-259.4, 171.6],
  ],
  east: [
    [-261.3, 164.9], [-258.4, 159.2], [-252.4, 144.3], [-245.6, 121.7], [-244.9, 103.2], [-245.3, 73.3], [-243.9, 41.5], [-241.9, 29.9],
    [-238.8, 16.1], [-232.2, 0], [-227.4, -8.6], [-217.2, -23.7], [-208.3, -33.9], [-200, -42], [-192, -48.3], [-185.6, -52.6],
    [-164.1, -63.2], [-155.1, -66.7], [-145.3, -69.3], [-129.9, -72], [-118.1, -72.5], [45.9, -72.3], [119.9, -71.7], [430, -71.7],
  ],
  eastBike: [
    [-261.6, 163.9], [-259.1, 158.9], [-253, 144.1], [-246.3, 121.6], [-245.6, 103.2], [-246, 73.2], [-244.6, 41.5], [-242.6, 29.7],
    [-239.5, 15.8], [-232.8, -0.3], [-228, -9], [-217.8, -24.2], [-208.8, -34.4], [-200.5, -42.5], [-192.5, -48.9], [-185.9, -53.3],
    [-164.5, -63.9], [-155.3, -67.3], [-145.4, -70], [-130, -72.7], [-118.1, -73.2], [45.9, -73], [119.9, -72.4], [430, -72.4],
  ],
  inner: [
    [-125.4, -51.5], [-139.8, -48.8], [-157.5, -44], [-177.1, -33.7], [-189.7, -23], [-200, -12.9], [-213.3, 7.4], [-217.3, 17.1],
    [-221.7, 30.5], [-223.3, 42.6], [-224.6, 60.8], [-224.6, 119.2], [-222, 139.3], [-213.9, 162.4], [-206.6, 174.6], [-199.7, 184.6],
    [-183.4, 200.1], [-171, 207.7], [-152.9, 217.2], [-137.4, 221.1], [-123.3, 223.8], [-120.5, 223.9], [-84.7, 221.6], [-46.8, 220.2],
  ],
};

/**
 * Lalu lintas. Titik jalur ditulis [x, z] atau [x, z, tinggi di atas jalan], sebab halaman RS naik dari jalan ke lobi.
 * Arah mengikuti tapak: lajur kiri, masuk dari jalur lambat ke drop-off lobi, dan ambulans dari Jl. Perkebunan ke
 * kanopi UGD. Median Jl. H. Subeno menerus di depan RS, jadi kendaraan dari
 * dan ke Jl. Perkebunan memakai jalur dalam. Jumlah dan jadwalnya hanya indikatif.
 * Seluruh jadwal berulang tiap `period` detik; `speed` dalam meter per detik.
 */
/** Di depan undakan lobi, lalu keluar ke jalur lambat Jl. H. Subeno. */
const lobby = [[61.6, -24, 0.9], [53, -34.8, 0.9], [45, -37.8, 0.9], [27, -37.8, 0.9], [27, -44.3, 0.25], [27, -51.4]];
const fromSouth = [[77.6, 330], [77.4, 252], [71.4, 235], [71.4, 219], [73.6, 206], [73.7, 100]];
export const traffic = {
  period: 120,
  routes: {
    'Subeno ke barat daya': { path: ringRoad.west, speed: 11 },
    'Subeno ke timur laut': { path: ringRoad.east, speed: 11.4 },
    'Subeno ke barat daya, motor': { path: ringRoad.westBike, speed: 12.6 },
    'Subeno ke timur laut, motor': { path: ringRoad.eastBike, speed: 13 },
    'Perkebunan ke Subeno': { path: [...fromSouth, [73.7, -51.4], ...ringRoad.inner], speed: 10, corner: 5.5, radius: 8 },
    'Subeno ke Perkebunan': {
      path: [[430, -53.5], [118, -53.5], [82.8, -51.8], [82.8, 100], [82.2, 204], [75.3, 219], [75.3, 235], [83, 252], [83.6, 330]], speed: 10.4, corner: 5.5, radius: 8,
    },
    'Halaman FK': {
      path: [...fromSouth, [73.7, 87.6], [62.5, 87.6], [62.5, 82, -0.1], [62.5, 37.6, -0.1], [69, 37.6, -0.1], [73.7, 37.6], [73.7, -51.4], ...ringRoad.inner], speed: 10, corner: 4.4, radius: 5,
    },
    'Drop-off lobi': {
      path: [...fromSouth, [73.7, -15.6], [68.7, -16.6, 0.25], [64.8, -20, 0.9], ...lobby],
      speed: 10, corner: 4.2, radius: 5, stops: [{ at: [57.9, -28.6], wait: 6 }],
    },
    'Halaman parkir': {
      path: [
        [430, -53.5], [118, -53.5], [70, -51.4], [33.6, -51.4], [33.6, -44.3, 0.25], [33.6, -37.8, 0.9], [-1, -37.8, 0.9], [-8, -37.8, 0], [-15.5, -37.8, 0],
        [-21.5, -37.8, 0.7], [-29, -37.4, 1.88], [-36.5, -37.4, 1.88], [-44, -37.6, 0.98], [-48.4, -37.6, 0.9], [-48.4, -41.5, 0.9], [-48.4, -44.4, 0.25],
        [-48.4, -51.4], ...ringRoad.inner,
      ],
      speed: 11, corner: 4.4, radius: 5,
    },
    'Ambulans ke UGD': {
      path: [...fromSouth, [73.7, 36.4], [68.7, 36.4, -0.1], [63.4, 35.4, -0.1], [63.4, 31.6, -0.1], [63.4, 21.4, 1.9], [63, 14, 1.9], [63, 5, 1.9], [63.4, -1.8, 1.9], [63.4, -9.8, 0.9], [63, -22, 0.9], ...lobby.slice(1)],
      speed: 12, corner: 4.6, radius: 4.5, stops: [{ at: [63, 9.6], wait: 12 }],
    },
  },
  /** [jenis, rute, detik mulai]. Diatur agar tidak ada kendaraan yang bertumpuk di persimpangan. */
  trips: [
    ['ambulans', 'Ambulans ke UGD', 0],
    ['mobil', 'Drop-off lobi', 111],
    ['mobil', 'Drop-off lobi', 30],
    ['mobil', 'Drop-off lobi', 85],
    ['mobil', 'Halaman parkir', 62],
    ['mobil', 'Halaman parkir', 29.2],
    ['motor', 'Halaman parkir', 93.1],
    ['mobil', 'Halaman FK', 57.9],
    ['motor', 'Halaman FK', 74],
    ['mobil', 'Perkebunan ke Subeno', 89.3],
    ['mobil', 'Perkebunan ke Subeno', 8.8],
    ['motor', 'Perkebunan ke Subeno', 37.3],
    ['motor', 'Perkebunan ke Subeno', 97.5],
    ['mobil', 'Subeno ke Perkebunan', 118.4],
    ['mobil', 'Subeno ke Perkebunan', 38.4],
    ['mobil', 'Subeno ke Perkebunan', 78.4],
    ['motor', 'Subeno ke Perkebunan', 79.8],
    ['motor', 'Subeno ke Perkebunan', 19.8],
    ['mobil', 'Subeno ke barat daya', 88.8],
    ['mobil', 'Subeno ke barat daya', 12.8],
    ['mobil', 'Subeno ke barat daya', 64.8],
    ['mobil', 'Subeno ke timur laut', 77.9],
    ['mobil', 'Subeno ke timur laut', 101.4],
    ['mobil', 'Subeno ke timur laut', 4.4],
    ['mobil', 'Subeno ke timur laut', 19.4],
    ['mobil', 'Subeno ke timur laut', 44.4],
    ['mobil', 'Subeno ke timur laut', 61.4],
    ['motor', 'Subeno ke barat daya, motor', 3.06],
    ['motor', 'Subeno ke barat daya, motor', 8.56],
    ['motor', 'Subeno ke barat daya, motor', 33.06],
    ['motor', 'Subeno ke barat daya, motor', 40.06],
    ['motor', 'Subeno ke barat daya, motor', 82.56],
    ['motor', 'Subeno ke timur laut, motor', 115.44],
    ['motor', 'Subeno ke timur laut, motor', 18.94],
    ['motor', 'Subeno ke timur laut, motor', 37.94],
    ['motor', 'Subeno ke timur laut, motor', 71.44],
    ['motor', 'Subeno ke timur laut, motor', 91.44],
  ],
};

/** Orang yang berjalan bolak-balik di `path` pada ketinggian `y` meter. */
export const walks = [
  { name: 'Trotoar Jl. H. Subeno', y: -1.22, path: [[0.5, -46.8], [46.5, -46.8]], people: ['pengunjung', 'pengunjung', 'koas', 'pengunjung'] },
  { name: 'Trotoar depan parkir', y: -1.22, path: [[-45, -46.8], [-17, -46.8]], people: ['pengunjung', 'pengunjung'] },
  { name: 'Trotoar seberang', y: -1.22, path: [[-90, -75.3], [58, -75.6]], people: ['pengunjung', 'pengunjung', 'pengunjung', 'pengunjung'] },
  { name: 'Trotoar Jl. Perkebunan', y: -1.22, path: [[69.9, -10], [69.9, 30]], people: ['pengunjung', 'koas', 'pengunjung'] },
  { name: 'Trotoar FK', y: -1.22, path: [[69.9, 44], [69.9, 82]], people: ['koas', 'koas', 'pengunjung'] },
  { name: 'Serambi depan', y: 0.66, path: [[10, -33.3], [44.6, -33.3]], people: ['pengunjung', 'medis'] },
  { name: 'Undakan lobi', y: 0.81, path: [[48.9, -31.2], [57.4, -20.8]], people: ['pengunjung', 'pengunjung', 'medis', 'pengunjung'] },
  { name: 'Teras UGD', y: 0.66, path: [[58.8, 5], [58.8, 21]], people: ['medis', 'medis'] },
  { name: 'Jalan taman di belakang RS', y: -1.3, path: [[-18, 14], [-18, 33], [-13.8, 40.5], [-13.8, 67]], people: ['koas', 'pengunjung', 'koas', 'pengunjung', 'koas'] },
  { name: 'Sisi University Access Road', y: -1.22, path: [[-13.8, 71], [-13.2, 96]], people: ['koas', 'medis'] },
  { name: 'Boulevard Kawasan', y: -1.22, path: [[-14, 95], [4, 95.4], [27, 95.2], [56, 94.6]], people: ['koas', 'koas', 'pengunjung', 'pengunjung'] },
  { name: 'Jalur kampus utara', y: -1.22, path: [[-47, 15.4], [-140, 15.6]], people: ['koas', 'koas', 'pengunjung', 'koas'] },
  { name: 'Garden Courtyard', y: 0.71, path: [[12.9, 9.4], [12.9, 31.6], [-6, 31.8]], people: ['pengunjung', 'medis', 'pengunjung'] },
  { name: 'Garden Courtyard sisi utara', y: 0.71, path: [[7.2, 9.4], [7.2, 21]], people: ['pengunjung', 'koas'] },
  { name: 'Selasar ke Gedung FK', y: 0.66, path: [[21.9, 35.4], [21.9, 53.4]], people: ['koas', 'koas', 'medis', 'koas'] },
  { name: 'Roof garden lantai 2', y: 11.24, path: [[-2.6, 4.4], [15.2, 4.4]], people: ['medis', 'pengunjung', 'pengunjung'] },
  { name: 'Jembatan taman lantai 2', y: 11.24, path: [[18.4, 9], [18.4, 35.6]], people: ['koas', 'pengunjung'] },
  { name: 'Taman lantai 4 ke Gedung FK', y: 19.64, path: [[28.2, 9], [28.2, 34.8]], people: ['koas', 'koas', 'medis', 'pengunjung'] },
  { name: 'Roof garden lantai 5', y: 23.84, path: [[-22.4, -31], [-22.4, -15.6]], people: ['pengunjung', 'medis', 'pengunjung'] },
  { name: 'Roof garden lantai 5 sisi parkir', y: 23.84, path: [[-26.4, -24], [-26.4, -12.4]], people: ['pengunjung', 'pengunjung'] },
  { name: 'Teras lantai 7', y: 32.24, path: [[-42.6, -27.2], [-28.2, -27.2]], people: ['pengunjung', 'medis'] },
  { name: 'Roof garden lantai 7', y: 32.24, path: [[9.4, -15.2], [19.8, -15.2]], people: ['medis', 'pengunjung'] },
];

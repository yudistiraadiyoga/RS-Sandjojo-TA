/**
 * Enam sistem pada halaman MEP. Letak alat dan shaft diukur dari denah L-02 s/d L-12, tinggi dan urutannya dari skema tegak
 * P-01 s/d P-06, E-01 s/d E-04, dan G-01, G-02. `pipes` memberi warna dan jari-jari (meter) untuk tiap jenis jalur di berkasnya.
 */

const pipe = (color, text, r = 0.1) => ({ color, text, r });

export const mepLayers = [
  {
    id: 'air-bersih',
    label: 'Air Bersih',
    color: 0x2f7fb5,
    pipes: {
      'Suplai ke rooftank': pipe(0x1c4f7c, 'Suplai dari GWT ke rooftank', 0.14),
      'Gravitasi, basement sampai lantai 4': pipe(0x2f7fb5, 'Zona gravitasi, basement s/d lantai 4'),
      'Booster, lantai 5 sampai 7': pipe(0x4fb3c9, 'Zona booster, lantai 5 s/d 7'),
      'Air panas': pipe(0xd8863b, 'Air panas'),
    },
    facts: [['Kebutuhan', '120 m³/hari'], ['GWT air bersih', '2 × 120 m³'], ['GWT air baku', '2 × 86 m³'], ['Rooftank', '2 × 16,2 m³']],
  },
  {
    id: 'proteksi-kebakaran',
    label: 'Proteksi Kebakaran',
    color: 0xc4382f,
    pipes: {
      'Pipa utama Ø6"': pipe(0x8f1f1a, 'Pipa utama Ø6"', 0.15),
      'Hydrant Ø4"': pipe(0xc4382f, 'Pipa tegak hydrant Ø4"', 0.13),
      Sprinkler: pipe(0xe2998a, 'Sprinkler', 0.05),
      'Udara bertekanan (PAF)': pipe(0x8d7399, 'Udara bertekanan tangga darurat', 0.2),
    },
    facts: [['Hydrant gedung', '43 titik'], ['Sprinkler', '3.052 titik'], ['Hydrant halaman', '4 titik'], ['APAR', '135 tabung'], ['Pompa', '1.000 USGPM, listrik dan diesel']],
  },
  {
    id: 'air-kotor',
    label: 'Air Kotor',
    color: 0x7a5233,
    pipes: {
      'Air kotor (kloset)': pipe(0x7a5233, 'Air kotor ke STP'),
      'Air bekas': pipe(0xb7925e, 'Air bekas ke IPAL'),
      Vent: pipe(0x93a5a8, 'Vent', 0.08),
    },
    facts: [['Debit', '96 m³/hari'], ['STP black water', '50 m³/hari'], ['IPAL grey water', '70 m³/hari']],
  },
  {
    id: 'air-hujan',
    label: 'Air Hujan',
    color: 0x97508f,
    pipes: {
      'Pipa tegak': pipe(0x97508f, 'Pipa tegak air hujan Ø4"', 0.12),
      'Pipa mendatar ke storage': pipe(0xb983b4, 'Pipa mendatar ke storage', 0.14),
      'Ke filter dan tangki air baku': pipe(0x5d4a86, 'Ke filter dan tangki air baku', 0.12),
    },
    facts: [['Roof drain', '30 titik'], ['Storage air hujan', '134 m³'], ['Luapan', '13 sumur resapan, letaknya belum ada di gambar']],
  },
  {
    id: 'kelistrikan',
    label: 'Kelistrikan',
    color: 0xd0a11f,
    pipes: {
      'Tegangan menengah': pipe(0x8a6a10, 'Tegangan menengah 20 kV', 0.14),
      'Kabel daya utama': pipe(0xb9860f, 'Kabel daya utama', 0.14),
      'Kabel tegak panel lantai': pipe(0xd0a11f, 'Kabel tegak ke panel lantai', 0.15),
      'Kabel ke ruang panel khusus': pipe(0xe2bd55, 'Ke ruang panel khusus'),
      'Kabel panel surya': pipe(0x4d8f86, 'Kabel panel surya'),
      'Penyalur petir': pipe(0x5e6b73, 'Penyalur petir', 0.08),
    },
    facts: [['Kebutuhan', '1.855 kW'], ['PLN', '2.425 kVA'], ['Trafo', '2 × 1.600 kVA'], ['Genset', '2 × 1.700 kVA'], ['Panel surya', '85,8 kWp']],
  },
  {
    id: 'gas-medis',
    label: 'Gas Medis',
    color: 0x3d8b57,
    pipes: {
      'Dari sentral gas': pipe(0x1f5c38, 'Dari sentral gas ke shaft', 0.14),
      'Pipa tegak di shaft': pipe(0x3d8b57, 'Pipa tegak di shaft', 0.16),
      'Distribusi ke ruang': pipe(0x7cbb8b, 'Distribusi ke ruang', 0.09),
      'Udara tekan 8 bar klinik gigi': pipe(0x3f8fa0, 'Udara tekan 8 bar klinik gigi'),
    },
    facts: [['Outlet oksigen', '356'], ['Outlet vakum', '312'], ['Outlet udara tekan', '128'], ['Tangki oksigen cair', '2 × 3.000 liter']],
  },
].map((layer) => ({
  ...layer,
  file: `/xray/mep-${layer.id}.json`,
  legend: Object.values(layer.pipes).map(({ color, text }) => ({ color, text, thin: true })),
}));

export const MEP_NOTE = 'Alat dan shaft mengikuti gambar. Jalur mendatar, riser suplai air, dan riser gas medis skematik: gambar hanya menyebut ruang yang dilayani, belum rutenya. Tebal pipa diperbesar supaya terbaca.';

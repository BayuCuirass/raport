/**
 * Data Kurikulum Merdeka PAUD: Elemen Capaian Pembelajaran (CP),
 * Tujuan Pembelajaran (TP) siap pilih, Topik populer, dan Catatan Cepat.
 */

export const KELOMPOK_OPTIONS = [
  { id: 'KB', label: 'KB (Kelompok Bermain)', defaultUsia: '3-4 Tahun' },
  { id: 'TK A', label: 'TK A', defaultUsia: '4-5 Tahun' },
  { id: 'TK B', label: 'TK B', defaultUsia: '5-6 Tahun' },
];

export const USIA_OPTIONS = ['2-3 Tahun', '3-4 Tahun', '4-5 Tahun', '5-6 Tahun'];

export const SEMESTER_OPTIONS = ['Semester 1', 'Semester 2'];

export const TINGKAT_CAPAIAN = [
  {
    id: 'bsb',
    label: 'Sangat Baik (Mandiri & Konsisten)',
    short: 'Sangat Baik',
  },
  {
    id: 'bsh',
    label: 'Sesuai Harapan (Berkembang Baik)',
    short: 'Sesuai Harapan',
  },
  {
    id: 'mb',
    label: 'Mulai Berkembang (Dengan Bimbingan)',
    short: 'Mulai Berkembang',
  },
];

export const TOPIK_POPULER = [
  'Diri Sendiri & Tubuhku',
  'Keluargaku Tersayang',
  'Hewan Ciptaan Tuhan',
  'Tanaman di Sekitarku',
  'Lingkungan Sekolah & Rumah',
  'Makanan & Minuman Sehat',
  'Kendaraan & Transportasi',
  'Alam Semesta & Cuaca',
  'Cita-Cita & Profesi',
  'Budaya & Tanah Airku',
];

export const CP_ELEMENTS = [
  {
    id: 'agama',
    number: 1,
    code: '01',
    title: 'Nilai Agama dan Budi Pekerti',
    shortTitle: 'Agama & Budi Pekerti',
    color: '#0f766e',
    description:
      'Mengenal Tuhan YME, pembiasaan ibadah, akhlak mulia, menyayangi makhluk hidup, dan menjaga kebersihan.',
    tpPresets: [
      'Mengenal Tuhan Yang Maha Esa melalui ciptaan-Nya (hewan, tumbuhan, dan alam sekitar)',
      'Membiasakan berdoa sebelum dan sesudah melakukan kegiatan dengan tertib',
      'Mengenal dan mempraktikkan kegiatan ibadah sehari-hari sesuai agama yang dianut',
      'Menunjukkan perilaku santun, jujur, dan menyayangi teman serta makhluk hidup',
      'Menjaga kebersihan diri dan lingkungan sekitar sebagai bentuk rasa syukur',
    ],
    quickPositif: [
      'tertib dan khusyuk saat berdoa bersama',
      'menunjukkan sikap penyayang terhadap hewan dan tanaman',
      'terbiasa mengucapkan salam, terima kasih, dan minta maaf',
      'senang membantu teman dan menjaga kebersihan kelas',
      'semangat menghafal doa sehari-hari dan surat pendek',
    ],
    quickStimulasi: [
      'perlu diingatkan agar lebih fokus saat berdoa bersama',
      'perlu dibiasakan mengucapkan kata tolong dan terima kasih secara konsisten',
      'masih perlu bimbingan dalam menjaga kebersihan setelah bermain',
      'perlu stimulasi lanjutan untuk menghafal doa harian secara mandiri',
    ],
  },
  {
    id: 'jatidiri',
    number: 2,
    code: '02',
    title: 'Jati Diri',
    shortTitle: 'Jati Diri',
    color: '#b45309',
    description:
      'Mengelola emosi, kemandirian, percaya diri, kerja sama dengan teman, aturan main, dan motorik.',
    tpPresets: [
      'Mengenali, mengekspresikan, dan mengelola emosi diri secara wajar',
      'Menunjukkan sikap percaya diri, mandiri, dan bertanggung jawab dalam kegiatan bermain',
      'Mampu bekerja sama, berbagi, dan menghargai teman saat bermain kelompok',
      'Mengenal dan mematuhi aturan serta kesepakatan sederhana di kelas',
      'Menggunakan koordinasi motorik kasar dan halus untuk aktivitas fisik dan merawat diri',
    ],
    quickPositif: [
      'berani tampil dan percaya diri saat bercerita di depan kelas',
      'mandiri menyiapkan perlengkapan dan merapikan mainan sendiri',
      'mau berbagi mainan dan sabar menunggu giliran bersama teman',
      'lincah dan terampil dalam kegiatan motorik kasar maupun halus',
      'mampu mengendalikan emosi dengan baik saat menghadapi tantangan',
    ],
    quickStimulasi: [
      'masih malu-malu saat diminta tampil atau berbicara di depan teman',
      'perlu bimbingan untuk lebih sabar menunggu giliran dan berbagi',
      'masih perlu pendampingan saat merapikan peralatan setelah selesai bermain',
      'perlu latihan tambahan untuk menguatkan koordinasi motorik halus',
    ],
  },
  {
    id: 'literasi',
    number: 3,
    code: '03',
    title: 'Dasar-Dasar Literasi dan STEAM',
    shortTitle: 'Literasi & STEAM',
    color: '#1d4ed8',
    description:
      'Keaksaraan awal, berhitung/pola, rasa ingin tahu sains, eksplorasi alat/teknologi, dan ekspresi seni.',
    tpPresets: [
      'Mengenal keaksaraan awal melalui gambar, huruf, bunyi, dan cerita sederhana',
      'Mengenal konsep bilangan, berhitung, pola, bentuk, dan ukuran dengan benda konkret',
      'Menunjukkan rasa ingin tahu melalui pengamatan dan eksperimen sains sederhana',
      'Menggunakan alat dan bahan di sekitar untuk berkarya atau memecahkan masalah sederhana',
      'Mengekspresikan ide dan imajinasi melalui karya seni (menggambar, mewarnai, bernyanyi, membentuk)',
    ],
    quickPositif: [
      'aktif bertanya dan antusias saat mengamati benda atau percobaan sederhana',
      'mampu mengenal huruf, kosakata baru, dan menceritakan kembali isi gambar',
      'teliti dalam membilang benda, mengelompokkan warna, dan menyusun pola',
      'kreatif dan tekun saat menggambar, menggunting, menempel, atau menyusun balok',
      'mampu mengikuti instruksi bertahap dengan baik',
    ],
    quickStimulasi: [
      'perlu stimulasi lanjutan dalam mengenal dan merangkai huruf atau angka',
      'perlu latihan rutin dalam memegang pensil dan menggunting sesuai pola',
      'masih perlu bimbingan untuk mempertahankan fokus hingga karya selesai',
      'perlu didorong agar lebih berani mengungkapkan ide dan pendapatnya',
    ],
  },
];

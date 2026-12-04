import { CP_ELEMENTS } from './data.js';

function cleanText(text) {
  return (text || '').trim().replace(/\s+/g, ' ');
}

function lowerFirst(str) {
  if (!str) return '';
  return str.charAt(0).toLowerCase() + str.slice(1);
}

function joinList(items) {
  const clean = items.map(cleanText).filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} serta ${clean[1]}`;
  return `${clean.slice(0, -1).join(', ')}, serta ${clean[clean.length - 1]}`;
}

function pickByIndex(arr, idx) {
  return arr[((idx % arr.length) + arr.length) % arr.length];
}

/**
 * Menyusun narasi rapor PAUD secara lokal (tanpa API key, langsung jadi)
 * sesuai struktur Kurikulum Merdeka PAUD.
 */
export function generateLocalNarrative({
  student,
  cpId,
  topik,
  tps = [],
  positifNotes = [],
  stimulasiNotes = [],
  customNote = '',
  tingkat = 'bsh',
  style = 'normal', // 'normal' | 'detail' | 'ringkas'
  variation = 0,
}) {
  const cp = CP_ELEMENTS.find((c) => c.id === cpId) || CP_ELEMENTS[0];
  const nama = cleanText(student.nama) || 'Ananda';
  const kelompok = student.kelompok || 'TK B';
  const semester = student.semester || 'Semester 1';
  const topikText = cleanText(topik);
  const anak = student.jk === 'Laki-laki' ? 'putra' : student.jk === 'Perempuan' ? 'putri' : 'Ananda';

  const tpList = tps.map((t) => lowerFirst(cleanText(t))).filter(Boolean);
  const posList = positifNotes.map((p) => lowerFirst(cleanText(p))).filter(Boolean);
  const stimList = stimulasiNotes.map((s) => lowerFirst(cleanText(s))).filter(Boolean);
  const extraNote = cleanText(customNote);

  const levelAdverb =
    tingkat === 'bsb'
      ? pickByIndex(
          ['menunjukkan perkembangan yang sangat baik dan mandiri', 'berkembang sangat baik secara konsisten', 'tampak sangat antusias dan mampu melakukan kegiatan secara mandiri'],
          variation
        )
      : tingkat === 'mb'
      ? pickByIndex(
          ['mulai menunjukkan perkembangan yang positif dengan bimbingan', 'perlahan menunjukkan kemajuan yang baik saat didampingi', 'mulai memahami dan mencoba berbagai kegiatan dengan arahan guru'],
          variation
        )
      : pickByIndex(
          ['menunjukkan perkembangan yang baik sesuai harapan', 'berkembang dengan baik sesuai tahapan usianya', 'menunjukkan kemajuan yang menggembirakan'],
          variation
        );

  const introTemplates = [
    `Selama ${semester} di kelompok ${kelompok}, Ananda ${nama} ${levelAdverb} dalam elemen ${cp.title}.`,
    `Pada akhir ${semester} di kelas ${kelompok}, ${nama} ${levelAdverb} pada aspek ${cp.title}.`,
    `Sepanjang kegiatan belajar di ${semester} (${kelompok}), Ananda ${nama} ${levelAdverb} dalam capaian ${cp.title}.`,
  ];

  let mainParagraph = pickByIndex(introTemplates, variation);

  if (tpList.length > 0) {
    const topikClause = topikText ? ` khususnya melalui topik "${topikText}"` : '';
    const tpJoined = joinList(tpList);
    if (style === 'ringkas') {
      mainParagraph += ` Hal ini terlihat saat ${nama} belajar ${tpJoined}${topikClause}.`;
    } else {
      mainParagraph += ` Dalam berbagai kegiatan bermain dan belajar${topikClause}, ${nama} mampu ${tpJoined}.`;
    }
  } else if (topikText) {
    mainParagraph += ` Hal tersebut tampak saat mengikuti kegiatan bertema "${topikText}" bersama guru dan teman-teman.`;
  }

  if (posList.length > 0) {
    const posJoined = joinList(posList);
    const posTemplates = [
      ` Dari pengamatan sehari-hari, ${nama} terlihat ${posJoined}.`,
      ` Guru juga mengamati bahwa ${nama} ${posJoined}.`,
      ` Sikap positif yang menonjol pada ${nama} antara lain ${posJoined}.`,
    ];
    mainParagraph += pickByIndex(posTemplates, variation);
  }

  if (extraNote) {
    const noteClean = extraNote.endsWith('.') ? extraNote : `${extraNote}.`;
    mainParagraph += ` ${noteClean.charAt(0).toUpperCase() + noteClean.slice(1)}`;
  }

  if (style === 'detail') {
    const detailClosing = {
      agama: ` Pembiasaan nilai-nilai kebaikan dan rasa syukur yang ditunjukkan ${nama} menjadi pondasi penting bagi pembentukan karakter yang santun dan penuh kasih.`,
      jatidiri: ` Kemandirian serta kemampuan bersosialisasi yang terus tumbuh pada diri ${nama} membantunya merasa nyaman, percaya diri, dan siap belajar hal baru di lingkungan sekolah.`,
      literasi: ` Rasa ingin tahu dan keberanian ${nama} dalam bereksplorasi merupakan modal yang sangat berharga untuk mengasah kemampuan berpikir kritis serta kreativitasnya di jenjang berikutnya.`,
    };
    mainParagraph += detailClosing[cp.id] || '';
  }

  // 2. Refleksi Guru (gaya rapor: potensi positif + rencana guru)
  const defaultPotensi = {
    agama: 'sikap santun, jujur, dan penyayang',
    jatidiri: 'karakter mandiri, percaya diri, dan mudah bekerja sama',
    literasi: 'rasa ingin tahu, ketekunan, dan ketelitian',
  };
  const potensi = posList.length > 0 ? joinList(posList) : defaultPotensi[cp.id];
  const tindakMap = {
    agama: [
      'memberikan pembiasaan doa harian, cerita keteladanan, serta praktik merawat lingkungan dalam suasana hangat agar Ananda semakin santun, jujur, dan bersyukur.',
      'memberikan penguatan positif dan keteladanan langsung agar Ananda semakin terbiasa bersikap baik dalam setiap kegiatan.',
    ],
    jatidiri: [
      'memberikan stimulasi pembelajaran yang bervariasi dan menyenangkan, serta pendampingan dalam pengelolaan emosi agar Ananda semakin percaya diri, mandiri, dan berani mencoba pengalaman baru.',
      'memfasilitasi permainan kelompok dan tugas tanggung jawab sederhana agar Ananda semakin percaya diri dan terampil bekerja sama.',
    ],
    literasi: [
      'menyediakan media belajar yang variatif dan kegiatan eksplorasi agar Ananda semakin kreatif, teliti, dan berani mencoba pengalaman baru.',
      'mengajak Ananda bereksplorasi melalui cerita, permainan angka, dan kegiatan berkarya secara bertahap sesuai minatnya.',
    ],
  };
  const tindak = pickByIndex(tindakMap[cp.id] || tindakMap.agama, variation);
  const stimClause = stimList.length > 0 ? ` Saat ini Ananda ${joinList(stimList)}.` : '';
  const refleksiText = `Guru melihat Ananda memiliki potensi positif, yaitu ${potensi}.${stimClause} Selanjutnya, guru akan ${tindak}`;

  // 3. Rekomendasi untuk Orang Tua
  const rekomendasiMap = {
    agama: [
      `Terus ajak Ananda berdoa bersama sebelum makan dan tidur, bacakan kisah teladan, serta berikan apresiasi saat ${anak} Ayah dan Bunda bersikap jujur, sopan, dan menyayangi makhluk hidup.`,
      'Libatkan Ananda dalam kegiatan sederhana di rumah seperti merawat tanaman dan merapikan kamar, sambil menanamkan rasa syukur dalam keseharian.',
    ],
    jatidiri: [
      'Terus berikan kesempatan kepada Ananda untuk belajar mandiri, bereksplorasi, dan menyelesaikan kegiatan sehari-hari. Berikan apresiasi terhadap usaha dan proses yang dilakukan, bukan hanya hasil akhirnya. Dampingi Ananda agar lebih percaya diri, tidak takut melakukan kesalahan, serta mampu menikmati proses belajar tanpa harus selalu mendapatkan hasil yang sempurna.',
      'Berikan Ananda tugas sederhana seperti merapikan mainan, ajak bermain bersama teman sebaya, dan hargai setiap usaha kecilnya agar rasa percaya dirinya tumbuh.',
    ],
    literasi: [
      'Bacakan buku cerita sebelum tidur, ajak Ananda berhitung benda sehari-hari, dan sediakan kertas serta krayon agar imajinasinya tersalurkan. Berikan apresiasi pada proses berkarya, bukan hanya hasilnya.',
      `Ajak ${anak} Ayah dan Bunda berdiskusi tentang hal-hal yang ditemuinya di sekitar untuk menumbuhkan rasa ingin tahu dan memperkaya kosakatanya.`,
    ],
  };
  const rekomendasiText = pickByIndex(rekomendasiMap[cp.id] || rekomendasiMap.agama, variation);

  return {
    cpId: cp.id,
    cpNumber: cp.number,
    cpCode: cp.code,
    cpTitle: cp.title,
    narasi: mainParagraph,
    refleksi: refleksiText,
    potensi,
    tindak,
    rekomendasi: rekomendasiText,
  };
}

// Urutan model yang tersedia di tier gratis (per akhir 2026). Bisa diubah di Pengaturan.
const DEFAULT_GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

/**
 * Opsional: Memanggil Gemini API langsung dari browser jika user memasukkan API Key sendiri.
 */
export async function generateWithGemini({
  apiKey,
  student,
  cpId,
  topik,
  tps = [],
  positifNotes = [],
  stimulasiNotes = [],
  customNote = '',
  tingkat = 'bsh',
  instruction = 'Buat narasi rapor PAUD Kurikulum Merdeka yang hangat, jelas, dan mudah dipahami orang tua.',
  model = '',
  maxRetries = 3,
  retryDelayMs = 8000,
  onRetry = null,
}) {
  const cp = CP_ELEMENTS.find((c) => c.id === cpId) || CP_ELEMENTS[0];
  const prompt = `Anda adalah asisten Guru PAUD ahli Kurikulum Merdeka Indonesia.
Tugas: ${instruction}

Data Anak:
- Nama panggilan: ${student.nama || 'Ananda'}
- Jenis kelamin: ${student.jk || '-'} (gunakan sebutan Ananda, jangan tertukar putra/putri)
- Kelompok / Usia: ${student.kelompok || 'TK B'} (${student.usia || '5-6 Tahun'})
- Semester: ${student.semester || 'Semester 1'}
- Elemen CP: ${cp.title}
- Topik Pembelajaran: ${topik || 'Kegiatan Sehari-hari'}
- Tujuan Pembelajaran: ${tps.length ? tps.join('; ') : 'Sesuai elemen CP'}
- Tingkat Capaian: ${tingkat === 'bsb' ? 'Sangat Baik' : tingkat === 'mb' ? 'Mulai Berkembang' : 'Berkembang Sesuai Harapan'}
- Hal positif yang terlihat: ${positifNotes.join('; ') || '-'}
- Hal yang perlu stimulasi: ${stimulasiNotes.join('; ') || '-'}
- Catatan tambahan guru: ${customNote || '-'}

Balas HANYA dalam format JSON valid tanpa markdown fence dengan kunci tepat berikut:
{
  "narasi": "paragraf narasi perkembangan anak (3-5 kalimat hangat & spesifik)",
  "refleksi": "2-3 kalimat refleksi guru, diawali 'Guru melihat Ananda memiliki potensi positif, yaitu ...' lalu 'Selanjutnya, guru akan ...'",
  "rekomendasi": "1-2 kalimat rekomendasi praktis untuk orang tua di rumah"
}`;

  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.7,
      responseMimeType: 'application/json',
    },
  });

  // Daftar model dicoba berurutan. Model yang tidak tersedia (404/403) atau tidak punya kuota gratis
  // ("limit: 0") dilewati otomatis ke model berikutnya.
  const daftarModel = (model || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const models = daftarModel.length > 0 ? daftarModel : DEFAULT_GEMINI_MODELS;

  let res = null;
  let lastError = '';
  for (const m of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    let skipModel = false;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      if (res.ok) break;
      const errText = await res.text();
      lastError = `Gagal menghubungi Gemini API (${res.status}) pada model ${m}: ${errText.slice(0, 120)}`;
      const noQuota = res.status === 429 && /limit:\s*0/i.test(errText);
      if (res.status === 404 || res.status === 403 || noQuota) {
        skipModel = true;
        break;
      }
      const retryable = [429, 500, 503].includes(res.status);
      if (!retryable || attempt === maxRetries) throw new Error(lastError);
      const wait = retryDelayMs * (attempt + 1);
      if (onRetry) onRetry(Math.round(wait / 1000), attempt + 1, maxRetries);
      await new Promise((r) => setTimeout(r, wait));
    }
    if (res && res.ok) break;
    if (!skipModel) break;
  }
  if (!res || !res.ok) throw new Error(lastError || 'Gagal menghubungi Gemini API.');

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Respons AI kosong. Coba lagi atau gunakan Mode Otomatis.');
  }

  const parsed = JSON.parse(rawText);
  return {
    cpId: cp.id,
    cpNumber: cp.number,
    cpCode: cp.code,
    cpTitle: cp.title,
    narasi: cleanText(parsed.narasi),
    refleksi: cleanText(parsed.refleksi),
    rekomendasi: cleanText(parsed.rekomendasi),
  };
}

/**
 * Memanggil endpoint serverless /api/generate (dipakai saat deploy di Vercel
 * dengan GEMINI_API_KEY di Environment Variable).
 */
export async function generateViaServer({
  student,
  cpId,
  topik,
  tps = [],
  positifNotes = [],
  stimulasiNotes = [],
  customNote = '',
  tingkat = 'bsh',
  instruction = 'Buat narasi rapor PAUD Kurikulum Merdeka yang hangat, jelas, dan mudah dipahami orang tua.',
  model = '',
}) {
  const cp = CP_ELEMENTS.find((c) => c.id === cpId) || CP_ELEMENTS[0];
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      student,
      cpTitle: cp.title,
      topik,
      tps,
      positifNotes,
      stimulasiNotes,
      customNote,
      tingkat,
      instruction,
      model,
    }),
  });

  if (!res.ok) {
    const err = new Error(`Server endpoint unavailable (${res.status})`);
    err.status = res.status;
    throw err;
  }

  const parsed = await res.json();
  return {
    cpId: cp.id,
    cpNumber: cp.number,
    cpCode: cp.code,
    cpTitle: cp.title,
    narasi: cleanText(parsed.narasi),
    refleksi: cleanText(parsed.refleksi),
    rekomendasi: cleanText(parsed.rekomendasi),
  };
}

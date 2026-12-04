/**
 * Vercel Serverless Function: /api/generate
 * Membaca GEMINI_API_KEY dari Environment Variable Vercel agar API Key tetap aman
 * dan pengguna (Mama) bisa langsung memakai Gemini tanpa memasukkan API Key.
 */

const DEFAULT_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

function cleanText(text) {
  return (text || '').trim().replace(/\s+/g, ' ');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(501).json({ error: 'GEMINI_API_KEY belum diatur di Environment Variable Vercel.' });
  }

  try {
    const {
      student = {},
      cpTitle = '',
      topik = '',
      tps = [],
      positifNotes = [],
      stimulasiNotes = [],
      customNote = '',
      tingkat = 'bsh',
      instruction = 'Buat narasi rapor PAUD Kurikulum Merdeka yang hangat, jelas, dan mudah dipahami orang tua.',
      model = '',
    } = req.body || {};

    const prompt = `Anda adalah asisten Guru PAUD ahli Kurikulum Merdeka Indonesia.
Tugas: ${instruction}

Data Anak:
- Nama panggilan: ${student.nama || 'Ananda'}
- Jenis kelamin: ${student.jk || '-'} (gunakan sebutan Ananda, jangan tertukar putra/putri)
- Kelompok / Usia: ${student.kelompok || 'TK B'} (${student.usia || '5-6 Tahun'})
- Semester: ${student.semester || 'Semester 1'}
- Elemen CP: ${cpTitle}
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

    const daftarModel = (model || '')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    const models = daftarModel.length > 0 ? daftarModel : DEFAULT_GEMINI_MODELS;

    let upstream = null;
    let lastError = '';
    for (const m of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      if (upstream.ok) break;
      const errText = await upstream.text();
      lastError = `Gemini API (${upstream.status}) pada model ${m}: ${errText.slice(0, 140)}`;
      const noQuota = upstream.status === 429 && /limit:\s*0/i.test(errText);
      if (!(upstream.status === 404 || upstream.status === 403 || noQuota)) break;
    }

    if (!upstream || !upstream.ok) {
      return res.status(upstream?.status || 502).json({ error: lastError || 'Gagal menghubungi Gemini API.' });
    }

    const data = await upstream.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(502).json({ error: 'Respons Gemini kosong.' });
    }

    const parsed = JSON.parse(rawText);
    return res.status(200).json({
      narasi: cleanText(parsed.narasi),
      refleksi: cleanText(parsed.refleksi),
      rekomendasi: cleanText(parsed.rekomendasi),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}

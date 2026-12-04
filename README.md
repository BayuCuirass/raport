# Asisten Narasi Rapor PAUD — Kurikulum Merdeka

Aplikasi web responsif (HP & Laptop/PC) untuk membantu guru PAUD menyusun narasi rapor Kurikulum Merdeka (Nilai Agama dan Budi Pekerti, Jati Diri, serta Dasar-Dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni), lengkap dengan Refleksi Guru, Rekomendasi Orang Tua, salin ke Microsoft Word, unduh `.doc`, dan cetak PDF.

## Menjalankan di Vercel (Disarankan)
1. Import repositori ini di [Vercel](https://vercel.com).
2. Tambahkan Environment Variable di **Settings → Environment Variables**:
   - `GEMINI_API_KEY`: API Key Gemini Anda.
3. Klik **Deploy** (atau **Redeploy**). Endpoint `/api/generate` akan aktif otomatis tanpa membocorkan API Key ke browser.

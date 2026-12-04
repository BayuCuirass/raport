import {
  CP_ELEMENTS,
  KELOMPOK_OPTIONS,
  SEMESTER_OPTIONS,
  TINGKAT_CAPAIAN,
  TOPIK_POPULER,
  USIA_OPTIONS,
} from './data.js';
import { generateLocalNarrative, generateViaServer, generateWithGemini } from './generator.js';

const STORAGE_STUDENTS_KEY = 'paud_rapor_students_v1';
const STORAGE_SETTINGS_KEY = 'paud_rapor_settings_v1';

function buildCpInputs() {
  return Object.fromEntries(
    CP_ELEMENTS.map((c) => [c.id, { topik: '', tps: [], customTp: '', positif: [], stimulasi: [], customPositif: '', customStimulasi: '', customNote: '', tingkat: 'bsh' }])
  );
}

const state = {
  studentId: null,
  student: {
    nama: '',
    jk: '',
    kelompok: 'TK B',
    usia: '5-6 Tahun',
    semester: 'Semester 1',
    tahun: '2026/2027',
    tinggi: '',
    berat: '',
  },
  selectedCpId: 'agama',
  selectedCps: ['agama'],
  cpInputs: buildCpInputs(),
  closing: { rekomendasi: null, refleksi: null },
  results: {}, // keyed by cpId -> { cpId, cpTitle, cpIcon, narasi, stimulasi, tindakLanjut, rekomendasi, variation, style }
  students: [],
  settings: {
    school: 'PAUD / TK HARAPAN BANGSA',
    teacher: 'Ibu Guru PAUD',
    cityDate: 'Guru Kelas',
    apiKey: '',
    useGemini: true,
  },
};

// --- DOM Helpers ---
const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const toast = $('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add('hidden'), 2800);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function autoResizeTextarea(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 4}px`;
}

// --- Persistence ---
function loadStorage() {
  try {
    const rawStudents = localStorage.getItem(STORAGE_STUDENTS_KEY);
    if (rawStudents) state.students = JSON.parse(rawStudents);
  } catch {
    state.students = [];
  }
  try {
    const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (rawSettings) state.settings = { ...state.settings, ...JSON.parse(rawSettings) };
  } catch {
    // keep defaults
  }
}

function saveStudentsToStorage() {
  localStorage.setItem(STORAGE_STUDENTS_KEY, JSON.stringify(state.students));
  renderStudentsList();
}

function geminiAktif() {
  return state.settings.useGemini !== false && Boolean((state.settings.apiKey || '').trim());
}

function updateModePill() {
  const el = $('mode-pill');
  if (!el) return;
  const punyaKunci = Boolean((state.settings.apiKey || '').trim());
  const aktif = geminiAktif();
  el.textContent = aktif ? 'Mode: Gemini (AI) · klik untuk matikan' : punyaKunci ? 'Mode: Otomatis · Gemini nonaktif · klik untuk aktifkan' : 'Mode: Otomatis · klik untuk pasang API Key';
  el.classList.toggle('on', aktif);
}

function saveSettingsToStorage() {
  localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(state.settings));
  renderReportHeader();
  updateModePill();
}

function getClosing(ordered) {
  const gabung = (arr) => arr.filter(Boolean).join(' ');
  const refleksiAuto = () => {
    const potensi = ordered.map((r) => r.potensi).filter(Boolean).join('; ');
    const tindak = ordered.map((r) => r.tindak).filter(Boolean);
    if (!potensi || tindak.length === 0) return gabung(ordered.map(getRefleksi));
    return `Guru melihat Ananda memiliki potensi positif, yaitu ${potensi}. Selanjutnya, guru akan ${tindak[0]}${tindak
      .slice(1)
      .map((t) => ` Guru juga akan ${t}`)
      .join('')}`;
  };
  return {
    rekomendasi: state.closing.rekomendasi ?? gabung(ordered.map((r) => r.rekomendasi)),
    refleksi: state.closing.refleksi ?? refleksiAuto(),
  };
}

function getRefleksi(res) {
  return res.refleksi ?? [res.stimulasi, res.tindakLanjut].filter(Boolean).join(' ');
}

const NAMA_PEREMPUAN = ['siti','putri','nur','dewi','sri','aisyah','ayu','fitri','intan','rina','nabila','annisa','zahra','aurel','kayla','keisha','nafisa','salsabila','alya','shafa','azzahra','khansa','naura','nayla','citra','wulan','sari'];
const NAMA_LAKI = ['muhammad','mohammad','ahmad','budi','rizky','reza','faiz','fajar','putra','andi','dimas','bagas','arkan','rafa','abdul','bayu','agus','aditya','farhan','raka','dafa','alvin','rafi','rizal','hafiz'];

function guessGender(nama) {
  const t = nama.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const p = t.some((x) => NAMA_PEREMPUAN.includes(x));
  const l = t.some((x) => NAMA_LAKI.includes(x));
  if (p && !l) return 'Perempuan';
  if (l && !p) return 'Laki-laki';
  return null;
}

// Teks di <textarea> sering terpotong saat dicetak; cetak salinan teks biasa sebagai gantinya.
window.addEventListener('beforeprint', () => {
  document.querySelectorAll('.editable-text').forEach((ta) => {
    let mirror = ta.nextElementSibling;
    if (!mirror || !mirror.classList.contains('print-text')) {
      mirror = document.createElement('div');
      mirror.className = 'print-text';
      ta.insertAdjacentElement('afterend', mirror);
    }
    mirror.textContent = ta.value;
  });
});

// --- Initialization & Rendering ---
function initSelects() {
  $('select-kelompok').innerHTML = KELOMPOK_OPTIONS.map(
    (k) => `<option value="${k.id}">${k.label}</option>`
  ).join('');
  $('select-usia').innerHTML = USIA_OPTIONS.map((u) => `<option value="${u}">${u}</option>`).join('');
  $('select-semester').innerHTML = SEMESTER_OPTIONS.map(
    (s) => `<option value="${s}">${s}</option>`
  ).join('');

  syncStudentInputsFromState();
}

function syncStudentInputsFromState() {
  $('input-nama').value = state.student.nama;
  $('select-jk').value = state.student.jk || '';
  $('select-kelompok').value = state.student.kelompok;
  $('select-usia').value = state.student.usia;
  $('select-semester').value = state.student.semester;
  $('input-tahun').value = state.student.tahun;
  $('input-tinggi').value = state.student.tinggi;
  $('input-berat').value = state.student.berat;
  renderReportHeader();
}

function renderReportHeader() {
  $('display-school').textContent = state.settings.school || 'PAUD / TK HARAPAN BANGSA';
  $('display-teacher').textContent = `( ${state.settings.teacher || 'Ibu Guru PAUD'} )`;
  $('doc-city-date').textContent = state.settings.cityDate || 'Guru Kelas';

  $('doc-nama').textContent = state.student.nama.trim() || '-';
  $('doc-jk').textContent = state.student.jk || '-';
  $('doc-semester').textContent = state.student.semester;
  $('doc-kelompok').textContent = `${state.student.kelompok} (${state.student.usia})`;
  $('doc-tahun').textContent = state.student.tahun || '-';
  $('doc-tinggi').textContent = state.student.tinggi.trim() || '-';
  $('doc-berat').textContent = state.student.berat.trim() || '-';
}

function renderCpTabs() {
  const html =
    state.selectedCps.length > 1
      ? CP_ELEMENTS.filter((c) => state.selectedCps.includes(c.id))
          .map(
            (c) =>
              `<button type="button" class="cp-tab ${c.id === state.selectedCpId ? 'active' : ''}" data-tab="${c.id}">${c.number}. ${c.shortTitle}</button>`
          )
          .join('')
      : '';
  ['cp-tabs-3', 'cp-tabs-4'].forEach((id) => {
    const el = $(id);
    el.innerHTML = html;
    el.style.display = html ? 'flex' : 'none';
    el.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        state.selectedCpId = b.dataset.tab;
        renderCpTabs();
        renderCpFormFields();
      })
    );
  });
}

function updateGenerateAllLabel() {
  const btn = $('btn-generate-all');
  if (btn && !btn.disabled) btn.textContent = `Susun Elemen Terpilih (${state.selectedCps.length})`;
}

function renderCpSelector() {
  const container = $('cp-selector');
  container.innerHTML = CP_ELEMENTS.map((cp) => {
    const selected = state.selectedCps.includes(cp.id) ? 'selected' : '';
    const hasResult = Boolean(state.results[cp.id]);
    return `
      <div class="cp-card-wrap">
        <button type="button" class="cp-card-btn ${selected}" data-cp="${cp.id}">
          <span class="cp-code">${cp.code}</span>
          <div>
            <strong>${cp.title}</strong>
            <span class="cp-desc">${cp.description}</span>
          </div>
          ${hasResult ? '<span class="cp-done-tag">Selesai</span>' : ''}
        </button>
      </div>
    `;
  }).join('');

  updateGenerateAllLabel();
  renderCpTabs();

  container.querySelectorAll('.cp-card-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.cp;
      if (state.selectedCps.includes(id)) {
        if (state.selectedCps.length > 1) {
          state.selectedCps = state.selectedCps.filter((x) => x !== id);
          if (state.selectedCpId === id) state.selectedCpId = state.selectedCps[state.selectedCps.length - 1];
        } else {
          state.selectedCpId = id;
        }
      } else {
        state.selectedCps = CP_ELEMENTS.map((c) => c.id).filter((x) => x === id || state.selectedCps.includes(x));
        state.selectedCpId = id;
      }
      renderCpSelector();
      renderCpFormFields();
    });
  });
}

function renderCpFormFields() {
  renderCpTabs();
  const cp = CP_ELEMENTS.find((c) => c.id === state.selectedCpId) || CP_ELEMENTS[0];
  const current = state.cpInputs[cp.id];

  $('input-topik').value = current.topik;
  $('input-custom-tp').value = current.customTp;
  $('input-catatan').value = current.customNote;
  $('input-custom-positif').value = current.customPositif || '';
  $('input-custom-stimulasi').value = current.customStimulasi || '';

  // Topik chips
  $('topik-chips').innerHTML = TOPIK_POPULER.map((t) => {
    const active = current.topik === t ? 'active' : '';
    return `<button type="button" class="chip ${active}" data-topik="${escapeHtml(t)}">${escapeHtml(t)}</button>`;
  }).join('');

  $('topik-chips').querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.topik;
      current.topik = current.topik === val ? '' : val;
      $('input-topik').value = current.topik;
      renderCpFormFields();
    });
  });

  // TP Checklist
  $('tp-list').innerHTML = cp.tpPresets
    .map((tp, i) => {
      const checked = current.tps.includes(tp) ? 'checked' : '';
      return `
        <label class="tp-item">
          <input type="checkbox" data-tp-idx="${i}" ${checked} />
          <span>${escapeHtml(tp)}</span>
        </label>
      `;
    })
    .join('');

  $('tp-list').querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const tp = cp.tpPresets[Number(cb.dataset.tpIdx)];
      if (cb.checked) {
        if (!current.tps.includes(tp)) current.tps.push(tp);
      } else {
        current.tps = current.tps.filter((item) => item !== tp);
      }
    });
  });

  // Tingkat Capaian
  $('tingkat-group').innerHTML = TINGKAT_CAPAIAN.map((t) => {
    const active = current.tingkat === t.id ? 'active' : '';
    return `<button type="button" class="tingkat-btn ${active}" data-tingkat="${t.id}">${t.short}</button>`;
  }).join('');

  $('tingkat-group').querySelectorAll('.tingkat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      current.tingkat = btn.dataset.tingkat;
      renderCpFormFields();
    });
  });

  // Positif Chips
  $('positif-chips').innerHTML = cp.quickPositif
    .map((item) => {
      const active = current.positif.includes(item) ? 'active' : '';
      return `<button type="button" class="chip ${active}" data-pos="${escapeHtml(item)}">${escapeHtml(item)}</button>`;
    })
    .join('');

  $('positif-chips').querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.pos;
      if (current.positif.includes(val)) {
        current.positif = current.positif.filter((x) => x !== val);
      } else {
        current.positif.push(val);
      }
      renderCpFormFields();
    });
  });

  // Stimulasi Chips
  $('stimulasi-chips').innerHTML = cp.quickStimulasi
    .map((item) => {
      const active = current.stimulasi.includes(item) ? 'active' : '';
      return `<button type="button" class="chip stimulasi ${active}" data-stim="${escapeHtml(item)}">${escapeHtml(item)}</button>`;
    })
    .join('');

  $('stimulasi-chips').querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.stim;
      if (current.stimulasi.includes(val)) {
        current.stimulasi = current.stimulasi.filter((x) => x !== val);
      } else {
        current.stimulasi.push(val);
      }
      renderCpFormFields();
    });
  });
}

function renderNarratives() {
  const container = $('narratives-container');
  const ordered = CP_ELEMENTS.map((cp) => state.results[cp.id]).filter(Boolean);
  $('badge-count').textContent = ordered.length;

  if (ordered.length === 0) {
    $('preview-subtitle').textContent =
      'Belum ada narasi. Lengkapi data di sebelah kiri lalu tekan Susun Narasi.';
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-mark" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
        </div>
        <h3>Dokumen Rapor Siap Disusun</h3>
        <p>
          Lengkapi identitas anak, pilih elemen CP dan tujuan pembelajaran di panel sebelah kiri,
          lalu tekan <strong>Susun Narasi</strong>. Teks hasil dapat langsung disunting sebelum disalin atau dicetak.
        </p>
      </div>
    `;
    return;
  }

  $('preview-subtitle').textContent = `${ordered.length} dari ${CP_ELEMENTS.length} elemen CP telah disusun. Teks dapat langsung disunting di bawah ini.`;

  const closing = getClosing(ordered);
  container.innerHTML =
    ordered
      .map(
        (res) => `
      <article class="narrative-block" data-cp-block="${res.cpId}">
        <div class="narrative-block-header">
          <div class="narrative-block-title">${res.cpNumber || ''}. CP ${escapeHtml(res.cpTitle)}</div>
        </div>
        <div class="narrative-block-tools no-print">
          <button type="button" class="btn btn-outline btn-sm" data-action="vary" data-cp="${res.cpId}">Variasi Lain</button>
          <button type="button" class="btn btn-outline btn-sm" data-action="detail" data-cp="${res.cpId}">Lebih Detail</button>
          <button type="button" class="btn btn-outline btn-sm" data-action="ringkas" data-cp="${res.cpId}">Ringkas</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="copy-one" data-cp="${res.cpId}">Salin</button>
        </div>
        <div class="sub-section">
          <div class="narasi-label">Narasi Raport:</div>
          <textarea class="editable-text" data-field="narasi" data-cp="${res.cpId}" rows="4">${escapeHtml(res.narasi)}</textarea>
        </div>
      </article>
    `
      )
      .join('') +
    `
      <article class="narrative-block closing-block">
        <div class="pill-title">Rekomendasi untuk Orang Tua</div>
        <div class="sub-section">
          <textarea class="editable-text" data-closing="rekomendasi" rows="4">${escapeHtml(closing.rekomendasi)}</textarea>
        </div>
        <div class="pill-title">Refleksi Guru</div>
        <div class="sub-section">
          <textarea class="editable-text" data-closing="refleksi" rows="4">${escapeHtml(closing.refleksi)}</textarea>
        </div>
      </article>
    `;

  // Auto-resize & bind live edits
  container.querySelectorAll('.editable-text').forEach((ta) => {
    autoResizeTextarea(ta);
    ta.addEventListener('input', () => {
      autoResizeTextarea(ta);
      if (ta.dataset.closing) {
        state.closing[ta.dataset.closing] = ta.value;
        return;
      }
      const cpId = ta.dataset.cp;
      const field = ta.dataset.field;
      if (state.results[cpId]) {
        state.results[cpId][field] = ta.value;
      }
    });
  });

  // Bind block tools
  container.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.action;
      const cpId = btn.dataset.cp;
      if (action === 'copy-one') {
        await copySingleNarrative(cpId);
      } else if (action === 'vary') {
        const prev = state.results[cpId];
        await runGenerateForCp(cpId, {
          variation: (prev?.variation || 0) + 1,
          style: prev?.style || 'normal',
        });
      } else if (action === 'detail') {
        await runGenerateForCp(cpId, {
          variation: state.results[cpId]?.variation || 0,
          style: 'detail',
        });
      } else if (action === 'ringkas') {
        await runGenerateForCp(cpId, {
          variation: state.results[cpId]?.variation || 0,
          style: 'ringkas',
        });
      }
    });
  });
}

function renderStudentsList() {
  const listEl = $('students-list');
  const query = ($('search-student').value || '').trim().toLowerCase();
  $('students-count').textContent = state.students.length;

  const filtered = state.students.filter((s) =>
    (s.student?.nama || '').toLowerCase().includes(query)
  );

  if (filtered.length === 0) {
    listEl.innerHTML = `<p class="card-sub">Belum ada murid tersimpan${query ? ` dengan kata kunci "${escapeHtml(query)}"` : ''}. Setelah menyusun narasi, tekan <strong>Simpan Murid</strong>.</p>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((item) => {
      const count = Object.keys(item.results || {}).length;
      return `
        <div class="student-row">
          <div class="student-meta">
            <strong>${escapeHtml(item.student.nama || 'Tanpa Nama')}</strong>
            <span>${escapeHtml(item.student.kelompok)} • ${escapeHtml(item.student.semester)} • ${count} elemen CP</span>
          </div>
          <div class="student-actions">
            <button type="button" class="btn btn-outline btn-sm" data-load-id="${item.id}">Buka</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-del-id="${item.id}">Hapus</button>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-load-id]').forEach((btn) => {
    btn.addEventListener('click', () => loadStudentById(btn.dataset.loadId));
  });

  listEl.querySelectorAll('[data-del-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.delId;
      state.students = state.students.filter((s) => s.id !== id);
      saveStudentsToStorage();
      showToast('Data murid dihapus.');
    });
  });
}

// --- Generation Logic ---
async function runGenerateForCp(cpId, { variation = 0, style = 'normal' } = {}) {
  if (!state.student.nama.trim()) {
    showToast('Mohon isi Nama Anak terlebih dahulu di Langkah 1.');
    $('input-nama').focus();
    return false;
  }

  if (!state.student.jk) {
    showToast('Pilih Jenis Kelamin anak terlebih dahulu di Langkah 1.');
    $('select-jk').focus();
    return false;
  }

  const tebakan = guessGender(state.student.nama);
  const kunci = `${state.student.nama.trim().toLowerCase()}|${state.student.jk}`;
  if (tebakan && tebakan !== state.student.jk && state._gOk !== kunci) {
    const lanjut = window.confirm(
      `Nama "${state.student.nama.trim()}" biasanya dipakai untuk anak ${tebakan}, tetapi Jenis Kelamin yang dipilih ${state.student.jk}.\n\nPilih OK jika sudah benar, atau Batal untuk memeriksa lagi.`
    );
    if (!lanjut) {
      $('select-jk').focus();
      return false;
    }
    state._gOk = kunci;
  }

  const raw = state.cpInputs[cpId];
  const pecah = (t) => (t || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  const input = {
    ...raw,
    positif: [...raw.positif, ...pecah(raw.customPositif)],
    stimulasi: [...raw.stimulasi, ...pecah(raw.customStimulasi)],
  };
  const tps = [...input.tps];
  if (input.customTp.trim()) tps.push(input.customTp.trim());

  let generated;
  const apiKey = geminiAktif() ? (state.settings.apiKey || '').trim() : '';
  const styleInstruction =
    style === 'detail'
      ? 'Buat narasi rapor PAUD yang lebih detail, kaya contoh konkret, dan tetap hangat.'
      : style === 'ringkas'
      ? 'Buat narasi rapor PAUD yang ringkas, padat, dan jelas (2-3 kalimat).'
      : 'Buat narasi rapor PAUD Kurikulum Merdeka yang hangat, jelas, dan mudah dipahami orang tua.';

  if (apiKey) {
    try {
      generated = await generateWithGemini({
        apiKey,
        model: state.settings.model || '',
        student: state.student,
        cpId,
        topik: input.topik,
        tps,
        positifNotes: input.positif,
        stimulasiNotes: input.stimulasi,
        customNote: input.customNote,
        tingkat: input.tingkat,
        instruction: styleInstruction,
        onRetry: (detik, ke, dari) =>
          showToast(`Kuota Gemini penuh sementara. Menunggu ${detik} detik lalu mencoba lagi (${ke}/${dari})...`),
      });
    } catch (err) {
      showToast(`${err.message} — "${CP_ELEMENTS.find((c) => c.id === cpId)?.title}" disusun dengan Mode Otomatis, bukan Gemini.`);
      generated = generateLocalNarrative({
        student: state.student,
        cpId,
        topik: input.topik,
        tps,
        positifNotes: input.positif,
        stimulasiNotes: input.stimulasi,
        customNote: input.customNote,
        tingkat: input.tingkat,
        style,
        variation,
      });
    }
  } else if (state.settings.useGemini !== false) {
    try {
      generated = await generateViaServer({
        student: state.student,
        cpId,
        topik: input.topik,
        tps,
        positifNotes: input.positif,
        stimulasiNotes: input.stimulasi,
        customNote: input.customNote,
        tingkat: input.tingkat,
        instruction: styleInstruction,
        model: state.settings.model || '',
      });
    } catch {
      generated = generateLocalNarrative({
        student: state.student,
        cpId,
        topik: input.topik,
        tps,
        positifNotes: input.positif,
        stimulasiNotes: input.stimulasi,
        customNote: input.customNote,
        tingkat: input.tingkat,
        style,
        variation,
      });
    }
  } else {
    generated = generateLocalNarrative({
      student: state.student,
      cpId,
      topik: input.topik,
      tps,
      positifNotes: input.positif,
      stimulasiNotes: input.stimulasi,
      customNote: input.customNote,
      tingkat: input.tingkat,
      style,
      variation,
    });
  }

  state.results[cpId] = { ...generated, variation, style };
  state.closing = { rekomendasi: null, refleksi: null };
  renderCpSelector();
  renderNarratives();
  return true;
}

// --- Copy & Word Export ---
function formatPlainTextSingle(res) {
  return `${res.cpNumber || ''}. CP ${res.cpTitle.toUpperCase()}\nNarasi Raport:\n${res.narasi}`;
}

function formatClosingPlain(ordered) {
  const c = getClosing(ordered);
  return `REKOMENDASI UNTUK ORANG TUA\n${c.rekomendasi}\n\nREFLEKSI GURU\n${c.refleksi}`;
}

async function copyTextToClipboard(plainText, htmlText = null) {
  if (htmlText && navigator.clipboard && window.ClipboardItem) {
    try {
      const item = new ClipboardItem({
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
        'text/html': new Blob([htmlText], { type: 'text/html' }),
      });
      await navigator.clipboard.write([item]);
      return;
    } catch {
      // fallback below
    }
  }
  await navigator.clipboard.writeText(plainText);
}

async function copySingleNarrative(cpId) {
  const res = state.results[cpId];
  if (!res) return;
  const plain = formatPlainTextSingle(res);
  await copyTextToClipboard(plain);
  showToast(`Narasi "${res.cpTitle}" disalin! Tinggal Ctrl+V / Tempel di Word.`);
}

async function copyAllNarratives() {
  const ordered = CP_ELEMENTS.map((cp) => state.results[cp.id]).filter(Boolean);
  if (ordered.length === 0) {
    showToast('Belum ada narasi untuk disalin.');
    return;
  }

  const headerText = [
    `LAPORAN CAPAIAN PEMBELAJARAN ANAK DIDIK`,
    `Nama Anak: ${state.student.nama || '-'}`,
    `Jenis Kelamin: ${state.student.jk || '-'}`,
    `Kelompok / Usia: ${state.student.kelompok} (${state.student.usia})`,
    `Semester: ${state.student.semester} | Tahun Pelajaran: ${state.student.tahun}`,
    state.student.tinggi || state.student.berat
      ? `Tinggi Badan: ${state.student.tinggi || '-'} | Berat Badan: ${state.student.berat || '-'}`
      : '',
    '----------------------------------------',
  ]
    .filter(Boolean)
    .join('\n');

  const bodyPlain = [...ordered.map(formatPlainTextSingle), formatClosingPlain(ordered)].join('\n\n');
  const fullPlain = `${headerText}\n\n${bodyPlain}`;
  const fullHtml = buildWordHtmlDocument(ordered);

  await copyTextToClipboard(fullPlain, fullHtml);
  showToast('Semua narasi berhasil disalin! Siap ditempel ke Microsoft Word.');
}

function buildWordHtmlDocument(ordered) {
  const closing = getClosing(ordered);
  const blocks =
    ordered
      .map(
        (res) => `
      <div style="margin-bottom:18px;">
        <p style="margin:12px 0 8px 0; background:#8a5a3f; color:#ffffff; font-family:Arial,sans-serif; font-weight:bold; font-size:13pt; padding:6px 14px; text-align:center;">${res.cpNumber || ''}. CP ${escapeHtml(res.cpTitle).toUpperCase()}</p>
        <p style="margin:0; font-weight:bold;">Narasi Raport:</p>
        <p style="margin:0 0 10px 0; text-align:justify; line-height:1.5;">${escapeHtml(res.narasi)}</p>
      </div>
    `
      )
      .join('') +
    `
      <div style="margin-bottom:18px;">
        <p style="margin:12px 0 6px 0; background:#8a5a3f; color:#ffffff; font-family:Arial,sans-serif; font-weight:bold; font-size:11pt; padding:4px 14px;">REKOMENDASI UNTUK ORANG TUA</p>
        <p style="margin:0 0 10px 0; text-align:justify; line-height:1.5;">${escapeHtml(closing.rekomendasi)}</p>
        <p style="margin:12px 0 6px 0; background:#8a5a3f; color:#ffffff; font-family:Arial,sans-serif; font-weight:bold; font-size:11pt; padding:4px 14px;">REFLEKSI GURU</p>
        <p style="margin:0; text-align:justify; line-height:1.5;">${escapeHtml(closing.refleksi)}</p>
      </div>
    `;

  return `
  <html xmlns:o="urn:schemas-microsoft-com:office:office"
        xmlns:w="urn:schemas-microsoft-com:office:word"
        xmlns="http://www.w3.org/TR/REC-html40">
  <head>
    <meta charset="utf-8" />
    <title>Rapor PAUD ${escapeHtml(state.student.nama)}</title>
  </head>
  <body style="font-family: \"Times New Roman\", serif; font-size: 11pt; color: #111827;">
    <div style="text-align:center; border-bottom:2px solid #8a5a3f; padding-bottom:8px; margin-bottom:14px;">
      <div style="font-size:13pt; font-weight:bold;">${escapeHtml(state.settings.school)}</div>
      <div style="font-size:11pt; font-weight:bold; color:#374151;">LAPORAN CAPAIAN PEMBELAJARAN ANAK DIDIK</div>
    </div>
    <table style="width:100%; border-collapse:collapse; margin-bottom:14px; font-size:10.5pt;">
      <tr>
        <td style="padding:3px 6px; width:20%; font-weight:bold;">Nama Anak</td>
        <td style="padding:3px 6px; width:30%;">: ${escapeHtml(state.student.nama || '-')}</td>
        <td style="padding:3px 6px; width:20%; font-weight:bold;">Semester</td>
        <td style="padding:3px 6px; width:30%;">: ${escapeHtml(state.student.semester)}</td>
      </tr>
      <tr>
        <td style="padding:3px 6px; font-weight:bold;">Kelompok / Usia</td>
        <td style="padding:3px 6px;">: ${escapeHtml(state.student.kelompok)} (${escapeHtml(state.student.usia)})</td>
        <td style="padding:3px 6px; font-weight:bold;">Tahun Pelajaran</td>
        <td style="padding:3px 6px;">: ${escapeHtml(state.student.tahun)}</td>
      </tr>
      <tr>
        <td style="padding:3px 6px; font-weight:bold;">Jenis Kelamin</td>
        <td style="padding:3px 6px;" colspan="3">: ${escapeHtml(state.student.jk || '-')}</td>
      </tr>
      <tr>
        <td style="padding:3px 6px; font-weight:bold;">Tinggi Badan</td>
        <td style="padding:3px 6px;">: ${escapeHtml(state.student.tinggi || '-')}</td>
        <td style="padding:3px 6px; font-weight:bold;">Berat Badan</td>
        <td style="padding:3px 6px;">: ${escapeHtml(state.student.berat || '-')}</td>
      </tr>
    </table>
    ${blocks}
    <table style="width:100%; margin-top:28px; font-size:10.5pt;">
      <tr>
        <td style="width:50%; text-align:center;">
          Mengetahui,<br/>Orang Tua / Wali<br/><br/><br/><br/>
          ( ..................................... )
        </td>
        <td style="width:50%; text-align:center;">
          ${escapeHtml(state.settings.cityDate || 'Guru Kelas')}<br/>Guru Kelas<br/><br/><br/><br/>
          ( ${escapeHtml(state.settings.teacher || 'Ibu Guru PAUD')} )
        </td>
      </tr>
    </table>
  </body>
  </html>`;
}

function downloadWordDoc() {
  const ordered = CP_ELEMENTS.map((cp) => state.results[cp.id]).filter(Boolean);
  if (ordered.length === 0) {
    showToast('Buat minimal 1 narasi sebelum mengunduh Word.');
    return;
  }
  const html = buildWordHtmlDocument(ordered);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (state.student.nama || 'Anak').trim().replace(/[^a-zA-Z0-9_-]+/g, '_');
  a.href = url;
  a.download = `Rapor_PAUD_${safeName}.doc`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('File Word (.doc) berhasil diunduh!');
}

// --- Student Save / Load / Reset ---
function saveCurrentStudent() {
  if (!state.student.nama.trim()) {
    showToast('Isi Nama Anak dulu sebelum menyimpan.');
    return;
  }
  const id = state.studentId || `std_${Date.now()}`;
  state.studentId = id;

  const payload = {
    id,
    updatedAt: new Date().toISOString(),
    student: { ...state.student },
    cpInputs: JSON.parse(JSON.stringify(state.cpInputs)),
    results: JSON.parse(JSON.stringify(state.results)),
    closing: { ...state.closing },
  };

  const idx = state.students.findIndex((s) => s.id === id);
  if (idx >= 0) {
    state.students[idx] = payload;
  } else {
    state.students.unshift(payload);
  }
  saveStudentsToStorage();
  showToast(`Data rapor "${state.student.nama}" berhasil disimpan!`);
}

function loadStudentById(id) {
  const found = state.students.find((s) => s.id === id);
  if (!found) return;

  state.studentId = found.id;
  state.student = { ...found.student };
  state.cpInputs = { ...buildCpInputs(), ...JSON.parse(JSON.stringify(found.cpInputs)) };
  state.results = JSON.parse(JSON.stringify(found.results || {}));
  state.closing = { rekomendasi: null, refleksi: null, ...(found.closing || {}) };

  syncStudentInputsFromState();
  renderCpSelector();
  renderCpFormFields();
  renderNarratives();
  switchMobileTab('preview');
  showToast(`Membuka rapor "${state.student.nama}".`);
}

function resetForNewStudent() {
  state.studentId = null;
  state.student = {
    nama: '',
    jk: '',
    kelompok: state.student.kelompok,
    usia: state.student.usia,
    semester: state.student.semester,
    tahun: state.student.tahun,
    tinggi: '',
    berat: '',
  };
  state.cpInputs = buildCpInputs();
  state.results = {};
  state.closing = { rekomendasi: null, refleksi: null };
  state.selectedCpId = 'agama';
  state.selectedCps = ['agama'];

  syncStudentInputsFromState();
  renderCpSelector();
  renderCpFormFields();
  renderNarratives();
  switchMobileTab('form');
  $('input-nama').focus();
  showToast('Siap mengisi data anak berikutnya.');
}

// --- Mobile Tabs ---
function switchMobileTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  $('panel-form').classList.toggle('active', tabName === 'form');
  $('panel-preview').classList.toggle('active', tabName === 'preview');
  $('panel-students').classList.toggle('active', tabName === 'students');
}

// --- Event Listeners ---
function bindEvents() {
  // Mobile Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchMobileTab(btn.dataset.tab));
  });

  // Student Inputs
  $('input-nama').addEventListener('input', (e) => {
    state.student.nama = e.target.value;
    renderReportHeader();
  });
  $('select-jk').addEventListener('change', (e) => {
    state.student.jk = e.target.value;
    renderReportHeader();
  });
  $('select-kelompok').addEventListener('change', (e) => {
    state.student.kelompok = e.target.value;
    const preset = KELOMPOK_OPTIONS.find((k) => k.id === e.target.value);
    if (preset) {
      state.student.usia = preset.defaultUsia;
      $('select-usia').value = preset.defaultUsia;
    }
    renderReportHeader();
  });
  $('select-usia').addEventListener('change', (e) => {
    state.student.usia = e.target.value;
    renderReportHeader();
  });
  $('select-semester').addEventListener('change', (e) => {
    state.student.semester = e.target.value;
    renderReportHeader();
  });
  $('input-tahun').addEventListener('input', (e) => {
    state.student.tahun = e.target.value;
    renderReportHeader();
  });
  $('input-tinggi').addEventListener('input', (e) => {
    state.student.tinggi = e.target.value;
    renderReportHeader();
  });
  $('input-berat').addEventListener('input', (e) => {
    state.student.berat = e.target.value;
    renderReportHeader();
  });

  // Current CP inputs
  $('input-topik').addEventListener('input', (e) => {
    state.cpInputs[state.selectedCpId].topik = e.target.value;
  });
  $('input-custom-tp').addEventListener('input', (e) => {
    state.cpInputs[state.selectedCpId].customTp = e.target.value;
  });
  $('input-custom-positif').addEventListener('input', (e) => {
    state.cpInputs[state.selectedCpId].customPositif = e.target.value;
  });
  $('input-custom-stimulasi').addEventListener('input', (e) => {
    state.cpInputs[state.selectedCpId].customStimulasi = e.target.value;
  });
  $('input-catatan').addEventListener('input', (e) => {
    state.cpInputs[state.selectedCpId].customNote = e.target.value;
  });

  // Generate Buttons
  $('btn-generate').addEventListener('click', async () => {
    const btn = $('btn-generate');
    btn.disabled = true;
    btn.textContent = 'Menyusun Narasi...';
    const ok = await runGenerateForCp(state.selectedCpId);
    btn.disabled = false;
    btn.textContent = 'Susun Narasi Elemen Ini';
    if (ok) {
      showToast('Narasi berhasil disusun.');
      if (window.innerWidth < 1024) switchMobileTab('preview');
    }
  });

  $('btn-generate-all').addEventListener('click', async () => {
    const btn = $('btn-generate-all');
    btn.disabled = true;
    const terpilih = CP_ELEMENTS.filter((c) => state.selectedCps.includes(c.id));
    if (terpilih.length === 0) {
      showToast('Pilih minimal satu elemen CP di Langkah 2.');
      btn.disabled = false;
      return;
    }
    btn.textContent = 'Menyusun Elemen Terpilih...';
    let ok = true;
    const pakaiGemini = geminiAktif();
    let urutan = 0;
    for (const cp of terpilih) {
      urutan += 1;
      btn.textContent = `Menyusun ${urutan}/${terpilih.length}...`;
      if (pakaiGemini && urutan > 1) await new Promise((r) => setTimeout(r, 4000)); // jeda agar tidak kena batas per menit
      const success = await runGenerateForCp(cp.id);
      if (!success) {
        ok = false;
        break;
      }
    }
    btn.disabled = false;
    updateGenerateAllLabel();
    if (ok) {
      showToast('Elemen CP terpilih berhasil disusun.');
      if (window.innerWidth < 1024) switchMobileTab('preview');
    }
  });

  // Toolbar Actions
  $('btn-copy-all').addEventListener('click', copyAllNarratives);
  $('btn-download-doc').addEventListener('click', downloadWordDoc);
  $('btn-print').addEventListener('click', () => window.print());
  $('btn-go-print').addEventListener('click', () => {
    if (window.innerWidth < 1024) switchMobileTab('preview');
    $('panel-preview').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('btn-save-student').addEventListener('click', saveCurrentStudent);
  $('btn-new-student').addEventListener('click', resetForNewStudent);
  $('search-student').addEventListener('input', renderStudentsList);

  // Settings Modal
  $('btn-settings').addEventListener('click', () => {
    $('setting-school').value = state.settings.school;
    $('setting-teacher').value = state.settings.teacher;
    $('setting-city').value = state.settings.cityDate;
    $('setting-apikey').value = state.settings.apiKey;
    $('setting-model').value = state.settings.model || '';
    $('setting-use-gemini').checked = state.settings.useGemini !== false;
    $('modal-settings').classList.remove('hidden');
  });
  $('btn-close-settings').addEventListener('click', () => {
    $('modal-settings').classList.add('hidden');
  });
  $('modal-settings').querySelector('.modal-backdrop').addEventListener('click', () => {
    $('modal-settings').classList.add('hidden');
  });
  $('mode-pill').addEventListener('click', () => {
    if (!(state.settings.apiKey || '').trim()) {
      $('btn-settings').click();
      return;
    }
    state.settings.useGemini = !geminiAktif();
    saveSettingsToStorage();
    showToast(geminiAktif() ? 'Gemini diaktifkan.' : 'Gemini dinonaktifkan. Memakai Mode Otomatis.');
  });
  updateModePill();

  $('btn-save-settings').addEventListener('click', () => {
    state.settings.school = $('setting-school').value.trim() || 'PAUD / TK HARAPAN BANGSA';
    state.settings.teacher = $('setting-teacher').value.trim() || 'Ibu Guru PAUD';
    state.settings.cityDate = $('setting-city').value.trim() || 'Guru Kelas';
    state.settings.apiKey = $('setting-apikey').value.trim();
    state.settings.model = $('setting-model').value.trim();
    state.settings.useGemini = $('setting-use-gemini').checked;
    saveSettingsToStorage();
    $('modal-settings').classList.add('hidden');
    showToast('Pengaturan disimpan!');
  });
}

// --- Boot ---
loadStorage();
initSelects();
renderCpSelector();
renderCpFormFields();
renderNarratives();
renderStudentsList();
bindEvents();

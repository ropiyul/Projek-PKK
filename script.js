/**
 * PKK Desa Cisantana - Website Script
 * -----------------------------------
 * DATA SOURCE:
 * - Kegiatan & struktur dibaca dari Google Spreadsheet yang dipublikasikan sebagai CSV.
 * - Form kontak dikirim ke Google Apps Script (Web App) yang menulis ke Spreadsheet.
 *
 * CARA SETUP GOOGLE SPREADSHEET (DATABASE):
 * 1. Buat Google Spreadsheet baru, contoh nama: "Database PKK Cisantana"
 * 2. Buat 3 sheet (tab) dengan nama persis:
 *    - Kegiatan
 *    - Pengurus
 *    - Pesan
 *
 * 3. Sheet "Kegiatan" (baris 1 = header):
 *    tanggal | judul | deskripsi | kategori | lokasi | gambar
 *    Contoh kategori: kesehatan, lingkungan, ekonomi, pendidikan, sosial
 *    Kolom "gambar" boleh URL foto (opsional).
 *
 * 4. Sheet "Pengurus":
 *    nama | jabatan | foto
 *    Urutan baris = urutan tampil. Baris pertama sebaiknya Ketua.
 *
 * 5. Sheet "Pesan" (untuk menerima form kontak):
 *    waktu | nama | telepon | pesan
 *
 * 6. Publikasikan spreadsheet agar bisa dibaca sebagai CSV:
 *    File > Share > Publish to web
 *    - Pilih sheet "Kegiatan" -> format "Comma-separated values (.csv)" -> Publish
 *    - Ulangi untuk sheet "Pengurus"
 *    Salin masing-masing link CSV ke konfigurasi di bawah.
 *
 * 7. (Opsional, untuk form kontak) Buat Google Apps Script:
 *    Extensions > Apps Script, lalu paste kode berikut:
 *
 *    function doPost(e) {
 *      var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Pesan');
 *      var data = JSON.parse(e.postData.contents);
 *      sheet.appendRow([new Date(), data.nama, data.telepon, data.pesan]);
 *      return ContentService.createTextOutput(JSON.stringify({result:'success'}))
 *        .setMimeType(ContentService.MimeType.JSON);
 *    }
 *
 *    Lalu Deploy > New deployment > Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 *    Salin URL Web App ke FORM_ENDPOINT di bawah.
 */

const CONFIG = {
  // Ganti dengan URL CSV publish-to-web untuk sheet "Kegiatan"
  KEGIATAN_CSV_URL: '',
  // Ganti dengan URL CSV publish-to-web untuk sheet "Pengurus"
  PENGURUS_CSV_URL: '',
  // Ganti dengan URL Web App Google Apps Script untuk menerima pesan
  FORM_ENDPOINT: ''
};

/* ===========================
   DATA FALLBACK (contoh lokal)
   =========================== */
const FALLBACK_KEGIATAN = [
  {
    tanggal: '2026-06-10',
    judul: 'Posyandu Balita & Lansia',
    deskripsi: 'Pemeriksaan kesehatan rutin balita dan lansia bersama kader Posyandu Desa Cisantana.',
    kategori: 'kesehatan',
    lokasi: 'Balai Desa Cisantana',
    gambar: ''
  },
  {
    tanggal: '2026-05-28',
    judul: 'Kerja Bakti Bersih Lingkungan',
    deskripsi: 'Gotong royong membersihkan area sekitar balai desa dan saluran air untuk menjaga kebersihan lingkungan.',
    kategori: 'lingkungan',
    lokasi: 'Lingkungan Desa Cisantana',
    gambar: ''
  },
  {
    tanggal: '2026-05-15',
    judul: 'Pelatihan Olahan Pangan Lokal',
    deskripsi: 'Pelatihan pembuatan olahan pangan dari hasil pekarangan untuk meningkatkan ekonomi keluarga.',
    kategori: 'ekonomi',
    lokasi: 'Balai Desa Cisantana',
    gambar: ''
  },
  {
    tanggal: '2026-04-30',
    judul: 'Penyuluhan PHBS Keluarga',
    deskripsi: 'Edukasi Perilaku Hidup Bersih dan Sehat untuk mewujudkan keluarga yang sehat dan mandiri.',
    kategori: 'kesehatan',
    lokasi: 'Aula Desa Cisantana',
    gambar: ''
  },
  {
    tanggal: '2026-04-12',
    judul: 'Penanaman TOGA di Pekarangan',
    deskripsi: 'Gerakan penanaman tanaman obat keluarga untuk pemanfaatan lahan pekarangan rumah warga.',
    kategori: 'lingkungan',
    lokasi: 'Pekarangan Warga RT 02',
    gambar: ''
  },
  {
    tanggal: '2026-03-25',
    judul: 'Pembinaan UMKM Ibu-Ibu PKK',
    deskripsi: 'Pendampingan pengemasan dan pemasaran produk UMKM binaan ibu-ibu PKK Cisantana.',
    kategori: 'ekonomi',
    lokasi: 'Balai Desa Cisantana',
    gambar: ''
  }
];

const FALLBACK_PENGURUS = [
  { nama: 'Ibu Ketua PKK Desa Cisantana', jabatan: 'Ketua TP PKK', foto: '' },
  { nama: 'Ibu Wakil Ketua', jabatan: 'Wakil Ketua', foto: '' },
  { nama: 'Ibu Sekretaris', jabatan: 'Sekretaris', foto: '' },
  { nama: 'Ibu Bendahara', jabatan: 'Bendahara', foto: '' },
  { nama: 'Ketua Pokja I', jabatan: 'Pokja I', foto: '' },
  { nama: 'Ketua Pokja II', jabatan: 'Pokja II', foto: '' },
  { nama: 'Ketua Pokja III', jabatan: 'Pokja III', foto: '' },
  { nama: 'Ketua Pokja IV', jabatan: 'Pokja IV', foto: '' }
];

/* ===========================
   UTILITIES
   =========================== */
function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTanggal(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return escapeHTML(value);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function normalizeKategori(value) {
  return String(value || '').trim().toLowerCase();
}

function kategoriLabel(value) {
  const k = normalizeKategori(value);
  if (!k) return 'Kegiatan';
  return k.charAt(0).toUpperCase() + k.slice(1);
}

function iconForKategori(value) {
  const k = normalizeKategori(value);
  const map = {
    kesehatan: 'fa-heart-pulse',
    lingkungan: 'fa-leaf',
    ekonomi: 'fa-coins',
    pendidikan: 'fa-book-open-reader',
    sosial: 'fa-people-group',
    pangan: 'fa-bowl-food'
  };
  return map[k] || 'fa-calendar-check';
}

/* ===========================
   CSV PARSER (robust, quoted)
   =========================== */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { cell += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') {
        row.push(cell);
        if (row.some(c => c.trim() !== '')) rows.push(row);
        row = []; cell = '';
      } else if (ch === '\r') {
        // ignore
      } else { cell += ch; }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some(c => c.trim() !== '')) rows.push(row);
  }
  if (rows.length === 0) return [];

  const headers = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map(cols => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (cols[idx] || '').trim(); });
    return obj;
  });
}

async function fetchCSV(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat CSV: ' + res.status);
  const text = await res.text();
  return parseCSV(text);
}

/* ===========================
   RENDER: KEGIATAN
   =========================== */
let kegiatanData = [];

function renderKegiatan(filter = 'semua') {
  const grid = document.getElementById('kegiatanGrid');
  const empty = document.getElementById('kegiatanEmpty');
  if (!grid) return;

  const filtered = kegiatanData.filter(item => {
    if (filter === 'semua') return true;
    return normalizeKategori(item.kategori) === filter;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';
  grid.innerHTML = filtered.map(item => {
    const kat = normalizeKategori(item.kategori);
    const icon = iconForKategori(kat);
    const hasImg = item.gambar && /^https?:///i.test(item.gambar);
    const thumb = hasImg
      ? '<img src="' + escapeHTML(item.gambar) + '" alt="' + escapeHTML(item.judul) + '" loading="lazy">'
      : '<span class="thumb-icon"><i class="fa-solid ' + icon + '"></i></span>';

    return ''
      + '<article class="kegiatan-card" data-kategori="' + escapeHTML(kat) + '">'
      + '  <div class="kegiatan-thumb">'
      +        thumb
      + '    <span class="kegiatan-cat">' + escapeHTML(kategoriLabel(kat)) + '</span>'
      + '  </div>'
      + '  <div class="kegiatan-body">'
      + '    <div class="kegiatan-meta">'
      + '      <span><i class="fa-regular fa-calendar"></i> ' + formatTanggal(item.tanggal) + '</span>'
      + '      <span><i class="fa-solid fa-location-dot"></i> ' + escapeHTML(item.lokasi || 'Desa Cisantana') + '</span>'
      + '    </div>'
      + '    <h3>' + escapeHTML(item.judul) + '</h3>'
      + '    <p>' + escapeHTML(item.deskripsi) + '</p>'
      + '  </div>'
      + '</article>';
  }).join('');
}

function setupFilter() {
  const buttons = document.querySelectorAll('.filter-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderKegiatan(btn.dataset.filter || 'semua');
    });
  });
}

async function loadKegiatan() {
  if (CONFIG.KEGIATAN_CSV_URL) {
    try {
      const rows = await fetchCSV(CONFIG.KEGIATAN_CSV_URL);
      if (rows.length) {
        kegiatanData = rows.map(r => ({
          tanggal: r.tanggal || r.date || '',
          judul: r.judul || r.title || '',
          deskripsi: r.deskripsi || r.deskripsi_kegiatan || r.description || '',
          kategori: r.kategori || r.category || '',
          lokasi: r.lokasi || r.location || 'Desa Cisantana',
          gambar: r.gambar || r.foto || r.image || ''
        })).filter(r => r.judul);
      } else {
        kegiatanData = FALLBACK_KEGIATAN.slice();
      }
    } catch (err) {
      console.warn('Gagal memuat kegiatan dari Spreadsheet, memakai data contoh.', err);
      kegiatanData = FALLBACK_KEGIATAN.slice();
    }
  } else {
    kegiatanData = FALLBACK_KEGIATAN.slice();
  }
  kegiatanData.sort((a, b) => {
    const da = new Date(a.tanggal).getTime() || 0;
    const db = new Date(b.tanggal).getTime() || 0;
    return db - da;
  });
  renderKegiatan('semua');
}


/* ===========================
   RENDER: PENGURUS
   =========================== */
function roleIcon(jabatan) {
  const j = (jabatan || '').toLowerCase();
  if (j.includes('ketua') && !j.includes('wakil')) return 'fa-user-tie';
  if (j.includes('wakil')) return 'fa-user';
  if (j.includes('sekret')) return 'fa-user-pen';
  if (j.includes('bendahara')) return 'fa-coins';
  if (j.includes('pokja i') || j.includes('pokja 1')) return 'fa-heart-pulse';
  if (j.includes('pokja ii') || j.includes('pokja 2')) return 'fa-book-open';
  if (j.includes('pokja iii') || j.includes('pokja 3')) return 'fa-bowl-food';
  if (j.includes('pokja iv') || j.includes('pokja 4')) return 'fa-notes-medical';
  return 'fa-user';
}

function renderPengurus(list) {
  if (!list || !list.length) return;
  const featured = document.querySelector('.struktur-featured');
  const grid = document.getElementById('strukturGrid');
  if (!featured || !grid) return;

  const ketua = list[0];
  const rest = list.slice(1);

  featured.innerHTML = ''
    + '<div class="pengurus-card pengurus-card-main reveal visible">'
    + '  <div class="pengurus-avatar"><i class="fa-solid ' + roleIcon(ketua.jabatan) + '"></i></div>'
    + '  <div class="pengurus-info">'
    + '    <span class="pengurus-role">' + escapeHTML(ketua.jabatan || 'Ketua') + '</span>'
    + '    <h3 class="pengurus-name">' + escapeHTML(ketua.nama) + '</h3>'
    + '    <p class="pengurus-desc">Penanggung jawab dan penggerak utama kegiatan PKK Desa Cisantana.</p>'
    + '  </div>'
    + '</div>';

  grid.innerHTML = rest.map(p => ''
    + '<div class="pengurus-card reveal visible">'
    + '  <div class="pengurus-avatar pengurus-avatar-sm"><i class="fa-solid ' + roleIcon(p.jabatan) + '"></i></div>'
    + '  <span class="pengurus-role">' + escapeHTML(p.jabatan) + '</span>'
    + '  <h3 class="pengurus-name">' + escapeHTML(p.nama) + '</h3>'
    + '</div>'
  ).join('');
}

async function loadPengurus() {
  if (!CONFIG.PENGURUS_CSV_URL) return;
  try {
    const rows = await fetchCSV(CONFIG.PENGURUS_CSV_URL);
    if (rows.length) {
      const list = rows.map(r => ({
        nama: r.nama || r.name || '',
        jabatan: r.jabatan || r.role || r.posisi || '',
        foto: r.foto || r.photo || ''
      })).filter(r => r.nama);
      if (list.length) renderPengurus(list);
    }
  } catch (err) {
    console.warn('Gagal memuat pengurus dari Spreadsheet, memakai data bawaan.', err);
  }
}

/* ===========================
   FORM KONTAK -> GOOGLE SHEETS
   =========================== */
function setupForm() {
  const form = document.getElementById('kontakForm');
  const status = document.getElementById('formStatus');
  const btn = document.getElementById('submitBtn');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      nama: form.nama.value.trim(),
      telepon: form.telepon.value.trim(),
      pesan: form.pesan.value.trim(),
      waktu: new Date().toISOString()
    };

    if (!payload.nama || !payload.pesan) {
      status.textContent = 'Nama dan pesan wajib diisi.';
      status.className = 'form-status error';
      return;
    }

    // Jika endpoint belum dikonfigurasi, fallback ke mailto
    if (!CONFIG.FORM_ENDPOINT) {
      const subject = encodeURIComponent('Pesan untuk PKK Cisantana dari ' + payload.nama);
      const body = encodeURIComponent('Nama: ' + payload.nama + '\nNo. HP: ' + (payload.telepon || '-') + '\n\nPesan:\n' + payload.pesan);
      window.location.href = 'mailto:pkk.cisantana@gmail.com?subject=' + subject + '&body=' + body;
      status.textContent = 'Membuka aplikasi email Anda... (atur FORM_ENDPOINT untuk simpan ke Spreadsheet).';
      status.className = 'form-status';
      form.reset();
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengirim...';
    status.textContent = '';

    try {
      // mode no-cors agar kompatibel dengan Apps Script Web App
      await fetch(CONFIG.FORM_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      form.reset();
      status.textContent = 'Terima kasih! Pesan Anda sudah terkirim.';
      status.className = 'form-status success';
    } catch (err) {
      console.error(err);
      status.textContent = 'Gagal mengirim pesan. Silakan coba lagi.';
      status.className = 'form-status error';
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Kirim Pesan';
    }
  });
}


/* ===========================
   UI: NAV, SCROLL, REVEAL
   =========================== */
function setupNav() {
  const navbar = document.getElementById('navbar');
  const toggle = document.getElementById('navToggle');
  const menu = document.getElementById('navMenu');
  const links = document.querySelectorAll('.nav-link[href^="#"]');

  const onScroll = () => {
    if (window.scrollY > 10) navbar.classList.add('scrolled');
    else navbar.classList.remove('scrolled');
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });

  links.forEach(link => {
    link.addEventListener('click', () => {
      menu.classList.remove('open');
      toggle.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });

  const sections = document.querySelectorAll('section[id], header[id]');
  const setActive = () => {
    let current = '';
    sections.forEach(sec => {
      const top = sec.offsetTop - 120;
      if (window.scrollY >= top) current = sec.getAttribute('id');
    });
    links.forEach(link => {
      const href = link.getAttribute('href');
      link.classList.toggle('active', href === '#' + current);
    });
  };
  window.addEventListener('scroll', setActive, { passive: true });
  setActive();
}

function setupReveal() {
  const items = document.querySelectorAll('.reveal');
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  items.forEach(el => obs.observe(el));
}

function setupCounters() {
  const counters = document.querySelectorAll('.stat-num[data-count]');
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = parseInt(el.dataset.count, 10) || 0;
      const duration = 1600;
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.floor(eased * target);
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = target;
      };
      requestAnimationFrame(tick);
      obs.unobserve(el);
    });
  }, { threshold: 0.5 });
  counters.forEach(c => obs.observe(c));
}

function setupBackToTop() {
  const btn = document.getElementById('backToTop');
  if (!btn) return;
  window.addEventListener('scroll', () => {
    btn.classList.toggle('show', window.scrollY > 500);
  }, { passive: true });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

function setupYear() {
  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
}

document.addEventListener('DOMContentLoaded', () => {
  setupYear();
  setupNav();
  setupReveal();
  setupCounters();
  setupBackToTop();
  setupFilter();
  setupForm();
  loadKegiatan();
  loadPengurus();
});

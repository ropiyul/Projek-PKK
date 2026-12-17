/**
 * Berita & Transparansi - PKK Desa Cisantana
 * ------------------------------------------
 * Membaca data dari Google Spreadsheet (publish-to-web CSV).
 *
 * SHEET yang dipakai (tambahkan di Spreadsheet yang sama):
 *
 * 1) Sheet "Berita"
 *    Header:
 *    tanggal | judul | kategori | isi | gambar | sumber
 *    - kategori: berita / program-kerja / transparansi
 *    - gambar: URL foto (opsional). Bisa URL gambar dari Instagram (via otomasi).
 *    - sumber: URL posting Instagram / sumber lain (opsional)
 *
 * 2) Sheet "Keuangan"
 *    Header:
 *    tanggal | uraian | jenis | jumlah | keterangan
 *    - jenis: pemasukan / pengeluaran
 *    - jumlah: angka (contoh: 150000) tanpa titik/koma pemisah ribuan
 *
 * OTOMATISASI INSTAGRAM -> WEBSITE:
 * - Cara paling mudah: pakai Zapier/Make (Integromat).
 *   Trigger: "New Media Posted" (Instagram for Business)
 *   Action: "Create Spreadsheet Row" ke sheet "Berita"
 *   Mapping: tanggal=timestamp, judul=caption (potong), kategori=berita, isi=caption, gambar=media_url, sumber=permalink
 * - Alternatif: tampilkan feed IG lewat widget LightWidget/SnapWidget (isi IG_EMBED_URL di bawah).
 */

const CONFIG = {
  BERITA_CSV_URL: '',   // URL CSV publish-to-web sheet "Berita"
  KEUANGAN_CSV_URL: '', // URL CSV publish-to-web sheet "Keuangan"
  IG_PROFILE_URL: 'https://www.instagram.com/pkk.cisantana',
  // Tempel URL embed src dari LightWidget/SnapWidget (contoh: https://cdn.lightwidget.com/widgets/xxxx.html)
  IG_EMBED_URL: ''
};

const FALLBACK_BERITA = [
  {
    tanggal: '2026-06-10',
    judul: 'Posyandu Balita & Lansia Bulan Juni',
    kategori: 'berita',
    isi: 'PKK Desa Cisantana bersama kader Posyandu melaksanakan pemeriksaan kesehatan rutin bagi balita dan lansia di Balai Desa.',
    gambar: '',
    sumber: ''
  },
  {
    tanggal: '2026-06-01',
    judul: 'Program Kerja: Pemanfaatan Pekarangan Pangan',
    kategori: 'program-kerja',
    isi: 'Program pemanfaatan lahan pekarangan untuk ketahanan pangan keluarga melalui penanaman sayuran dan TOGA di setiap RT.',
    gambar: '',
    sumber: ''
  },
  {
    tanggal: '2026-05-20',
    judul: 'Laporan Dana Kegiatan Posyandu Mei 2026',
    kategori: 'transparansi',
    isi: 'Ringkasan penggunaan dana kegiatan Posyandu bulan Mei 2026. Detail pemasukan dan pengeluaran dapat dilihat pada tabel transparansi di bawah.',
    gambar: '',
    sumber: ''
  },
  {
    tanggal: '2026-05-12',
    judul: 'Pelatihan UMKM Olahan Pangan Lokal',
    kategori: 'berita',
    isi: 'Ibu-ibu PKK mengikuti pelatihan pembuatan olahan pangan lokal untuk meningkatkan nilai tambah dan ekonomi keluarga.',
    gambar: '',
    sumber: ''
  }
];

const FALLBACK_KEUANGAN = [
  { tanggal: '2026-05-01', uraian: 'Iuran anggota PKK bulan Mei', jenis: 'pemasukan', jumlah: '500000', keterangan: 'Iuran rutin' },
  { tanggal: '2026-05-05', uraian: 'Dana bantuan desa untuk Posyandu', jenis: 'pemasukan', jumlah: '750000', keterangan: 'APBDes' },
  { tanggal: '2026-05-10', uraian: 'Konsumsi kegiatan Posyandu', jenis: 'pengeluaran', jumlah: '300000', keterangan: 'Posyandu balita' },
  { tanggal: '2026-05-15', uraian: 'Pembelian bibit TOGA', jenis: 'pengeluaran', jumlah: '200000', keterangan: 'Program pekarangan' },
  { tanggal: '2026-05-28', uraian: 'ATK & administrasi', jenis: 'pengeluaran', jumlah: '100000', keterangan: 'Sekretariat' }
];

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
  return String(value || '').trim().toLowerCase().replace(/\s+/g, '-');
}

function kategoriLabel(value) {
  const map = {
    'berita': 'Berita',
    'program-kerja': 'Program Kerja',
    'transparansi': 'Transparansi'
  };
  const k = normalizeKategori(value);
  return map[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : 'Berita');
}

function iconForKategori(value) {
  const k = normalizeKategori(value);
  const map = {
    'berita': 'fa-newspaper',
    'program-kerja': 'fa-clipboard-list',
    'transparansi': 'fa-file-invoice-dollar',
    'kesehatan': 'fa-heart-pulse',
    'lingkungan': 'fa-leaf'
  };
  return map[k] || 'fa-newspaper';
}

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
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); if (row.some(c => c.trim() !== '')) rows.push(row); row = []; cell = ''; }
      else if (ch === '\r') { /* skip */ }
      else cell += ch;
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
  return parseCSV(await res.text());
}

function formatRupiah(value) {
  const n = Number(String(value).replace(/[^0-9\-]/g, '')) || 0;
  return 'Rp ' + n.toLocaleString('id-ID');
}


let beritaData = [];

function renderBerita(filter = 'semua') {
  const grid = document.getElementById('beritaGrid');
  const empty = document.getElementById('beritaEmpty');
  if (!grid) return;

  const filtered = beritaData.filter(item => {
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
    const hasImg = item.gambar && /^https?:\/\//i.test(item.gambar);
    const thumb = hasImg
      ? '<img src="' + escapeHTML(item.gambar) + '" alt="' + escapeHTML(item.judul) + '" loading="lazy">'
      : '<span class="thumb-icon"><i class="fa-solid ' + icon + '"></i></span>';
    const sumber = (item.sumber && /^https?:\/\//i.test(item.sumber))
      ? '<a class="berita-source" href="' + escapeHTML(item.sumber) + '" target="_blank" rel="noopener"><i class="fa-brands fa-instagram"></i> Lihat sumber</a>'
      : '';

    return ''
      + '<article class="berita-card">'
      + '  <div class="kegiatan-thumb">' + thumb
      + '    <span class="kegiatan-cat">' + escapeHTML(kategoriLabel(kat)) + '</span>'
      + '  </div>'
      + '  <div class="berita-body">'
      + '    <div class="kegiatan-meta">'
      + '      <span><i class="fa-regular fa-calendar"></i> ' + formatTanggal(item.tanggal) + '</span>'
      + '    </div>'
      + '    <h3>' + escapeHTML(item.judul) + '</h3>'
      + '    <p>' + escapeHTML(item.isi) + '</p>'
      +      sumber
      + '  </div>'
      + '</article>';
  }).join('');
}

function setupBeritaFilter() {
  const buttons = document.querySelectorAll('#beritaFilter .filter-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderBerita(btn.dataset.filter || 'semua');
    });
  });
}

async function loadBerita() {
  if (CONFIG.BERITA_CSV_URL) {
    try {
      const rows = await fetchCSV(CONFIG.BERITA_CSV_URL);
      if (rows.length) {
        beritaData = rows.map(r => ({
          tanggal: r.tanggal || r.date || '',
          judul: r.judul || r.title || '',
          kategori: r.kategori || r.category || 'berita',
          isi: r.isi || r.deskripsi || r.konten || r.caption || r.description || '',
          gambar: r.gambar || r.foto || r.image || r.media_url || '',
          sumber: r.sumber || r.link || r.permalink || r.url || ''
        })).filter(r => r.judul);
      } else {
        beritaData = FALLBACK_BERITA.slice();
      }
    } catch (err) {
      console.warn('Gagal memuat berita dari Spreadsheet, memakai data contoh.', err);
      beritaData = FALLBACK_BERITA.slice();
    }
  } else {
    beritaData = FALLBACK_BERITA.slice();
  }
  beritaData.sort((a, b) => (new Date(b.tanggal).getTime() || 0) - (new Date(a.tanggal).getTime() || 0));
  renderBerita('semua');
}

/* ===========================
   KEUANGAN
   =========================== */
let keuanganData = [];

function renderKeuangan() {
  const tbody = document.getElementById('tabelKeuanganBody');
  if (!tbody) return;

  if (!keuanganData.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="table-empty">Belum ada data keuangan.</td></tr>';
    return;
  }

  let masuk = 0;
  let keluar = 0;

  tbody.innerHTML = keuanganData.map(row => {
    const jenis = String(row.jenis || '').toLowerCase();
    const jumlah = Number(String(row.jumlah).replace(/[^0-9-]/g, '')) || 0;
    if (jenis === 'pemasukan') masuk += jumlah;
    if (jenis === 'pengeluaran') keluar += jumlah;
    const badgeClass = jenis === 'pemasukan' ? 'badge-in' : (jenis === 'pengeluaran' ? 'badge-out' : '');
    const jenisLabel = jenis ? jenis.charAt(0).toUpperCase() + jenis.slice(1) : '-';
    return '<tr>'
      + '<td>' + formatTanggal(row.tanggal) + '</td>'
      + '<td>' + escapeHTML(row.uraian) + '</td>'
      + '<td><span class="badge ' + badgeClass + '">' + escapeHTML(jenisLabel) + '</span></td>'
      + '<td class="num">' + formatRupiah(jumlah) + '</td>'
      + '<td>' + escapeHTML(row.keterangan || '-') + '</td>'
      + '</tr>';
  }).join('');

  const elMasuk = document.getElementById('totalMasuk');
  const elKeluar = document.getElementById('totalKeluar');
  const elSaldo = document.getElementById('totalSaldo');
  if (elMasuk) elMasuk.textContent = formatRupiah(masuk);
  if (elKeluar) elKeluar.textContent = formatRupiah(keluar);
  if (elSaldo) elSaldo.textContent = formatRupiah(masuk - keluar);
}

async function loadKeuangan() {
  if (CONFIG.KEUANGAN_CSV_URL) {
    try {
      const rows = await fetchCSV(CONFIG.KEUANGAN_CSV_URL);
      if (rows.length) {
        keuanganData = rows.map(r => ({
          tanggal: r.tanggal || r.date || '',
          uraian: r.uraian || r.deskripsi || r.keterangan_uraian || '',
          jenis: (r.jenis || r.tipe || r.type || '').toLowerCase(),
          jumlah: r.jumlah || r.nominal || r.amount || '0',
          keterangan: r.keterangan || r.catatan || r.note || ''
        })).filter(r => r.uraian);
      } else {
        keuanganData = FALLBACK_KEUANGAN.slice();
      }
    } catch (err) {
      console.warn('Gagal memuat keuangan dari Spreadsheet, memakai data contoh.', err);
      keuanganData = FALLBACK_KEUANGAN.slice();
    }
  } else {
    keuanganData = FALLBACK_KEUANGAN.slice();
  }
  keuanganData.sort((a, b) => (new Date(b.tanggal).getTime() || 0) - (new Date(a.tanggal).getTime() || 0));
  renderKeuangan();
}

/* ===========================
   INSTAGRAM EMBED
   =========================== */
function setupInstagram() {
  const link = document.getElementById('igProfileLink');
  if (link && CONFIG.IG_PROFILE_URL) link.href = CONFIG.IG_PROFILE_URL;

  const wrap = document.getElementById('igEmbedWrap');
  const placeholder = document.getElementById('igPlaceholder');
  if (CONFIG.IG_EMBED_URL && wrap) {
    if (placeholder) placeholder.style.display = 'none';
    const iframe = document.createElement('iframe');
    iframe.src = CONFIG.IG_EMBED_URL;
    iframe.className = 'ig-iframe';
    iframe.loading = 'lazy';
    iframe.title = 'Instagram PKK Cisantana';
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('allowtransparency', 'true');
    wrap.appendChild(iframe);
  }
}

/* ===========================
   UI BASICS (shared pattern)
   =========================== */
function setupNav() {
  const navbar = document.getElementById('navbar');
  const toggle = document.getElementById('navToggle');
  const menu = document.getElementById('navMenu');
  if (!toggle || !menu) return;
  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    menu.classList.remove('open'); toggle.classList.remove('open');
  }));
}

function setupReveal() {
  const items = document.querySelectorAll('.reveal');
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('visible'); obs.unobserve(entry.target); } });
  }, { threshold: 0.12 });
  items.forEach(el => obs.observe(el));
}

function setupBackToTop() {
  const btn = document.getElementById('backToTop');
  if (!btn) return;
  window.addEventListener('scroll', () => { btn.classList.toggle('show', window.scrollY > 500); }, { passive: true });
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
  setupBackToTop();
  setupBeritaFilter();
  setupInstagram();
  loadBerita();
  loadKeuangan();
});

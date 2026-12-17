/**
 * Admin Panel - PKK Desa Cisantana
 * --------------------------------
 * Login sederhana (client-side gate) + pengiriman data ke Google Apps Script.
 *
 * PENTING (keamanan):
 * - Login di file ini hanya pengaman tampilan (client-side). Untuk produksi,
 *   validasi kredensial HARUS dilakukan di Google Apps Script (server-side).
 * - Ganti ADMIN_USER, ADMIN_PASS, dan FORM_ENDPOINT di bawah.
 *
 * GOOGLE APPS SCRIPT (pasang di Extensions > Apps Script pada Spreadsheet yang sama):
 * -------------------------------------------------------------------------------
 * const ADMIN_USER = 'admin';
 * const ADMIN_PASS = 'pkkcisantana2026';
 *
 * function doPost(e) {
 *   var body = JSON.parse(e.postData.contents);
 *   var ss = SpreadsheetApp.getActiveSpreadsheet();
 *
 *   // Validasi kredensial (server-side)
 *   if (body.adminUser !== ADMIN_USER || body.adminPass !== ADMIN_PASS) {
 *     return json({result:'error', message:'Unauthorized'});
 *   }
 *
 *   if (body.type === 'berita') {
 *     var sheet = ss.getSheetByName('Berita');
 *     sheet.appendRow([body.tanggal, body.judul, body.kategori, body.isi, body.gambar, body.sumber, new Date()]);
 *     return json({result:'success'});
 *   }
 *
 *   if (body.type === 'keuangan') {
 *     var sheet = ss.getSheetByName('Keuangan');
 *     sheet.appendRow([body.tanggal, body.uraian, body.jenis, body.jumlah, body.keterangan, new Date()]);
 *     return json({result:'success'});
 *   }
 *
 *   if (body.type === 'pesan') {
 *     var sheet = ss.getSheetByName('Pesan');
 *     sheet.appendRow([new Date(), body.nama, body.telepon, body.pesan]);
 *     return json({result:'success'});
 *   }
 *
 *   return json({result:'error', message:'Unknown type'});
 * }
 *
 * function json(obj) {
 *   return ContentService.createTextOutput(JSON.stringify(obj))
 *     .setMimeType(ContentService.MimeType.JSON);
 * }
 * -------------------------------------------------------------------------------
 * Deploy: Deploy > New deployment > Web app
 *   - Execute as: Me
 *   - Who has access: Anyone
 * Tempel URL Web App ke FORM_ENDPOINT.
 */

const CONFIG = {
  FORM_ENDPOINT: '', // URL Web App Google Apps Script
  ADMIN_USER: 'admin',
  ADMIN_PASS: 'pkkcisantana2026',
  IG_PROFILE_URL: 'https://www.instagram.com/pkk.cisantana'
};

const SESSION_KEY = 'pkk_admin_auth';

function isLoggedIn() {
  return sessionStorage.getItem(SESSION_KEY) === '1';
}
function setLoggedIn(v) {
  if (v) sessionStorage.setItem(SESSION_KEY, '1');
  else sessionStorage.removeItem(SESSION_KEY);
}

function showDashboard() {
  document.getElementById('loginSection').style.display = 'none';
  document.getElementById('dashboardSection').style.display = 'block';
  document.getElementById('logoutBtn').style.display = 'inline-flex';
  // default tanggal hari ini
  const today = new Date().toISOString().slice(0, 10);
  const bt = document.getElementById('beritaTanggal');
  const kt = document.getElementById('keuTanggal');
  if (bt && !bt.value) bt.value = today;
  if (kt && !kt.value) kt.value = today;
}

function showLogin() {
  document.getElementById('loginSection').style.display = 'block';
  document.getElementById('dashboardSection').style.display = 'none';
  document.getElementById('logoutBtn').style.display = 'none';
}

function setupLogin() {
  const form = document.getElementById('loginForm');
  const status = document.getElementById('loginStatus');
  const logoutBtn = document.getElementById('logoutBtn');

  if (isLoggedIn()) showDashboard();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('adminUser').value.trim();
    const pass = document.getElementById('adminPass').value;

    if (user === CONFIG.ADMIN_USER && pass === CONFIG.ADMIN_PASS) {
      setLoggedIn(true);
      status.textContent = '';
      status.className = 'form-status';
      form.reset();
      showDashboard();
    } else {
      status.textContent = 'Nama pengguna atau kata sandi salah.';
      status.className = 'form-status error';
    }
  });

  logoutBtn.addEventListener('click', () => {
    setLoggedIn(false);
    showLogin();
  });
}

function setupTabs() {
  const tabs = document.querySelectorAll('.admin-tab');
  const panels = document.querySelectorAll('.admin-tab-panel');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      panels.forEach(p => p.style.display = 'none');
      tab.classList.add('active');
      const panel = document.getElementById(tab.dataset.tab);
      if (panel) panel.style.display = 'block';
    });
  });
}

async function postToSheet(payload) {
  if (!CONFIG.FORM_ENDPOINT) {
    throw new Error('FORM_ENDPOINT belum diatur di admin.js');
  }
  // Kirim kredensial untuk validasi server-side di Apps Script
  const body = Object.assign({}, payload, {
    adminUser: CONFIG.ADMIN_USER,
    adminPass: CONFIG.ADMIN_PASS
  });

  await fetch(CONFIG.FORM_ENDPOINT, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body)
  });
  // mode no-cors: response opaque, tapi data tetap terkirim ke Apps Script
  return { ok: true };
}

function setupBeritaForm() {
  const form = document.getElementById('formBerita');
  const status = document.getElementById('statusBerita');
  const btn = document.getElementById('btnSimpanBerita');
  const btnIG = document.getElementById('btnBukaIG');

  btnIG.addEventListener('click', () => {
    window.open(CONFIG.IG_PROFILE_URL || 'https://www.instagram.com/', '_blank', 'noopener');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      type: 'berita',
      tanggal: document.getElementById('beritaTanggal').value,
      kategori: document.getElementById('beritaKategori').value,
      judul: document.getElementById('beritaJudul').value.trim(),
      isi: document.getElementById('beritaIsi').value.trim(),
      gambar: document.getElementById('beritaGambar').value.trim(),
      sumber: document.getElementById('beritaSumber').value.trim()
    };

    if (!payload.judul || !payload.isi) {
      status.textContent = 'Judul dan isi wajib diisi.';
      status.className = 'form-status error';
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
    status.textContent = '';

    try {
      await postToSheet(payload);
      form.reset();
      document.getElementById('beritaTanggal').value = new Date().toISOString().slice(0, 10);
      status.textContent = 'Berhasil dipublikasikan ke Spreadsheet. Halaman Berita akan menampilkannya.';
      status.className = 'form-status success';
    } catch (err) {
      console.error(err);
      status.textContent = err.message || 'Gagal menyimpan. Periksa FORM_ENDPOINT di admin.js.';
      status.className = 'form-status error';
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Publikasikan';
    }
  });
}

function setupKeuanganForm() {
  const form = document.getElementById('formKeuangan');
  const status = document.getElementById('statusKeuangan');
  const btn = document.getElementById('btnSimpanKeuangan');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      type: 'keuangan',
      tanggal: document.getElementById('keuTanggal').value,
      jenis: document.getElementById('keuJenis').value,
      uraian: document.getElementById('keuUraian').value.trim(),
      jumlah: document.getElementById('keuJumlah').value,
      keterangan: document.getElementById('keuKeterangan').value.trim()
    };

    if (!payload.uraian || !payload.jumlah) {
      status.textContent = 'Uraian dan jumlah wajib diisi.';
      status.className = 'form-status error';
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
    status.textContent = '';

    try {
      await postToSheet(payload);
      form.reset();
      document.getElementById('keuTanggal').value = new Date().toISOString().slice(0, 10);
      status.textContent = 'Data keuangan berhasil disimpan ke Spreadsheet.';
      status.className = 'form-status success';
    } catch (err) {
      console.error(err);
      status.textContent = err.message || 'Gagal menyimpan. Periksa FORM_ENDPOINT di admin.js.';
      status.className = 'form-status error';
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan Data';
    }
  });
}

function setupYear() {
  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
}

document.addEventListener('DOMContentLoaded', () => {
  setupYear();
  setupLogin();
  setupTabs();
  setupBeritaForm();
  setupKeuanganForm();
});

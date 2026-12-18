import { $, rp, esc, apiFetch } from './api.js';

let key = sessionStorage.tr_k || '';
let cur = 'summary';
let rows = [];
let edit = null;

const FIELDS = {
  kamars: [
    ['kode_kamar', 'Kode Kamar'], ['nama', 'Nama'], ['lantai', 'Lantai', 'number'],
    ['ukuran', 'Ukuran'], ['harga', 'Harga/Bulan', 'number'], ['fasilitas', 'Fasilitas'],
    ['status', 'Status (tersedia/terisi/perbaikan)'], ['gambar_url', 'Link Gambar (ImgBB)'], ['deskripsi', 'Deskripsi', 'textarea']
  ],
  kios_items: [
    ['nama', 'Nama Item'], ['kategori', 'Kategori'], ['harga', 'Harga', 'number'],
    ['stok', 'Stok', 'number'], ['gambar_url', 'Link Gambar (ImgBB)'], ['is_active', 'Aktif (1/0)', 'number']
  ]
};

const api = (u, m = 'GET', b) => apiFetch('/admin/' + u, { method: m, body: b }, { 'x-admin-key': key });

async function show(m) {
  cur = m;
  $('#msg').textContent = '';
  try {
    if (m === 'summary') {
      const s = await api('summary');
      $('#view').innerHTML = `<div class="cols">
        <div class="box">Total Kamar<h3>${s.kamar_total}</h3></div>
        <div class="box">Kamar Tersedia<h3>${s.kamar_tersedia}</h3></div>
        <div class="box">Pemesanan<h3>${s.pemesanan}</h3></div>
        <div class="box">Keluhan Baru<h3>${s.keluhan_baru}</h3></div>
      </div>`;
    } else if (m === 'pemesanans') {
      rows = await api('pemesanans');
      $('#view').innerHTML = `<h2>Pemesanan</h2>` + rows.map((o) => `
        <div class="box" style="margin-bottom:10px">
          <b>${o.kode}</b> — ${esc(o.nama_pemesan)} (${esc(o.no_wa)}) | ${esc(o.nama_kamar)} | ${rp(o.total)}
          ${o.bukti_url ? `| <a href="${esc(o.bukti_url)}" target="_blank">Lihat Bukti</a>` : ''}
          <select data-ps="${o.id}" style="width:auto;margin-left:10px">
            ${['menunggu_bayar', 'aktif', 'selesai', 'batal'].map((s) => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>`).join('');
    } else if (m === 'keluhans') {
      rows = await api('keluhans');
      $('#view').innerHTML = `<h2>Keluhan</h2>` + rows.map((c) => `
        <div class="box" style="margin-bottom:10px">
          <b>${esc(c.nama)}</b> (${esc(c.kode_kamar)}) — ${esc(c.isi_keluhan)}<br>
          <small>Status: ${c.status}</small>
        </div>`).join('');
    } else {
      rows = await api(m);
      $('#view').innerHTML = `<h2>${m}</h2><p><button class="p" data-add>Tambah</button></p>` + rows.map((r) => `
        <div class="box" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center">
          <span><b>${esc(r.nama)}</b> (${rp(r.harga)})</span>
          <span><button data-e="${r.id}">Ubah</button> <button data-x="${r.id}">Hapus</button></span>
        </div>`).join('');
    }
  } catch (err) {
    $('#msg').textContent = err.message;
    if (/kunci/i.test(err.message)) login();
  }
}

function openForm(r) {
  edit = r;
  $('#dt').textContent = (r ? 'Ubah ' : 'Tambah ') + cur;
  $('#ff').innerHTML = FIELDS[cur].map(([n, l, t]) =>
    t === 'textarea'
      ? `<label>${l}<textarea name="${n}">${esc(r?.[n] || '')}</textarea></label>`
      : `<label>${l}<input name="${n}" ${t ? `type="${t}"` : ''} value="${esc(r?.[n] ?? '')}"></label>`
  ).join('');
  $('#dg').showModal();
}

document.addEventListener('click', async (e) => {
  const d = e.target.dataset;
  if (d.m) { e.preventDefault(); show(d.m); }
  if ('add' in d) openForm(null);
  if (d.e) openForm(rows.find((x) => x.id == d.e));
  if (d.x && confirm('Hapus?')) { await api(`${cur}/${d.x}`, 'DELETE'); show(cur); }
});

document.addEventListener('change', async (e) => {
  if (e.target.dataset.ps) {
    await api(`pemesanans/${e.target.dataset.ps}`, 'PUT', { status: e.target.value });
    $('#msg').textContent = 'Status diperbarui.';
  }
});

$('#df').onsubmit = async (e) => {
  e.preventDefault();
  const b = Object.fromEntries(new FormData(e.target));
  edit ? await api(`${cur}/${edit.id}`, 'PUT', b) : await api(cur, 'POST', b);
  $('#dg').close();
  show(cur);
};

function login() {
  const k = prompt('Masukkan kunci admin');
  if (k) { key = sessionStorage.tr_k = k; show(cur); }
}

key ? show('summary') : login();

import { $, rp, esc, apiFetch } from './api.js';

let kamars = [];
let filterSt = '';
let reg = false;

function drawKamars() {
  const list = filterSt ? kamars.filter((k) => k.status === filterSt) : kamars;
  $('#kamarGrid').innerHTML = list.length
    ? list
        .map(
          (k) => `
      <div class="card">
        <div class="img" style="${k.gambar_url ? `background-image:url('${esc(k.gambar_url)}')` : ''}">
          ${k.gambar_url ? '' : 'Foto kamar belum tersedia'}
        </div>
        <div class="b">
          <span class="badge">${esc(k.kode_kamar)} &bull; ${esc(k.status)}</span>
          <h3>${esc(k.nama)}</h3>
          <span style="font-size:14px;color:#555">${esc(k.ukuran)} &bull; Lantai ${k.lantai}</span>
          <span style="font-size:13px;color:#666">${esc(k.fasilitas)}</span>
          <span class="price">${rp(k.harga)} / bulan</span>
          ${
            k.status === 'tersedia'
              ? `<button class="p" data-pesan="${k.id}" data-nama="${esc(k.nama)}">Pesan Kamar</button>`
              : `<button disabled style="opacity:.5;cursor:not-allowed">Sudah Terisi</button>`
          }
        </div>
      </div>`
        )
        .join('')
    : '<p>Tidak ada kamar pada filter ini.</p>';
}

async function init() {
  try {
    const [s, k, kios, rev] = await Promise.all([
      apiFetch('/settings'),
      apiFetch('/kamars'),
      apiFetch('/kios'),
      apiFetch('/ratings')
    ]);
    kamars = k;
    $('#brand').textContent = s.nama_kost || 'TerraRosa Kost';
    if (s.tagline) $('#tagline').textContent = s.tagline;
    $('#footerInfo').innerHTML = `${esc(s.alamat || '')} &bull; <a href="https://wa.me/${esc(s.wa || '')}" target="_blank">WhatsApp</a> <a href="${esc(s.maps_url || '#')}" target="_blank">Google Maps</a>`;

    drawKamars();

    $('#kiosGrid').innerHTML = kios
      .map(
        (i) => `
      <div class="card">
        <div class="img" style="${i.gambar_url ? `background-image:url('${esc(i.gambar_url)}')` : ''}">${i.gambar_url ? '' : 'Foto belum ada'}</div>
        <div class="b">
          <span class="badge">${esc(i.kategori)}</span>
          <h3>${esc(i.nama)}</h3>
          <span class="price">${rp(i.harga)}</span>
          <button class="p" data-kios="${i.id}" data-knama="${esc(i.nama)}">Pesan ke Kamar</button>
        </div>
      </div>`
      )
      .join('');

    $('#revGrid').innerHTML = rev
      .map(
        (r) => `<div class="box"><b>${esc(r.nama)}</b> <span>${'★'.repeat(r.rating)}</span><p>${esc(r.komentar)}</p></div>`
      )
      .join('');
  } catch (err) {
    $('#kamarGrid').innerHTML = `<div class="msg err">Gagal memuat data: ${esc(err.message)}</div>`;
  }
}

document.addEventListener('click', async (e) => {
  const d = e.target.dataset;
  if (d.st !== undefined) {
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b === e.target));
    filterSt = d.st;
    drawKamars();
  }
  if (d.pesan) {
    $('#pesanKamarId').value = d.pesan;
    $('#pesanJudul').textContent = `Pesan ${d.nama}`;
    $('#pesanRes').innerHTML = '';
    $('#dPesan').showModal();
  }
  if (d.kios) {
    const nama_pemesan = prompt(`Pesan ${d.knama}\nMasukkan nama Anda:`);
    if (!nama_pemesan) return;
    const kode_kamar = prompt('Masukkan kode kamar Anda (misal L1-01):');
    if (!kode_kamar) return;
    const qty = prompt('Jumlah:', '1') || '1';
    try {
      const res = await apiFetch('/kios-orders', { method: 'POST', body: { nama_pemesan, kode_kamar, item_id: d.kios, qty } });
      alert(`Pesanan diterima! Total: ${rp(res.total)}`);
    } catch (err) {
      alert(err.message);
    }
  }
});

$('#fPesan').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const res = await apiFetch('/pemesanans', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
    $('#pesanRes').innerHTML = `<div class="msg ok">Pemesanan <b>${res.kode}</b> berhasil! Total ${rp(res.total)} (DP 30%: ${rp(res.dp)}). Silakan transfer dan konfirmasi di form Pembayaran.</div>`;
  } catch (err) {
    $('#pesanRes').innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
  }
};

$('#fBayar').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await apiFetch('/pembayarans', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
    e.target.reset();
    $('#bayarRes').innerHTML = '<div class="msg ok">Bukti pembayaran terkirim! Admin akan segera memverifikasi.</div>';
  } catch (err) {
    $('#bayarRes').innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
  }
};

$('#fKeluhan').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await apiFetch('/keluhans', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
    e.target.reset();
    $('#keluhanRes').innerHTML = '<div class="msg ok">Keluhan diterima dan akan segera ditindaklanjuti.</div>';
  } catch (err) {
    $('#keluhanRes').innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
  }
};

$('#btnAkun').onclick = () => $('#dAkun').showModal();
$('#at').onclick = () => {
  reg = !reg;
  $('#fn').hidden = !reg;
  $('#aj').textContent = $('#as').textContent = reg ? 'Daftar' : 'Masuk';
};
$('#fa').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const d = await apiFetch(reg ? '/register' : '/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
    localStorage.setItem('tr_tok', d.token);
    $('#dAkun').close();
    $('#btnAkun').textContent = 'Akun Saya';
  } catch (err) {
    $('#ares').textContent = err.message;
  }
};

init();

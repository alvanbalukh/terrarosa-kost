require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME || 'terrarosa_kost',
  waitForConnections: true,
  connectionLimit: 5,
  connectTimeout: 5000,
  ssl: process.env.DB_HOST && process.env.DB_HOST !== 'localhost' ? { rejectUnauthorized: false } : undefined
});

const query = async (sql, params = []) => (await pool.execute(sql, params))[0];
const queryOne = async (sql, params = []) => (await query(sql, params))[0] || null;

const SECRET = process.env.SECRET || 'terrarosa-secret';
const ADMIN_KEY = process.env.ADMIN_KEY || 'admin123';
const sign = (id) => `${id}.${crypto.createHmac('sha256', SECRET).update(String(id)).digest('hex')}`;

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use((req, _res, next) => {
  const t = (req.headers.authorization || '').replace('Bearer ', '').trim();
  if (t && sign(t.split('.')[0]) === t) req.uid = Number(t.split('.')[0]);
  next();
});

const needAuth = (req, res, next) => (req.uid ? next() : res.status(401).json({ error: 'Silakan masuk dulu.' }));
const needAdmin = (req, res, next) => (req.headers['x-admin-key'] === ADMIN_KEY ? next() : res.status(403).json({ error: 'Kunci admin salah.' }));
const cache = (_req, res, next) => { res.set('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60'); next(); };

app.get('/', (_req, res) => res.json({ service: 'TerraRosa Kost API', status: 'running' }));
app.get('/api/health', async (_req, res) => {
  try { await query('SELECT 1'); res.json({ ok: true, database: 'connected' }); }
  catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.get('/api/settings', cache, async (_req, res, next) => {
  try {
    const rows = await query('SELECT kunci, nilai FROM settings');
    res.json(Object.fromEntries(rows.map((r) => [r.kunci, r.nilai])));
  } catch (e) { next(e); }
});

app.get('/api/kamars', cache, async (_req, res, next) => {
  try { res.json(await query('SELECT * FROM kamars ORDER BY lantai ASC, kode_kamar ASC')); }
  catch (e) { next(e); }
});

app.get('/api/kios', cache, async (_req, res, next) => {
  try { res.json(await query('SELECT * FROM kios_items WHERE is_active = 1 ORDER BY id DESC')); }
  catch (e) { next(e); }
});

app.get('/api/ratings', async (_req, res, next) => {
  try { res.json(await query('SELECT r.*, k.nama AS nama_kamar FROM ratings r LEFT JOIN kamars k ON k.id = r.kamar_id ORDER BY r.id DESC LIMIT 12')); }
  catch (e) { next(e); }
});

app.post('/api/ratings', async (req, res, next) => {
  try {
    const { kamar_id, nama, rating, komentar } = req.body;
    if (!nama || !komentar) return res.status(400).json({ error: 'Isi nama dan komentar.' });
    const [r] = await pool.execute('INSERT INTO ratings (kamar_id, nama, rating, komentar) VALUES (?, ?, ?, ?)', [kamar_id || null, nama.trim(), Number(rating || 5), komentar.trim()]);
    res.json({ id: r.insertId, ok: true });
  } catch (e) { next(e); }
});

app.post('/api/register', async (req, res, next) => {
  try {
    const { nama, email, no_wa, password } = req.body;
    if (!nama || !email || !password || password.length < 6) return res.status(400).json({ error: 'Isi nama, email, dan sandi min. 6 karakter.' });
    const [r] = await pool.execute('INSERT INTO users (nama, email, no_wa, password_hash) VALUES (?, ?, ?, ?)', [nama.trim(), email.trim().toLowerCase(), no_wa || '', bcrypt.hashSync(password, 10)]);
    res.json({ token: sign(r.insertId) });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Email sudah terdaftar.' });
    next(e);
  }
});

app.post('/api/login', async (req, res, next) => {
  try {
    const u = await queryOne('SELECT * FROM users WHERE email = ?', [(req.body.email || '').trim().toLowerCase()]);
    if (!u || !bcrypt.compareSync(req.body.password || '', u.password_hash)) return res.status(400).json({ error: 'Email atau sandi salah.' });
    res.json({ token: sign(u.id) });
  } catch (e) { next(e); }
});

app.get('/api/me', needAuth, async (req, res, next) => {
  try {
    const u = await queryOne('SELECT id, nama, email, no_wa, role FROM users WHERE id = ?', [req.uid]);
    const orders = await query('SELECT p.*, k.nama AS nama_kamar, k.kode_kamar FROM pemesanans p JOIN kamars k ON k.id = p.kamar_id WHERE p.user_id = ? ORDER BY p.id DESC', [req.uid]);
    res.json({ ...u, orders });
  } catch (e) { next(e); }
});

app.post('/api/pemesanans', async (req, res, next) => {
  try {
    const { kamar_id, nama_pemesan, no_wa, tanggal_masuk, durasi_bulan, catatan } = req.body;
    if (!kamar_id || !nama_pemesan || !no_wa || !tanggal_masuk) return res.status(400).json({ error: 'Lengkapi data pemesanan.' });
    const k = await queryOne('SELECT * FROM kamars WHERE id = ?', [kamar_id]);
    if (!k || k.status !== 'tersedia') return res.status(400).json({ error: 'Kamar tidak tersedia.' });
    const durasi = Math.max(1, Number(durasi_bulan || 1));
    const total = k.harga * durasi;
    const dp = Math.round(total * 0.3);
    const kode = 'TR' + Date.now().toString(36).toUpperCase();
    await pool.execute(
      'INSERT INTO pemesanans (kode, kamar_id, user_id, nama_pemesan, no_wa, tanggal_masuk, durasi_bulan, total, dp, catatan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [kode, k.id, req.uid || null, nama_pemesan.trim(), no_wa.trim(), tanggal_masuk, durasi, total, dp, catatan || '']
    );
    res.json({ kode, total, dp, kamar: k.nama });
  } catch (e) { next(e); }
});

app.post('/api/pembayarans', async (req, res, next) => {
  try {
    const { kode, metode, nominal, bukti_url } = req.body;
    const p = await queryOne('SELECT * FROM pemesanans WHERE kode = ?', [String(kode || '').toUpperCase()]);
    if (!p) return res.status(404).json({ error: 'Kode pemesanan tidak ditemukan.' });
    await pool.execute('INSERT INTO pembayarans (pemesanan_id, metode, nominal, bukti_url) VALUES (?, ?, ?, ?)', [p.id, metode || 'Transfer Bank', Number(nominal || p.dp), bukti_url || '']);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

app.post('/api/keluhans', async (req, res, next) => {
  try {
    const { nama, no_wa, kode_kamar, kategori, isi_keluhan } = req.body;
    if (!nama || !no_wa || !isi_keluhan) return res.status(400).json({ error: 'Isi nama, WhatsApp, dan keluhan.' });
    await pool.execute('INSERT INTO keluhans (nama, no_wa, kode_kamar, kategori, isi_keluhan) VALUES (?, ?, ?, ?, ?)', [nama.trim(), no_wa.trim(), kode_kamar || '', kategori || 'lainnya', isi_keluhan.trim()]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

app.post('/api/kios-orders', async (req, res, next) => {
  try {
    const { nama_pemesan, kode_kamar, item_id, qty } = req.body;
    const item = await queryOne('SELECT * FROM kios_items WHERE id = ? AND is_active = 1', [item_id]);
    if (!item) return res.status(404).json({ error: 'Item tidak ditemukan.' });
    const q = Math.max(1, Number(qty || 1));
    await pool.execute('INSERT INTO kios_orders (nama_pemesan, kode_kamar, item_id, qty, total) VALUES (?, ?, ?, ?, ?)', [nama_pemesan, kode_kamar, item.id, q, item.harga * q]);
    res.json({ ok: true, total: item.harga * q });
  } catch (e) { next(e); }
});

// ---- ADMIN ----
app.get('/api/admin/summary', needAdmin, async (_req, res, next) => {
  try {
    const cnt = async (s) => Number((await queryOne(s)).n || 0);
    res.json({
      kamar_total: await cnt('SELECT COUNT(*) n FROM kamars'),
      kamar_tersedia: await cnt("SELECT COUNT(*) n FROM kamars WHERE status='tersedia'"),
      pemesanan: await cnt('SELECT COUNT(*) n FROM pemesanans'),
      keluhan_baru: await cnt("SELECT COUNT(*) n FROM keluhans WHERE status='baru'"),
      kios_baru: await cnt("SELECT COUNT(*) n FROM kios_orders WHERE status='baru'")
    });
  } catch (e) { next(e); }
});

app.get('/api/admin/pemesanans', needAdmin, async (_req, res, next) => {
  try { res.json(await query('SELECT p.*, k.nama AS nama_kamar, k.kode_kamar, (SELECT bukti_url FROM pembayarans b WHERE b.pemesanan_id = p.id ORDER BY b.id DESC LIMIT 1) AS bukti_url FROM pemesanans p JOIN kamars k ON k.id = p.kamar_id ORDER BY p.id DESC')); }
  catch (e) { next(e); }
});

app.put('/api/admin/pemesanans/:id', needAdmin, async (req, res, next) => {
  try {
    await pool.execute('UPDATE pemesanans SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
    const p = await queryOne('SELECT kamar_id FROM pemesanans WHERE id = ?', [req.params.id]);
    if (p && req.body.status === 'aktif') await pool.execute("UPDATE kamars SET status = 'terisi' WHERE id = ?", [p.kamar_id]);
    if (p && (req.body.status === 'batal' || req.body.status === 'selesai')) await pool.execute("UPDATE kamars SET status = 'tersedia' WHERE id = ?", [p.kamar_id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

const TABLES = {
  kamars: ['kode_kamar', 'nama', 'lantai', 'ukuran', 'harga', 'fasilitas', 'status', 'gambar_url', 'deskripsi'],
  kios_items: ['nama', 'kategori', 'harga', 'stok', 'gambar_url', 'is_active'],
  keluhans: ['status', 'tanggapan_admin'],
  kios_orders: ['status']
};

for (const [t, cols] of Object.entries(TABLES)) {
  app.get(`/api/admin/${t}`, needAdmin, async (_req, res, next) => {
    try { res.json(await query(`SELECT * FROM ${t} ORDER BY id DESC`)); } catch (e) { next(e); }
  });
  app.post(`/api/admin/${t}`, needAdmin, async (req, res) => {
    try {
      const c = cols.filter((k) => req.body[k] !== undefined && req.body[k] !== '');
      const [r] = await pool.execute(`INSERT INTO ${t} (${c.join(',')}) VALUES (${c.map(() => '?').join(',')})`, c.map((k) => req.body[k]));
      res.json({ id: r.insertId });
    } catch (e) { res.status(400).json({ error: e.message }); }
  });
  app.put(`/api/admin/${t}/:id`, needAdmin, async (req, res) => {
    try {
      const c = cols.filter((k) => req.body[k] !== undefined);
      await pool.execute(`UPDATE ${t} SET ${c.map((k) => `${k}=?`).join(',')} WHERE id=?`, [...c.map((k) => req.body[k]), req.params.id]);
      res.json({ ok: true });
    } catch (e) { res.status(400).json({ error: e.message }); }
  });
  app.delete(`/api/admin/${t}/:id`, needAdmin, async (req, res) => {
    try { await pool.execute(`DELETE FROM ${t} WHERE id=?`, [req.params.id]); res.json({ ok: true }); }
    catch (e) { res.status(400).json({ error: e.message }); }
  });
}

const PORT = process.env.PORT || 3001;
if (require.main === module) app.listen(PORT, () => console.log(`TerraRosa Kost API: http://localhost:${PORT}`));
module.exports = app;

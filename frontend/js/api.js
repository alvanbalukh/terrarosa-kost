const DEFAULT_API_BASE =
  window.location.port === '3001'
    ? '/api'
    : 'https://backend-one-beta-29.vercel.app/api';

export const API_BASE = localStorage.getItem('TR_API_BASE') || DEFAULT_API_BASE;
export const $ = (s) => document.querySelector(s);
export const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function apiFetch(path, opt = {}, extraHeaders = {}) {
  const tok = localStorage.getItem('tr_tok') || '';
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (tok) headers.Authorization = `Bearer ${tok}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method: opt.method || 'GET',
    headers,
    body: opt.body ? JSON.stringify(opt.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan.');
  return data;
}

// ตั้งค่าบริษัท/ระบบ (เก็บใน D1 ตาราง mt_settings) – แก้ได้โดย Admin ในหน้าเว็บ
import { clip } from './common.js';

export const FIELDS = { company: 120, contact: 200, publicBaseUrl: 200, defaultMailTo: 300, logo: 400000 };
const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

const DDL = 'CREATE TABLE IF NOT EXISTS mt_settings (k TEXT PRIMARY KEY, v TEXT NOT NULL DEFAULT \'\')';

async function ensure(db) { await db.prepare(DDL).run(); }

export async function loadSettings(db) {
  await ensure(db); // สร้างตารางให้เองครั้งแรก ไม่ต้องรัน SQL เพิ่ม
  const r = await db.prepare('SELECT k, v FROM mt_settings').all();
  const out = {};
  Object.keys(FIELDS).forEach((k) => (out[k] = ''));
  r.results.forEach((x) => { if (x.k in FIELDS) out[x.k] = x.v; });
  return out;
}

// คืนค่าที่ตรวจแล้ว หรือ { error }
export function cleanSettings(d) {
  const o = {};
  for (const [k, n] of Object.entries(FIELDS)) o[k] = k === 'logo' ? String((d && d[k]) || '') : clip(d && d[k], n).trim();
  if (o.logo && (o.logo.length > FIELDS.logo || !LOGO_RE.test(o.logo))) return { error: 'bad_logo' };
  if (o.publicBaseUrl) {
    try { const u = new URL(o.publicBaseUrl); if (!/^https?:$/.test(u.protocol)) throw 0; o.publicBaseUrl = (u.origin + u.pathname).replace(/\/$/, ''); }
    catch (e) { return { error: 'bad_url' }; }
  }
  if (o.defaultMailTo) {
    const l = o.defaultMailTo.split(/[;,\s]+/).filter(Boolean);
    if (!l.every((x) => /^\S+@\S+\.\S+$/.test(x))) return { error: 'bad_email' };
    o.defaultMailTo = l.join(';');
  }
  return o;
}

export async function saveSettings(db, o) {
  await ensure(db);
  await db.batch(Object.keys(FIELDS).map((k) =>
    db.prepare('INSERT INTO mt_settings(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, o[k])));
}

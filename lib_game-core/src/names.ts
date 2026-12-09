import { NAME_MAX, NAME_MIN } from './constants.js';

/** Chuẩn hoá để so sánh trùng tên: không phân biệt hoa/thường, bỏ dấu, gộp khoảng trắng. */
export function normalizeName(s: string): string {
  return s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}
export type NameCheck = { ok: true; name: string } | { ok: false; reason: 'too_short' | 'too_long' | 'bad_chars' };
export function validateName(raw: string): NameCheck {
  const name = raw.trim().replace(/\s+/g, ' ');
  const n = normalizeName(name);
  if (n.length < NAME_MIN) return { ok: false, reason: 'too_short' };
  if (name.length > NAME_MAX) return { ok: false, reason: 'too_long' };
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(name)) return { ok: false, reason: 'bad_chars' };
  return { ok: true, name };
}

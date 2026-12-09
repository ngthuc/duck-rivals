import type { Cosmetics } from '@duck-rivals/lib-game-core';
import { CHARS, KARTS } from '../data/cosmetics';

/**
 * Sprite stacking: mỗi nhân vật được cắt thành ~100 lớp ngang (theo độ cao z), mỗi lớp là một mặt cắt 2D.
 * Xoay cả chồng lớp quanh trục đứng + dịch từng lớp lên theo z ⇒ cảm giác 3D mà không cần mô hình 3D.
 * Ở bản này các lớp được sinh bằng code; khi có asset thật chỉ cần thay bằng ảnh từng lớp.
 */
type Shape =
  | { t: 'e'; x: number; y: number; rx: number; ry: number; col: string; rot: number }
  | { t: 'r'; x: number; y: number; w: number; h: number; rad: number; col: string; rot: number };
export interface Layer { z: number; sh: Shape[] }

const TIRE = '#2b2b33', GOLD = '#f2c230', ORG = '#ff9d1c', ORG2 = '#e07a00', WHT = '#fffdf4', ZMAX = 66;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${clamp((n >> 16) * f, 0, 255) | 0},${clamp(((n >> 8) & 255) * f, 0, 255) | 0},${clamp((n & 255) * f, 0, 255) | 0})`;
}

function shapesAt(z: number, c: Cosmetics): Shape[] {
  const ch = CHARS[c.char], K = KARTS[c.kart], out: Shape[] = [];
  const E = (x: number, y: number, rx: number, ry: number, col: string, rot = 0) => { if (rx > 0.35 && ry > 0.35) out.push({ t: 'e', x, y, rx, ry, col, rot }); };
  const R = (x: number, y: number, w: number, h: number, rad: number, col: string, rot = 0) => { if (w > 0.3 && h > 0.3) out.push({ t: 'r', x, y, w, h, rad, col, rot }); };
  const Q = (x: number, y: number, cz: number, rx: number, ry: number, rz: number, col: string) => {
    const d = (z - cz) / rz; if (d > -1 && d < 1) { const q = Math.sqrt(1 - d * d); E(x, y, rx * q, ry * q, col); }
  };
  for (const [sx, y, r] of [[-1, -23, 8.5], [1, -23, 8.5], [-1, 25, 10], [1, 25, 10]] as const) {
    if (z < 2 * r) {
      const hh = Math.sqrt(Math.max(0, r * r - (z - r) ** 2)); R(sx * 25.5, y, 11, hh * 2, 3, TIRE);
      const hr = 0.6 * r; if (Math.abs(z - r) < hr) R(sx * 30.6, y, 1.6, 2 * Math.sqrt(hr * hr - (z - r) ** 2), 0.7, GOLD);
    }
  }
  if (z >= 4 && z < 6.5) { R(0, -23, 44, 3, 1, '#555'); R(0, 25, 44, 3, 1, '#555'); }
  if (z >= 3 && z < 9) { R(0, 2, 38, 66, 13, K.main); E(0, -31, 13, 11, K.main); }
  if (z >= 3 && z < 7) R(0, -38, 24, 4, 2, K.dark);
  if (z >= 4 && z < 8) { R(-21, 4, 5, 36, 2.5, K.dark); R(21, 4, 5, 36, 2.5, K.dark); }
  if (z >= 8 && z < 9.2) R(0, 0, 8, 64, 3, K.stripe);
  if (z >= 9 && z < 12) R(0, 10, 30, 36, 11, K.dark);
  if (z >= 12 && z < 24) R(0, 19, 24, 6, 3, K.seat);
  if (z >= 9 && z < 15) { R(-14, 33, 3, 3, 1, K.dark); R(14, 33, 3, 3, 1, K.dark); }
  if (z >= 15 && z < 17.2) R(0, 34, 42, 8, 3, K.main);
  if (z >= 9 && z < 15.5) E(0, -15, 2.2, 2.2, '#444');
  if (z >= 15.5 && z < 17) E(0, -15, 9, 3.6, '#2a2a30');
  Q(0, 4, 19.5, 14.5, 15.5, 10.5, ch.body);
  if (z > 16 && z < 24) { E(-12.8, -7, 4, 9, ch.body2); E(12.8, -7, 4, 9, ch.body2); }
  Q(-7, -15.5, 19, 3.6, 3.6, 3.6, WHT); Q(7, -15.5, 19, 3.6, 3.6, 3.6, WHT);
  Q(0, 19, 25, 4, 6, 4, WHT);
  Q(0, -3, 37, 11.8, 12.2, 11.5, WHT);
  Q(0, -16.5, 34.5, 6.6, 8.5, 2.9, ORG); Q(0, -15.5, 31.4, 5.6, 7, 2.3, ORG2);
  Q(-5.4, -10, 40.5, 2.9, 3, 2.9, '#17171f'); Q(5.4, -10, 40.5, 2.9, 3, 2.9, '#17171f');
  Q(-5.9, -10.8, 42.3, 1, 1, 1, '#fff'); Q(4.9, -10.8, 42.3, 1, 1, 1, '#fff');
  if (z >= 42.5 && z < 44.3) { R(-5.4, -11.6, 7.5, 2.2, 1, '#25252c', 0.45); R(5.4, -11.6, 7.5, 2.2, 1, '#25252c', -0.45); }
  const h = ch.hat;
  if (h === 'pilot' || h === 'robot') {
    if (z >= 30 && z < 40 && h === 'pilot') { R(-13.2, 2, 3, 9, 1.5, ch.hc2); R(13.2, 2, 3, 9, 1.5, ch.hc2); }
    Q(0, 3.5, 41, 13.3, 10.5, 9, ch.hc);
    if (z >= 41 && z < 43) E(0, 3.5, 13.9, 11, ch.hc2);
    if (h === 'pilot' && z >= 46 && z < 47.5) { E(-5.6, -4.2, 4.6, 4.2, GOLD); E(5.6, -4.2, 4.6, 4.2, GOLD); }
    if (h === 'pilot' && z >= 47.5 && z < 48.8) { E(-5.6, -4.2, 3.4, 3.1, ch.ac); E(5.6, -4.2, 3.4, 3.1, ch.ac); }
    if (h === 'robot' && z >= 46.2 && z < 48.2) R(0, -5.2, 18, 3.8, 2, ch.ac);
    if (h === 'robot') { if (z >= 49 && z < 57) E(7, 6, 1.3, 1.3, '#888'); Q(7, 6, 58, 2.4, 2.4, 2.4, ch.ac); }
  } else if (h === 'wizard') {
    if (z >= 39 && z < 40.8) E(0, 8, 19, 14.5, ch.hc2);
    if (z >= 40.8 && z < 64) { const t = (z - 40.8) / 23.2; E(0, 8 + 10 * t, 11.5 * (1 - t) + 0.4, 10 * (1 - t) + 0.4, z >= 41 && z < 44 ? ch.ac : ch.hc); }
  } else {
    if (z >= 38 && z < 45) E(0, 3, 11.5, 9.5, ch.hc);
    Q(0, 2, 52, 12.5, 10.5, 10, '#fff'); Q(-8, 4, 48, 8, 7, 7, '#f6f6f6'); Q(8, 4, 48, 8, 7, 7, '#f6f6f6');
  }
  return out;
}

const cache: Record<string, Layer[]> = {};
export function buildLayers(c: Cosmetics, step: number): Layer[] {
  const key = `${c.char}|${c.kart}|${step}`;
  const hit = cache[key]; if (hit) return hit;
  const L: Layer[] = [];
  for (let z = 0; z < ZMAX; z += step) {
    const sh = shapesAt(z + step / 2, c); if (!sh.length) continue;
    const f = 0.68 + 0.32 * (z / ZMAX); sh.forEach((s) => { s.col = shade(s.col, f); });
    L.push({ z, sh });
  }
  return (cache[key] = L);
}

export function rrp(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2); x -= w / 2; y -= h / 2;
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function drawShape(c: CanvasRenderingContext2D, s: Shape) {
  c.beginPath();
  if (s.rot) {
    c.save(); c.translate(s.x, s.y); c.rotate(s.rot);
    if (s.t === 'e') c.ellipse(0, 0, s.rx, s.ry, 0, 0, 6.2832); else rrp(c, 0, 0, s.w, s.h, s.rad);
    c.fillStyle = s.col; c.fill(); c.restore(); return;
  }
  if (s.t === 'e') c.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 6.2832); else rrp(c, s.x, s.y, s.w, s.h, s.rad);
  c.fillStyle = s.col; c.fill();
}
/** Vẽ chồng lớp: cy là điểm chạm đất, th là góc xoay, elev là góc nhìn (rad), ex là độ "tách lớp". */
export function drawStack(c: CanvasRenderingContext2D, layers: Layer[], cx: number, cy: number, S: number, th: number, elev: number, ex: number, strokeEvery: number) {
  const se = Math.sin(elev), ce = Math.cos(elev);
  for (let i = 0; i < layers.length; i++) {
    const L = layers[i]!;
    c.save(); c.translate(cx, cy - L.z * S * ce * (1 + ex)); c.scale(1, se); c.rotate(th); c.scale(S, S);
    for (const s of L.sh) drawShape(c, s);
    if (strokeEvery && i % strokeEvery === 0) { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 0.5; c.stroke(); }
    c.restore();
  }
}

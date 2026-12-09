import { LANES, SLIP, TRACK_LENGTH } from '@duck-rivals/lib-game-core';
import type { Cosmetics, GameEvent, Obstacle, Pickup, RosterEntry, TeamId } from '@duck-rivals/lib-game-core';
import type { Sample } from '../net/netBuffer';
import { buildLayers, drawStack } from './stack';

export const DPR = Math.min(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);
export const W = 402, H = 874;
const LW = 52, RL = (W - LW * LANES) / 2, RR = RL + LW * LANES, BIN = 40, BASEY = 655;
const laneX = (l: number) => RL + LW * (l + 0.5);
const TEAM_COL: Record<TeamId, string> = { A: '#ff8a1c', B: '#35a2ff' };
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

interface Part { x: number; y: number; vx: number; vy: number; l: number; m: number; r: number; c: string; solid?: boolean }
interface Txt { x: number; y: number; l: number; t: string; c: string }

export class RaceRenderer {
  private ctx: CanvasRenderingContext2D;
  private parts: Part[] = [];
  private texts: Txt[] = [];
  private shake = 0;
  private prevX: Record<number, number> = {};
  private tilt: Record<number, number> = {};
  private sprites: Record<string, HTMLCanvasElement> = {};
  /** Gọi khi chính mình bị trúng chướng ngại (để UI chớp đỏ). */
  onSelfHit?: () => void;
  private taken = new Set<number>();
  constructor(private cv: HTMLCanvasElement, private pid: number, private obstacles: Obstacle[], private pickups: Pickup[]) {
    cv.width = W * DPR; cv.height = H * DPR;
    this.ctx = cv.getContext('2d')!;
  }

  private sprite(cfg: Cosmetics) {
    const k = cfg.char + cfg.kart; const hit = this.sprites[k]; if (hit) return hit;
    const c = document.createElement('canvas'); c.width = 60 * DPR; c.height = 88 * DPR;
    const x = c.getContext('2d')!; x.scale(DPR, DPR);
    drawStack(x, buildLayers(cfg, 1.5), 30, 52, 0.62, 0, 1.12, 0, 0);
    return (this.sprites[k] = c);
  }

  fx(e: GameEvent, sm: Sample) {
    const camS = sm.pl[this.pid]?.s ?? 0;
    if (e.k === 'hit') {
      const x = RL + LW * (e.x + 0.5), y = BASEY - (e.s - camS);
      const slip = e.type === 'peel' || e.type === 'husk';
      const cols = { peel: 'rgba(255,225,60,', husk: 'rgba(120,200,90,', rock: 'rgba(170,170,180,', crate: 'rgba(190,130,70,', duckie: 'rgba(255,215,50,' }[e.type];
      for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, v = 50 + Math.random() * 120; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.55, m: 0.55, r: 3 + Math.random() * 3, c: cols, solid: true }); }
      if (e.id === this.pid) { this.shake = slip ? 5 : 9; this.onSelfHit?.(); this.texts.push({ x, y: y - 40, l: 0.9, t: slip ? 'MẤT LÁI RỒI!' : 'ÚI!', c: slip ? '#fff27a' : '#ff6a7a' }); }
    } else if (e.k === 'pickup') {
      const x = RL + LW * (e.x + 0.5), y = BASEY - (e.s - camS), corn = e.kind === 'corn';
      if (e.id === this.pid) this.taken.add(e.item);
      for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, v = 40 + Math.random() * 110; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, l: 0.5, m: 0.5, r: 2.5 + Math.random() * 2.5, c: corn ? 'rgba(255,200,40,' : 'rgba(255,240,90,', solid: true }); }
      if (e.id === this.pid) this.texts.push({ x, y: y - 40, l: 0.9, t: corn ? 'SIÊU TỐC! 🌽' : 'TĂNG TỐC! 🍌', c: corn ? '#ffd23f' : '#fff27a' });
    } else if (e.k === 'dash') {
      // Nổ ở đuôi xe: vịt nhanh tay nhất nhận buff.
      const q = sm.pl[e.id]; if (!q) return;
      const x = RL + LW * (q.x + 0.5), y = BASEY - (q.s - camS) + 30;
      for (let i = 0; i < 34; i++) { const a = Math.PI * (0.15 + Math.random() * 0.7), v = 80 + Math.random() * 260; this.parts.push({ x, y, vx: Math.cos(a) * v * (Math.random() < 0.5 ? -1 : 1) * 0.8, vy: Math.sin(a) * v, l: 0.6, m: 0.6, r: 3 + Math.random() * 6, c: Math.random() < 0.4 ? 'rgba(255,245,200,' : Math.random() < 0.5 ? 'rgba(255,170,40,' : 'rgba(255,90,30,', solid: true }); }
      this.texts.push({ x, y: y - 56, l: 1, t: e.id === this.pid ? 'BUFF! 🔥' : 'ĐỐI THỦ BUFF!', c: e.id === this.pid ? '#ffd23f' : '#ff8a5c' });
      if (e.id === this.pid) this.shake = 8;
    } else if (e.k === 'bump') {
      const y = BASEY - (e.s - camS), x = RL + LW * (e.x + 0.5);
      for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 140; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.45, m: 0.45, r: 2.5 + Math.random() * 2.5, c: 'rgba(255,240,150,', solid: true }); }
      this.texts.push({ x, y: y - 34, l: 0.8, t: e.strong ? 'ĐỤNG MẠNH!' : 'BỤP!', c: '#ffd23f' });
      if (e.a === this.pid || e.v === this.pid) this.shake = e.strong ? 10 : 5;
    }
  }

  draw(now: number, dt: number, sm: Sample) {
    const c = this.ctx, pl = sm.pl, me = pl[this.pid]; if (!me) return;
    const camS = me.s;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    let sx = 0, sy = 0;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 28); sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; }
    c.save(); c.translate(sx, sy);
    this.world(c, camS, now);
    const rost: Record<number, RosterEntry> = {}; sm.latest.roster.forEach((r) => { rost[r.id] = r; });
    const arr = Object.keys(pl).map((id) => ({ ...pl[+id]! })).sort((a, b) => a.s - b.s);
    for (const p of arr) {
      const r = rost[p.id]; if (!r) continue;
      const px = RL + LW * (p.x + 0.5), py = BASEY - (p.s - camS); if (py < -70 || py > 940) continue;
      const vx = (p.x - (this.prevX[p.id] ?? p.x)) / Math.max(0.001, dt); this.prevX[p.id] = p.x;
      let tl = lerp(this.tilt[p.id] ?? 0, clamp(vx * 0.045, -0.4, 0.4), 0.3); this.tilt[p.id] = tl;
      if (p.st) tl += Math.sin(now / 45) * 0.45;
      if (p.sl > 0) {
        tl = (1 - p.sl) * SLIP.spins * 6.2832; // trượt: xoay đúng 3 vòng trong thời gian trượt
        if (Math.random() < 0.8) this.parts.push({ x: px + (Math.random() - 0.5) * 30, y: py + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 40, vy: 10 + Math.random() * 20, l: 0.5, m: 0.5, r: 4 + Math.random() * 4, c: 'rgba(210,210,220,' });
      }
      if (p.bo && Math.random() < 0.8) this.parts.push({ x: px + (Math.random() - 0.5) * 12, y: py + 22, vx: (Math.random() - 0.5) * 20, vy: 140, l: 0.35, m: 0.35, r: 3 + Math.random() * 4, c: 'rgba(255,225,70,' });
      if (p.v > 80 && Math.random() < 0.55) this.parts.push({ x: px + (Math.random() - 0.5) * 14, y: py + 20, vx: (Math.random() - 0.5) * 14, vy: 30 + Math.random() * 30, l: 0.45, m: 0.45, r: 3 + Math.random() * 3, c: 'rgba(230,200,150,' });
      if (p.dash) for (let i = 0; i < 2; i++) this.parts.push({ x: px + (Math.random() - 0.5) * 12, y: py + 26, vx: (Math.random() - 0.5) * 50, vy: 150 + Math.random() * 80, l: 0.4, m: 0.4, r: 4 + Math.random() * 6, c: Math.random() < 0.5 ? 'rgba(255,200,60,' : 'rgba(255,90,30,' });
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(px + 6, py + 8, 22, 27, tl, 0, 6.2832); c.fill();
      if (r.team) { c.strokeStyle = TEAM_COL[r.team]; c.lineWidth = 3.5; c.globalAlpha = 0.9; c.beginPath(); c.ellipse(px, py + 2, 25, 31, 0, 0, 6.2832); c.stroke(); c.globalAlpha = 1; }
      if (p.id === this.pid) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([5, 5]); c.beginPath(); c.ellipse(px, py + 2, 29, 35, 0, 0, 6.2832); c.stroke(); c.setLineDash([]); }
      c.save(); c.translate(px, py); c.rotate(tl); if (p.st && !p.sl && Math.floor(now / 70) % 2) c.globalAlpha = 0.6; c.drawImage(this.sprite(r.cfg), -30, -52, 60, 88); c.restore();
      c.font = '800 11px Nunito,sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.75)';
      const nm = p.id === this.pid ? '▼ BẠN' : r.name; c.strokeText(nm, px, py - 52); c.fillStyle = p.id === this.pid ? '#ffd23f' : '#fff'; c.fillText(nm, px, py - 52);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const q = this.parts[i]!; q.l -= dt; if (q.l <= 0) { this.parts.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; c.fillStyle = q.c + q.l / q.m * 0.7 + ')'; c.beginPath(); c.arc(q.x, q.y, q.r * (q.solid ? 1 : q.l / q.m + 0.3), 0, 6.2832); c.fill();
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const q = this.texts[i]!; q.l -= dt; if (q.l <= 0) { this.texts.splice(i, 1); continue; }
      q.y -= 40 * dt; c.globalAlpha = Math.min(1, q.l * 3); c.font = '800 22px "Baloo 2",sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#000a'; c.strokeText(q.t, q.x, q.y); c.fillStyle = q.c; c.fillText(q.t, q.x, q.y); c.globalAlpha = 1;
    }
    c.restore();
    if (me.dash || me.bo) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; for (let i = 0; i < 10; i++) { const x = Math.random() * W, y = Math.random() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 60 + Math.random() * 60); c.stroke(); } }
  }

  // ---------- thế giới ----------
  private world(c: CanvasRenderingContext2D, camS: number, now: number) {
    const sTop = camS + BASEY + 80, sBot = camS - (H - BASEY) - 80, b0 = Math.floor(sBot / BIN), b1 = Math.ceil(sTop / BIN);
    for (let b = b0; b <= b1; b++) {
      const s0 = b * BIN, yT = BASEY - (s0 - camS) - BIN, th = s0 > TRACK_LENGTH + 300 ? 2 : (((Math.floor(s0 / 1400) % 3) + 3) % 3);
      let cl: string, cr: string;
      if (th === 0) { cl = '#7b8497'; cr = '#5cc660'; } else if (th === 1) { cl = cr = '#2f9fe6'; } else { cl = cr = b & 1 ? '#56bd59' : '#4fb352'; }
      c.fillStyle = cl; c.fillRect(0, yT, RL, BIN + 1); c.fillStyle = cr; c.fillRect(RR, yT, W - RR, BIN + 1);
      if (th === 1) {
        c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          const yy = yT + 8 + k * 13, ph = now / 500 + b * 2 + k;
          for (const [x0, x1] of [[2, RL - 10], [RR + 10, 400]] as const) { c.beginPath(); for (let x = x0; x <= x1; x += 4) { const y = yy + Math.sin(x / 9 + ph) * 2; x === x0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
        }
        c.fillStyle = '#e9d6a0'; c.fillRect(RL - 12, yT, 6, BIN + 1); c.fillRect(RR + 6, yT, 6, BIN + 1);
      }
      for (const side of [0, 1]) this.deco(c, th, side, b, yT, now);
      c.fillStyle = b & 1 ? '#e53e4e' : '#fff'; c.fillRect(RL - 6, yT, 6, BIN + 1); c.fillRect(RR, yT, 6, BIN + 1);
    }
    c.fillStyle = '#8c6240'; c.fillRect(RL, 0, LW * LANES, H);
    for (let b = b0; b <= b1; b++) { const yT = BASEY - (b * BIN - camS) - BIN; if (b & 1) { c.fillStyle = 'rgba(0,0,0,.055)'; c.fillRect(RL, yT, LW * LANES, BIN); } }
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.5; c.setLineDash([22, 20]); c.lineDashOffset = -((camS % 42) + 42);
    for (let k = 1; k < LANES; k++) { c.beginPath(); c.moveTo(RL + k * LW, 0); c.lineTo(RL + k * LW, H); c.stroke(); }
    c.setLineDash([]);
    this.checker(c, 0, camS, false); this.checker(c, TRACK_LENGTH, camS, true);
    for (const k of this.pickups) { if (this.taken.has(k.id) || k.s < sBot - 30 || k.s > sTop + 30) continue; this.pickup(c, k, laneX(k.lane), BASEY - (k.s - camS), now); }
    for (const o of this.obstacles) { if (o.s < sBot - 30 || o.s > sTop + 30) continue; this.obstacle(c, o, laneX(o.lane), BASEY - (o.s - camS), now); }
  }
  private checker(c: CanvasRenderingContext2D, s: number, camS: number, finish: boolean) {
    const y = BASEY - (s - camS); if (y < -60 || y > 930) return;
    const n = 10, w = (LW * LANES) / n;
    for (let i = 0; i < n; i++) for (let r = 0; r < 2; r++) { c.fillStyle = (i + r) % 2 ? '#111' : '#fff'; c.fillRect(RL + i * w, y - 18 + r * 18, w, 18); }
    if (finish) {
      c.fillStyle = '#e53e4e'; c.fillRect(RL - 10, y - 110, 10, 110); c.fillRect(RR, y - 110, 10, 110);
      c.fillStyle = '#ffd23f'; c.fillRect(RL - 10, y - 106, LW * LANES + 20, 32);
      c.fillStyle = '#3a2300'; c.font = '800 22px "Baloo 2",sans-serif'; c.textAlign = 'center'; c.fillText('🏁 FINISH 🏁', W / 2, y - 83);
    }
  }
  private shadowE(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) { c.fillStyle = 'rgba(0,0,0,.27)'; c.beginPath(); c.ellipse(x + 6, y + 8, rx, ry, 0, 0, 6.2832); c.fill(); }
  private duckie(c: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number) {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = 'rgba(0,0,0,.27)'; c.beginPath(); c.ellipse(6, 8, s * 0.95, s * 1.15, 0, 0, 6.2832); c.fill();
    c.fillStyle = '#ffd21f'; c.beginPath(); c.ellipse(0, s * 0.25, s * 0.85, s * 1.05, 0, 0, 6.2832); c.fill();
    c.fillStyle = '#ffe66e'; c.beginPath(); c.ellipse(-s * 0.2, s * 0.05, s * 0.4, s * 0.5, 0, 0, 6.2832); c.fill();
    c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(0, -s * 0.75, s * 0.55, 0, 6.2832); c.fill();
    c.fillStyle = '#ff8a1c'; c.beginPath(); c.ellipse(0, -s * 1.35, s * 0.3, s * 0.26, 0, 0, 6.2832); c.fill();
    c.fillStyle = '#222'; c.beginPath(); c.arc(-s * 0.22, -s * 0.88, s * 0.09, 0, 6.2832); c.arc(s * 0.22, -s * 0.88, s * 0.09, 0, 6.2832); c.fill();
    c.restore();
  }
  private obstacle(c: CanvasRenderingContext2D, o: Obstacle, x: number, y: number, now: number) {
    const bob = Math.sin(now / 300 + o.id) * 1.2;
    if (o.type === 'duckie') this.duckie(c, x, y + bob, 14, Math.sin(o.id) * 0.3);
    else if (o.type === 'rock') {
      this.shadowE(c, x, y, 18, 15); c.fillStyle = '#7d8290'; c.beginPath();
      [[-16, 4], [-10, -12], [2, -16], [15, -8], [17, 6], [6, 14], [-9, 13]].forEach((p, i) => (i ? c.lineTo(x + p[0]!, y + p[1]!) : c.moveTo(x + p[0]!, y + p[1]!)));
      c.closePath(); c.fill();
      c.fillStyle = '#a6abb8'; c.beginPath(); c.moveTo(x - 10, y - 9); c.lineTo(x + 2, y - 14); c.lineTo(x + 6, y - 3); c.lineTo(x - 8, y + 2); c.closePath(); c.fill();
    } else if (o.type === 'crate') {
      c.save(); c.translate(x, y); c.rotate(Math.sin(o.id * 2) * 0.35);
      c.fillStyle = 'rgba(0,0,0,.27)'; c.fillRect(-12, -12, 32, 32); c.fillStyle = '#b9793a'; c.fillRect(-17, -17, 34, 34); c.fillStyle = '#d99a55'; c.fillRect(-14, -14, 28, 28);
      c.strokeStyle = '#8a5522'; c.lineWidth = 2; c.strokeRect(-14, -14, 28, 28); c.beginPath(); c.moveTo(-14, -14); c.lineTo(14, 14); c.moveTo(14, -14); c.lineTo(-14, 14); c.stroke(); c.restore();
    } else if (o.type === 'husk') {
      c.save(); c.translate(x, y); c.rotate(Math.sin(o.id * 3) * 1.2);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(6, 8, 17, 10, 0, 0, 6.2832); c.fill();
      for (const [a, col] of [[-0.9, '#4f9d3a'], [0.9, '#5fb348'], [0, '#74c95a']] as const) {
        c.save(); c.rotate(a); c.fillStyle = col; c.beginPath(); c.ellipse(0, -6, 7, 17, 0, 0, 6.2832); c.fill(); c.restore();
      }
      c.strokeStyle = '#e8d9a8'; c.lineWidth = 1.4;
      for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * 2, 4); c.quadraticCurveTo(i * 5, -8, i * 7 + Math.sin(i + o.id) * 3, -20); c.stroke(); }
      c.restore();
    } else {
      c.save(); c.translate(x, y); c.rotate(Math.sin(o.id) * 1.5);
      c.fillStyle = 'rgba(0,0,0,.27)'; c.beginPath(); c.ellipse(6, 8, 17, 8, 0, 0, 6.2832); c.fill();
      c.fillStyle = '#ffe033'; c.beginPath(); c.arc(0, 0, 15, 0.15 * Math.PI, 0.95 * Math.PI); c.arc(0, -4, 11, 0.95 * Math.PI, 0.15 * Math.PI, true); c.closePath(); c.fill();
      c.fillStyle = '#8a5a1c'; c.fillRect(-2, 10, 4, 4); c.restore();
    }
  }
  private pickup(c: CanvasRenderingContext2D, k: Pickup, x: number, y: number, now: number) {
    const bob = Math.sin(now / 220 + k.id) * 3, g = 0.5 + 0.5 * Math.sin(now / 260 + k.id);
    c.save(); c.translate(x, y + bob);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(5, 14 - bob, 13, 6, 0, 0, 6.2832); c.fill();
    c.fillStyle = k.kind === 'corn' ? `rgba(255,200,40,${0.18 + 0.2 * g})` : `rgba(255,240,90,${0.18 + 0.2 * g})`;
    c.beginPath(); c.arc(0, 0, 22 + g * 3, 0, 6.2832); c.fill();
    if (k.kind === 'corn') {
      c.rotate(-0.5);
      c.fillStyle = '#5fb348'; c.beginPath(); c.ellipse(-5, 8, 5, 13, 0.35, 0, 6.2832); c.ellipse(5, 8, 5, 13, -0.35, 0, 6.2832); c.fill();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(0, -2, 8, 16, 0, 0, 6.2832); c.fill();
      c.fillStyle = '#f0a91c'; for (let j = -3; j <= 2; j++) for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(i * 4, j * 4.4, 1.7, 0, 6.2832); c.fill(); }
    } else {
      c.rotate(0.5);
      c.strokeStyle = '#ffe033'; c.lineCap = 'round'; c.lineWidth = 9;
      for (const o of [-4, 4]) { c.beginPath(); c.arc(o, 0, 14, 0.9 * Math.PI, 0.1 * Math.PI, true); c.stroke(); }
      c.strokeStyle = '#f0b800'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 14, 0.9 * Math.PI, 0.1 * Math.PI, true); c.stroke();
      c.fillStyle = '#6b4a14'; c.beginPath(); c.arc(-14, 4, 2.6, 0, 6.2832); c.arc(14, 4, 2.6, 0, 6.2832); c.fill();
    }
    c.restore();
  }
  private tree(c: CanvasRenderingContext2D, x: number, y: number, r: number, c1: string, c2: string) {
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x + r * 0.5, y + r * 0.6, r, 0, 6.2832); c.fill();
    c.fillStyle = c1; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); c.fillStyle = c2; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.62, 0, 6.2832); c.fill();
  }
  private deco(c: CanvasRenderingContext2D, th: number, side: number, b: number, yT: number, now: number) {
    const hx = hash(b * 13.7 + side * 91.3), hy = hash(b * 7.1 + side * 3.3 + 1), hz = hash(b * 3.9 + side * 17.7 + 2);
    if (hx < 0.3) return;
    const x0 = side ? RR : 0, bw = side ? W - RR : RL, y = yT + BIN * hy;
    if (th === 0) {
      if (side === 0 && hx > 0.58) {
        const w = Math.min(bw - 10, 34 + hz * 22), h = 40 + hy * 38, x = x0 + 4 + hz * (bw - w - 12);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + 9, y + 9 - h / 2, w, h); c.fillStyle = '#4a5370'; c.fillRect(x, y - h / 2 + 7, w, h);
        c.fillStyle = ['#8fb7ff', '#ffb3c7', '#c9d0e4'][(b + side) % 3]!; c.fillRect(x, y - h / 2, w, h - 2); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 4, y - h / 2 + 4, w - 8, h - 10);
        c.fillStyle = '#69708c'; c.fillRect(x + 6, y - h / 2 + 8, 8, 8); c.fillRect(x + w - 16, y - h / 2 + h - 20, 10, 8);
      } else this.tree(c, x0 + 16 + hz * (bw - 32), y, 13 + hy * 8, '#ff8fba', '#ffc9de');
    } else if (th === 1) {
      const x = x0 + 14 + hz * (bw - 28);
      if (hx > 0.88) this.duckie(c, x, y + Math.sin(now / 500 + b) * 2, 11, hz * 3);
      else if (hx > 0.4) {
        c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(x + 3, y + 4, 13, 10, 0, 0, 6.2832); c.fill();
        c.fillStyle = '#46c46a'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 12, 0.35, 6.0); c.closePath(); c.fill();
        if (hy > 0.6) { c.fillStyle = '#ff7ab8'; c.beginPath(); c.arc(x + 2, y - 1, 3.5, 0, 6.2832); c.fill(); }
      }
    } else {
      const x = x0 + 14 + hz * (bw - 28);
      if (hx > 0.82) {
        c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x + 4, y + 5, 9, 0, 6.2832); c.fill(); c.fillStyle = '#f0e8da'; c.fillRect(x - 2.5, y - 2, 5, 9);
        c.fillStyle = '#e8404c'; c.beginPath(); c.arc(x, y, 9, 0, 6.2832); c.fill(); c.fillStyle = '#fff';
        [[-3, -3], [3, -1], [0, 3]].forEach((p) => { c.beginPath(); c.arc(x + p[0]!, y + p[1]!, 1.7, 0, 6.2832); c.fill(); });
      } else this.tree(c, x, y, 11 + hy * 9, '#2f9b4a', '#4cc866');
    }
  }
}
export { TEAM_COL, BASEY };

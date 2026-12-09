import { useEffect, useRef } from 'react';
import type { Cosmetics } from '@duck-rivals/lib-game-core';
import { DPR } from '../render/race';
import { buildLayers, drawStack, rrp } from '../render/stack';
import { stageScale } from './Stage';

interface Props { W: number; H: number; S: number; cfg: Cosmetics; cyk?: number; drag?: boolean; explode?: number; className?: string; style?: React.CSSProperties }

/** Bệ xoay + nhân vật dạng chồng lớp. Kéo ngang để xoay 360°, kéo dọc để đổi góc nhìn. */
export function StackCanvas({ W, H, S, cfg, cyk = 0.6, drag = false, explode = 0, className, style }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ cfg, explode });
  live.current = { cfg, explode };
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d')!;
    cv.width = W * DPR; cv.height = H * DPR;
    let th = 0.7, vel = 0, idle = 2, elev = 1.0, raf = 0, last = performance.now(), down = false, lx = 0, ly = 0;
    const pd = (e: PointerEvent) => { down = true; lx = e.clientX; ly = e.clientY; idle = 0; cv.setPointerCapture(e.pointerId); };
    const pm = (e: PointerEvent) => {
      if (!down) return; const k = stageScale.k, dx = (e.clientX - lx) / k, dy = (e.clientY - ly) / k; lx = e.clientX; ly = e.clientY;
      th += dx * 0.014; vel = dx * 0.014 * 60; elev = Math.min(1.25, Math.max(0.7, elev + dy * 0.004)); idle = 0;
    };
    const pu = () => { down = false; };
    if (drag) { cv.addEventListener('pointerdown', pd); cv.addEventListener('pointermove', pm); cv.addEventListener('pointerup', pu); cv.addEventListener('pointercancel', pu); }
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      idle += dt; if (idle > 1.2) vel += (0.7 - vel) * 0.04; else vel *= 0.94; if (idle > 0.05) th += vel * dt;
      const { cfg: cf, explode: ex } = live.current;
      c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H * cyk, se = Math.sin(elev), rp = S * 50;
      const g = c.createRadialGradient(cx, cy, 10, cx, cy, Math.min(rp * 1.9, W / 2 - 2, H - cy - 2)); g.addColorStop(0, 'rgba(255,214,90,.40)'); g.addColorStop(1, 'rgba(255,214,90,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#1b1f4d'; c.beginPath(); c.ellipse(cx, cy + 12, rp * 1.08, rp * 1.08 * se, 0, 0, 6.2832); c.fill();
      const pg = c.createLinearGradient(cx - rp, cy - rp, cx + rp, cy + rp); pg.addColorStop(0, '#6a5cff'); pg.addColorStop(1, '#2a2290');
      c.fillStyle = pg; c.beginPath(); c.ellipse(cx, cy, rp * 1.08, rp * 1.08 * se, 0, 0, 6.2832); c.fill();
      c.fillStyle = '#14123f'; c.beginPath(); c.ellipse(cx, cy, rp * 0.95, rp * 0.95 * se, 0, 0, 6.2832); c.fill();
      for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832 + th * 1.5; c.fillStyle = i % 2 ? '#ffd23f' : '#ff7ab8'; c.beginPath(); c.arc(cx + Math.cos(a) * rp * 1.02, cy + Math.sin(a) * rp * 1.02 * se, 2.6, 0, 6.2832); c.fill(); }
      for (let i = 0; i < 3; i++) { c.save(); c.translate(cx + 9, cy + 6); c.scale(1, se); c.rotate(th); c.scale(S, S); c.fillStyle = 'rgba(0,0,0,.13)'; c.beginPath(); rrp(c, 0, 2, 50 - i * 5, 80 - i * 6, 18); c.fill(); c.restore(); }
      drawStack(c, buildLayers(cf, 0.5), cx, cy, S, th, elev, ex, 4);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); cv.removeEventListener('pointerdown', pd); cv.removeEventListener('pointermove', pm); cv.removeEventListener('pointerup', pu); cv.removeEventListener('pointercancel', pu); };
  }, [W, H, S, cyk, drag]);
  return <canvas ref={ref} className={`sv ${className ?? ''}`} style={{ width: W, height: H, ...style }} />;
}

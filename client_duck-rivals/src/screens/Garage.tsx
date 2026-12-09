import { useState } from 'react';
import { CHAR_IDS, KART_IDS } from '@duck-rivals/lib-game-core';
import { StackCanvas } from '../components/StackCanvas';
import { useApp } from '../app/context';
import { CHARS, KARTS } from '../data/cosmetics';
import { buildLayers } from '../render/stack';

export function Garage() {
  const { profile, updateProfile, go } = useApp();
  const [ex, setEx] = useState(0);
  const cfg = profile.cfg;
  return (
    <section className="scr framed">
      <div className="dots" />
      <button className="back" onClick={() => go('hub')}>‹</button>
      <div className="ttl">Phòng thay đồ</div>
      <div className="lyr">{buildLayers(cfg, 0.5).length} lớp 2D · 0 polygon 3D · kéo để xoay</div>
      <StackCanvas className="garCv" W={402} H={440} S={2.75} cyk={0.6} drag cfg={cfg} explode={ex} />
      <div className="panel">
        <h4>NHÂN VẬT</h4>
        <div className="chars">{CHAR_IDS.map((k) => <button key={k} className={k === cfg.char ? 'on' : ''} onClick={() => updateProfile({ cfg: { ...cfg, char: k } })}><span>{CHARS[k].em}</span>{CHARS[k].name}</button>)}</div>
        <h4 style={{ marginTop: 12 }}>MÀU XE</h4>
        <div className="swatches">{KART_IDS.map((k) => <button key={k} aria-label={k} className={`sw ${k === cfg.kart ? 'on' : ''}`} style={{ background: KARTS[k].c }} onClick={() => updateProfile({ cfg: { ...cfg, kart: k } })} />)}</div>
        <h4>XEM CẤU TRÚC LỚP</h4>
        <div className="expl"><span>Gộp</span><input type="range" min={0} max={100} value={ex * 100 / 2.4} onChange={(e) => setEx((+e.target.value / 100) * 2.4)} /><span>Tách</span></div>
        <button className="btn" style={{ padding: 10 }} onClick={() => go('hub')}>XONG</button>
      </div>
    </section>
  );
}

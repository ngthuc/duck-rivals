import { useEffect, useState } from 'react';
import { useApp } from '../app/context';

export function Splash() {
  const { go, profile } = useApp();
  const [ready, setReady] = useState(false);
  const [go2, setGo2] = useState(false);
  useEffect(() => {
    const a = requestAnimationFrame(() => requestAnimationFrame(() => setGo2(true)));
    const t = setTimeout(() => setReady(true), 2100);
    return () => { cancelAnimationFrame(a); clearTimeout(t); };
  }, []);
  const poster = `${import.meta.env.BASE_URL}poster.webp`;
  return (
    <section className="scr splash" onClick={() => ready && go(profile.name ? 'hub' : 'name')}>
      <img className="bgb" src={poster} alt="" />
      <img className="poster" src={poster} alt="Duck Rivals – Quack, Race, Conquer!" />
      <div className="bot">
        <div className="load"><i className={go2 ? 'go' : ''} /></div>
        <div className="ldTxt">{ready ? 'Sẵn sàng!' : 'Đang tải…'}</div>
        <button className={`btn startBtn ${ready ? 'show' : ''}`}>CHẠM ĐỂ VÀO GAME</button>
      </div>
      <div className="ver">v0.1.0</div>
    </section>
  );
}

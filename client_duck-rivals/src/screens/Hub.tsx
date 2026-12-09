import { useEffect, useState } from 'react';
import { StackCanvas } from '../components/StackCanvas';
import { useApp } from '../app/context';
import { myTotals } from '../storage/repo';

export function Hub() {
  const { profile, go, startMatch } = useApp();
  const [pts, setPts] = useState(0);
  useEffect(() => { if (profile.name) void myTotals(profile.name).then((t) => setPts(t.pts)); }, [profile.name]);
  return (
    <section className="scr framed">
      <div className="dots" />
      <div className="hubtop">
        <div className="who"><div className="avatar">🦆</div><div style={{ minWidth: 0 }}><div className="nm">{profile.name}</div><div className="sub" style={{ textAlign: 'left' }}>Phiên #{profile.sid.slice(0, 4)}</div></div></div>
        <div className="row" style={{ alignItems: 'center', flex: 'none' }}><div className="pill">🏆 {pts}</div><button className="iconBtn" aria-label="Cài đặt" onClick={() => go('settings')}>⚙️</button></div>
      </div>
      <h1 className="t" style={{ marginTop: 14, fontSize: 26 }}>DUCK RIVALS</h1>
      <StackCanvas W={366} H={330} S={2.0} cfg={profile.cfg} cyk={0.58} style={{ marginTop: 6 }} />
      <div className="bottomBtns">
        <button className="btn" onClick={() => void startMatch('solo')}>🏁 ĐẤU ĐƠN · tránh chướng ngại</button>
        <button className="btn blue" onClick={() => void startMatch('team')}>⚔️ ĐẤU ĐỘI 3v3 · tông đối thủ</button>
        <div className="row"><button className="btn ghost" onClick={() => go('garage')}>👗 Phòng thay đồ</button><button className="btn ghost" onClick={() => go('board')}>🏆 Bảng xếp hạng</button></div>
      </div>
    </section>
  );
}

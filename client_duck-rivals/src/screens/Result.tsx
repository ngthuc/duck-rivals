import { useState } from 'react';
import { Tracker } from '../components/Tracker';
import { useApp } from '../app/context';
import { CHARS } from '../data/cosmetics';

export function Result() {
  const { last, session, go, startMatch } = useApp();
  const [log, setLog] = useState<string[]>(() => (session?.buf.logs ?? []).slice(-4));
  if (!last) return <section className="scr"><button className="btn" onClick={() => go('hub')}>Về sảnh</button></section>;
  const { result, roster, pid } = last;
  const mine = result.order.find((r) => r.id === pid)!;
  const rost = new Map(roster.map((r) => [r.id, r]));
  const team = result.mode === 'team';
  const myTeam = rost.get(pid)?.team;
  const title = team ? `ĐỘI ${result.winner === 'A' ? 'CAM' : 'XANH'} THẮNG!` : mine.rank === 1 ? '🥇 VÔ ĐỊCH!' : `${mine.rank <= 3 ? '🏅 ' : ''}HẠNG ${mine.rank}`;
  const subt = team ? (result.winner === myTeam ? `🎉 Đội của bạn chiến thắng – bạn hạng ${mine.rank}` : `Đội bạn thua sát nút – bạn hạng ${mine.rank}`) : mine.rank === 1 ? 'Bạn là vịt nhanh nhất ván này' : `+${mine.pts} điểm vào bảng xếp hạng`;
  const idx = [1, 0, 2], cls = ['p2', 'p1', 'p3'];
  return (
    <section className="scr framed">
      <div className="dots" />
      <div className="rsBanner"><b>{title}</b><div className="sub">{subt}</div></div>
      <Tracker state="SETTLED" className="" />
      <div className="podium">{idx.map((i, k) => { const r = result.order[i]!, p = rost.get(r.id)!; return <div key={r.id} className={cls[k]}><em>{CHARS[p.cfg.char].em}</em><span>{r.name}</span><u>{i + 1}</u></div>; })}</div>
      {team && result.teams && <div className="teamBar">
        <div className={result.winner === 'A' ? 'w' : ''} style={{ background: '#ff8a1c', color: '#3b1d00' }}>CAM <span>{result.teams.A} đ</span></div>
        <div className={result.winner === 'B' ? 'w' : ''} style={{ background: '#35a2ff', color: '#001d3d' }}>XANH <span>{result.teams.B} đ</span></div>
      </div>}
      <div className="rl">{result.order.map((r) => { const p = rost.get(r.id)!; return (
        <div key={r.id} className={`rr ${r.id === pid ? 'me' : ''}`}><span className="k">{r.rank}</span>{CHARS[p.cfg.char].em} {r.name}
          {p.team && <span className={`tm tm${p.team}`} style={{ font: '800 10px Nunito', padding: '1px 7px', borderRadius: 8 }}>{p.team === 'A' ? 'CAM' : 'XANH'}</span>}
          <span className="p">{r.dnf ? '~' : ''}{r.time.toFixed(2)}s · +{r.pts}</span></div>); })}</div>
      <div className="log">{log.map((l, i) => <div key={i}>› {l}</div>)}</div>
      <div className="rsb">
        <div className="row"><button className="btn" style={{ fontSize: 18 }} onClick={() => void startMatch(result.mode)}>CHƠI LẠI</button><button className="btn blue" style={{ fontSize: 18 }} onClick={() => go('board')}>🏆 BXH</button></div>
        <button className="btn ghost" style={{ fontSize: 13, padding: 7 }} onClick={() => session && setLog((l) => [...l, ...session.retrySettle()].slice(-4))}>↻ Client gửi lại kết quả (thử retry)</button>
        <button className="btn ghost" style={{ fontSize: 13, padding: 7 }} onClick={() => go('hub')}>Về sảnh</button>
      </div>
    </section>
  );
}

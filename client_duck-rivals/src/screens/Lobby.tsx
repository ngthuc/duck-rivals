import { useEffect, useRef, useState } from 'react';
import { MAX_PLAYERS } from '@duck-rivals/lib-game-core';
import type { Snapshot } from '@duck-rivals/lib-game-core';
import { Tracker } from '../components/Tracker';
import { useInterval } from '../hooks/useInterval';
import { useApp } from '../app/context';
import { CHARS } from '../data/cosmetics';

export function Lobby() {
  const { session, go, leaveMatch } = useApp();
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [locked, setLocked] = useState(false);
  const goneRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useInterval(() => { if (session?.buf.latest) setSnap(session.buf.latest); }, 120);
  useEffect(() => {
    if (!snap || snap.state === 'WAITING' || goneRef.current) return;
    goneRef.current = true; setLocked(true);
    timerRef.current = setTimeout(() => go('race'), 800);
  }, [snap, go]);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  if (!session) return null;
  const roster = snap?.roster ?? [];
  const team = session.mode === 'team';
  return (
    <section className="scr framed">
      <div className="dots" />
      <button className="back" onClick={leaveMatch}>‹</button>
      <h1 className="t">{team ? 'Phòng đấu đội 3v3' : 'Phòng đấu đơn'}</h1>
      <Tracker state={snap?.state ?? 'WAITING'} className="" />
      <p className="sub" style={{ marginTop: 10 }}>{snap?.state === 'WAITING' || !snap ? `WAITING · ${roster.length}/${MAX_PLAYERS} người chơi` : 'Danh sách đã khóa · đếm ngược…'}</p>
      {team && <div className="row" style={{ marginTop: 12 }}>
        <button className="btn ghost" style={{ background: '#ff8a1c44' }} onClick={() => session.send({ k: 'team', t: 'A' })}>🟧 Đội CAM</button>
        <button className="btn ghost" style={{ background: '#35a2ff44' }} onClick={() => session.send({ k: 'team', t: 'B' })}>🟦 Đội XANH</button>
      </div>}
      <div className="roster">
        {Array.from({ length: MAX_PLAYERS }, (_, i) => {
          const r = roster[i];
          return r ? (
            <div key={r.id} className={`slot ${r.id === session.pid ? 'me' : ''}`}>
              <div className="ai">{CHARS[r.cfg.char].em}</div>{r.name}{r.id === session.pid ? ' (bạn)' : ''}
              {r.team && <span className={`tm tm${r.team}`}>{r.team === 'A' ? 'CAM' : 'XANH'}</span>}
            </div>
          ) : <div key={'e' + i} className="slot empty"><div className="ai">?</div>Đang chờ người chơi…</div>;
        })}
      </div>
      <p className="sub" style={{ fontSize: 11.5 }}>Chỉ người ở trạng thái WAITING mới được vào. Bắt đầu COUNTDOWN là khóa danh sách.</p>
      {locked && <div className="lock">🔒 Đã khóa danh sách!</div>}
    </section>
  );
}

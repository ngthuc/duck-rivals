import { useEffect, useRef, useState } from 'react';
import type { RoomState } from '@duck-rivals/lib-game-core';
import { BUFF, TPS, TRACK_LENGTH } from '@duck-rivals/lib-game-core';
import { Tracker } from '../components/Tracker';
import { RaceRenderer, TEAM_COL } from '../render/race';
import { useApp } from '../app/context';
import { markLost } from '../net/connectivity';

interface Hud { rank: number; total: number; time: string; state: RoomState; cd: number; rt: number; bf: number; bn: number; buffed: boolean; fin: boolean; finRank: number; dots: { id: number; p: number; col: string; me: boolean }[] }

export function Race() {
  const { session, go, leaveMatch } = useApp();
  const cvRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [hit, setHit] = useState(false);
  const [tip, setTip] = useState(true);
  const goneRef = useRef(false);

  useEffect(() => {
    if (!session) return;
    const rr = new RaceRenderer(cvRef.current!, session.pid, session.obstacles, session.pickups);
    rr.onSelfHit = () => { setHit(true); setTimeout(() => setHit(false), 160); };
    let raf = 0, last = performance.now(), hudT = 0, settledAt = 0, closedAt = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const sm = session.buf.sample(now); if (!sm) return;
      const q = session.buf.pending; while (q.length && q[0]!.t <= sm.rt) rr.fx(q.shift()!, sm);
      rr.draw(now, dt, sm);
      const L = sm.latest, me = sm.pl[session.pid]; if (!me) return;
      if (now - hudT > 100) {
        hudT = now;
        const arr = Object.values(sm.pl);
        const rk = [...arr].sort((a, b) => b.s - a.s).findIndex((p) => p.id === session.pid) + 1;
        const ros = new Map(L.roster.map((r) => [r.id, r]));
        setHud({
          rank: me.fin && me.rank ? me.rank : rk, total: arr.length, state: L.state, cd: L.cd, rt: L.rt, bf: L.bf, bn: L.bn, buffed: !!me.dash, fin: !!me.fin, finRank: me.rank,
          time: L.state === 'WAITING' || L.state === 'COUNTDOWN' ? '0.0s' : L.rt.toFixed(1) + 's',
          dots: arr.map((p) => ({ id: p.id, p: Math.min(1, Math.max(0, p.s / TRACK_LENGTH)), col: ros.get(p.id)?.team ? TEAM_COL[ros.get(p.id)!.team!] : p.id === session.pid ? '#ffd23f' : '#9aa4d8', me: p.id === session.pid })),
        });
      }
      if (L.state === 'SETTLED' && !settledAt) settledAt = now;
      if (settledAt && now - settledAt > 1500 && !goneRef.current) { goneRef.current = true; go('result'); }
      // Mất kết nối giữa trận (WS): không thể tiếp tục → về sảnh.
      if (session.closed && L.state !== 'SETTLED') { closedAt ||= now; if (now - closedAt > 3000 && !goneRef.current) { goneRef.current = true; markLost('match'); leaveMatch(); } }
    };
    raf = requestAnimationFrame(frame);
    const tipT = setTimeout(() => setTip(false), 5200);

    // Input: chỉ gửi "ý định" – server quyết định kết quả.
    let sx: number | null = null, swiped = false, side: -1 | 1 = 1, t0 = 0;
    const el = cvRef.current!.parentElement!;
    const scale = () => el.getBoundingClientRect().width / 402;
    const pd = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('.btnDash')) return; sx = e.clientX; swiped = false; t0 = performance.now(); side = (e.clientX - el.getBoundingClientRect().left) / scale() < 201 ? -1 : 1; };
    const pm = (e: PointerEvent) => { if (sx == null || swiped) return; const d = (e.clientX - sx) / scale(); if (Math.abs(d) > 26) { swiped = true; session.send({ k: 'lane', d: d > 0 ? 1 : -1 }); } };
    const pu = () => { if (sx != null && !swiped && performance.now() - t0 < 350) session.send({ k: 'lane', d: side }); sx = null; };
    const kd = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'a') session.send({ k: 'lane', d: -1 }); if (e.key === 'ArrowRight' || e.key === 'd') session.send({ k: 'lane', d: 1 }); if (e.key === ' ') session.send({ k: 'dash' }); };
    el.addEventListener('pointerdown', pd); el.addEventListener('pointermove', pm); el.addEventListener('pointerup', pu); addEventListener('keydown', kd);
    return () => { cancelAnimationFrame(raf); clearTimeout(tipT); el.removeEventListener('pointerdown', pd); el.removeEventListener('pointermove', pm); el.removeEventListener('pointerup', pu); removeEventListener('keydown', kd); };
  }, [session, go, leaveMatch]);

  if (!session) return null;
  const team = session.mode === 'team';
  const cdTxt = hud?.state === 'COUNTDOWN' ? String(Math.ceil(Math.min(3, hud.cd))) : hud?.state === 'RUNNING' && hud.rt < 1 ? 'GO!' : '';
  return (
    <section className="scr race">
      <canvas ref={cvRef} />
      <div className={`hitFx ${hit ? 'on' : ''}`} />
      <div className="hud hTop">
        <div className="hRank">{hud?.rank ?? 1}<small>/{hud?.total ?? 6}</small></div>
        <div className="hTime">{hud?.time ?? '0.0s'}</div>
        <div className="hNet">TICK {TPS}/s · SNAP {TPS}/s<br />{session.kind === 'ws' ? 'ONLINE' : 'LOCAL'} · nội suy 90ms</div>
      </div>
      <Tracker state={hud?.state ?? 'WAITING'} className="hud hTrk" />
      <div className="hud mini">{hud?.dots.map((d) => <i key={d.id} style={{ top: 366 - d.p * 366, background: d.col, zIndex: d.me ? 3 : 1, transform: d.me ? 'scale(1.35)' : undefined }} />)}</div>
      {cdTxt && <div className={`hud hCd ${cdTxt === 'GO!' ? 'go' : ''}`}><span key={cdTxt}>{cdTxt}</span></div>}
      {tip && <div className="hud hTip">{team ? '👆 Đổi làn bằng chạm/vuốt · bấm LAO TỚI để tông đối thủ' : '👆 Chạm nửa trái/phải hoặc vuốt để đổi làn'}</div>}
      {team && <button className={`btnDash${(hud?.bf ?? 0) > 0 ? ' armed' : ''}${hud?.buffed ? ' mine' : ''}`} style={{ ['--p' as string]: `${((hud?.bf ?? 0) > 0 ? 1 - (hud!.bf / BUFF.window) : Math.min(1, (hud?.bn ?? 0) / BUFF.every)) * 360}deg` }} onPointerDown={(e) => { e.stopPropagation(); session.send({ k: 'dash' }); }}><span className="cd" /><span style={{ position: 'relative' }}>{hud?.buffed ? <>BUFF<br />🔥</> : (hud?.bf ?? 0) > 0 ? <>GIÀNH<br />BUFF!</> : <>CHỜ<br />{Math.ceil(hud?.bn ?? 0)}s</>}</span></button>}
      {hud?.fin && <div className="hud hFin"><b>{hud.finRank === 1 ? '🥇 VỀ NHẤT!' : `🏁 HẠNG ${hud.finRank}`}</b><span>{hud.state === 'SETTLED' ? 'SETTLED · đã lưu kết quả' : hud.state === 'FINISHED' ? 'FINISHED · đang khóa kết quả…' : 'Đang chờ các vịt còn lại…'}</span></div>}
      <div className="hGo">server authoritative · client chỉ gửi ý định</div>
    </section>
  );
}

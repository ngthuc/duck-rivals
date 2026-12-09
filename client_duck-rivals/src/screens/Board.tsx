import { useEffect, useState } from 'react';
import { normalizeName } from '@duck-rivals/lib-game-core';
import type { LeaderboardEntry } from '@duck-rivals/lib-game-core';
import { useApp } from '../app/context';
import { connectivity, SERVER_URL } from '../net/connectivity';
import { localLeaderboard } from '../storage/repo';

/** Online: lấy bảng xếp hạng của server (lỗi thì im lặng dùng dữ liệu cục bộ). Standalone: tính từ IndexedDB. */
export function Board() {
  const { profile, go } = useApp();
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  useEffect(() => {
    let alive = true;
    void (async () => {
      let list: LeaderboardEntry[] | null = null;
      if (SERVER_URL && connectivity.get().mode === 'online') {
        try { const r = await fetch(`${SERVER_URL}/leaderboard`, { cache: 'no-store' }); if (r.ok) list = (await r.json()) as LeaderboardEntry[]; } catch { /* dùng cục bộ */ }
      }
      list ??= await localLeaderboard();
      if (alive) setRows(list);
    })();
    return () => { alive = false; };
  }, []);
  const me = profile.name ? normalizeName(profile.name) : '';
  return (
    <section className="scr framed">
      <div className="dots" />
      <button className="back" onClick={() => go('hub')}>‹</button>
      <h1 className="t" style={{ fontSize: 26 }}>Bảng xếp hạng</h1>
      <div className="bdList" style={{ marginTop: 56 }}>
        {rows.slice(0, 10).map((r, i) => <div key={r.name} className={`bd ${normalizeName(r.name) === me ? 'me' : ''}`}><span className="k">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>{r.name}<span className="p">{r.pts} đ · {r.wins} thắng</span></div>)}
        {!rows.length && <p className="sub" style={{ marginTop: 40 }}>Chưa có ván nào. Hãy đua một ván!</p>}
      </div>
    </section>
  );
}

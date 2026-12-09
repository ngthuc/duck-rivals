import { normalizeName } from '@duck-rivals/lib-game-core';
import type { Cosmetics, LeaderboardEntry, MatchRecord, RaceResult, RosterEntry } from '@duck-rivals/lib-game-core';
import { db } from './db';
import type { StoredMatch } from './db';

export interface Profile { sid: string; name: string | null; cfg: Cosmetics }
const newSid = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 36);

export async function loadProfile(): Promise<Profile> {
  const p = await db.kvGet<Profile>('profile');
  if (p && p.sid) return p;
  const fresh: Profile = { sid: newSid(), name: null, cfg: { char: 'pilot', kart: 'yellow' } };
  await db.kvSet('profile', fresh);
  return fresh;
}
export const saveProfile = (p: Profile) => db.kvSet('profile', p);

/**
 * Ghi kết quả một trận vào IndexedDB.
 * - source 'server': server đã tự ghi → synced=1.
 * - source 'local' : chơi standalone → dòng của người chơi synced=0 để đồng bộ sau; bot synced=1 (chỉ để vẽ bảng xếp hạng cục bộ).
 */
export async function saveMatch(result: RaceResult, roster: RosterEntry[], myPid: number, source: 'server' | 'local'): Promise<void> {
  const rows: StoredMatch[] = result.order.map((r) => ({
    key: `${result.raceId}|${normalizeName(r.name)}`, matchId: result.raceId, mode: result.mode, name: r.name, rank: r.rank, pts: r.pts,
    time: r.time, team: r.team, win: result.mode === 'solo' ? r.rank === 1 : r.team === result.winner, playedAt: Date.now(),
    bot: r.bot, synced: source === 'server' || r.bot || r.id !== myPid ? 1 : 0,
  }));
  void roster;
  await db.putMatches(rows);
}

export async function unsyncedFor(name: string): Promise<StoredMatch[]> {
  const n = normalizeName(name);
  return (await db.allMatches()).filter((m) => m.synced === 0 && !m.bot && normalizeName(m.name) === n);
}
export const toRecord = (m: StoredMatch): MatchRecord => ({ matchId: m.matchId, mode: m.mode, name: m.name, rank: m.rank, pts: m.pts, time: m.time, team: m.team, win: m.win, playedAt: m.playedAt });

export async function localLeaderboard(): Promise<LeaderboardEntry[]> {
  const agg = new Map<string, LeaderboardEntry>();
  for (const m of await db.allMatches()) {
    const k = normalizeName(m.name);
    const e = agg.get(k) ?? { name: m.name, pts: 0, wins: 0, races: 0 };
    e.pts += m.pts; e.races++; if (m.win) e.wins++;
    agg.set(k, e);
  }
  return [...agg.values()].sort((a, b) => b.pts - a.pts);
}
export async function myTotals(name: string): Promise<{ pts: number; races: number }> {
  const n = normalizeName(name); let pts = 0, races = 0;
  for (const m of await db.allMatches()) if (!m.bot && normalizeName(m.name) === n) { pts += m.pts; races++; }
  return { pts, races };
}

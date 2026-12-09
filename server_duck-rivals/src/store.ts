import { normalizeName, RANK_POINTS } from '@duck-rivals/lib-game-core';
import type { LeaderboardEntry, MatchRecord, RaceResult } from '@duck-rivals/lib-game-core';

/**
 * Tầng lưu trữ. Hiện tại là bộ nhớ (mất khi restart server).
 * Giao diện này là chỗ cắm Redis (tên đang giữ + leaderboard ZSET) và MySQL (kết quả bền vững) sau này.
 */
export interface Store {
  /** Chiếm tên nguyên tử (tương đương SET NX): trả true nếu tên trống hoặc đã thuộc về chính sid này. */
  claimName(name: string, sid: string): boolean;
  /** Ghi kết quả một ván do server tự tính (chỉ người thật). Idempotent theo (matchId, tên). */
  recordRace(result: RaceResult): void;
  /** Nhận bản ghi từ client standalone. Idempotent theo (matchId, tên). */
  recordMatches(matches: MatchRecord[]): { accepted: number; duplicates: number };
  leaderboard(limit: number): LeaderboardEntry[];
}

export class MemoryStore implements Store {
  private names = new Map<string, string>();
  private seen = new Set<string>();
  private board = new Map<string, LeaderboardEntry>();

  claimName(name: string, sid: string) {
    const n = normalizeName(name);
    const owner = this.names.get(n);
    if (owner && owner !== sid) return false;
    this.names.set(n, sid);
    return true;
  }
  private add(m: MatchRecord): boolean {
    const key = `${m.matchId}|${normalizeName(m.name)}`;
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    const n = normalizeName(m.name);
    const e = this.board.get(n) ?? { name: m.name, pts: 0, wins: 0, races: 0 };
    e.pts += m.pts; e.races += 1; if (m.win) e.wins += 1;
    this.board.set(n, e);
    return true;
  }
  recordRace(r: RaceResult) {
    for (const row of r.order) {
      if (row.bot) continue;
      this.add({ matchId: r.raceId, mode: r.mode, name: row.name, rank: row.rank, pts: row.pts, time: row.time, team: row.team, win: r.mode === 'solo' ? row.rank === 1 : row.team === r.winner, playedAt: Date.now() });
    }
  }
  recordMatches(matches: MatchRecord[]) {
    let accepted = 0, duplicates = 0;
    for (const m of matches) (this.add(m) ? accepted++ : duplicates++);
    return { accepted, duplicates };
  }
  leaderboard(limit: number) {
    return [...this.board.values()].sort((a, b) => b.pts - a.pts).slice(0, limit);
  }
}

/** Kiểm tra bản ghi đến từ client: server không tin dữ liệu standalone một cách mù quáng. */
export function isValidMatch(m: unknown): m is MatchRecord {
  if (!m || typeof m !== 'object') return false;
  const r = m as Record<string, unknown>;
  const rank = r.rank as number;
  return typeof r.matchId === 'string' && r.matchId.length > 0 && r.matchId.length < 64
    && (r.mode === 'solo' || r.mode === 'team') && typeof r.name === 'string'
    && Number.isInteger(rank) && rank >= 1 && rank <= RANK_POINTS.length && r.pts === RANK_POINTS[rank - 1]
    && typeof r.time === 'number' && r.time > 0 && r.time < 600 && typeof r.win === 'boolean' && typeof r.playedAt === 'number'
    && (r.team === undefined || r.team === 'A' || r.team === 'B');
}

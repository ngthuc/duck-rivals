import type { GameEvent, PlayerSnap, Snapshot } from '@duck-rivals/lib-game-core';

export interface Sample { rt: number; pl: Record<number, PlayerSnap>; latest: Snapshot }
const INTERP_DELAY = 90;

/** Bộ đệm snapshot + nội suy: client vẽ "quá khứ ~90ms" để chuyển động mượt dù mạng giật. */
export class NetBuffer {
  snaps: Snapshot[] = [];
  latest: Snapshot | null = null;
  pending: GameEvent[] = [];
  logs: string[] = [];
  private off: number | null = null;
  private lastTick = 0;

  push(s: Snapshot) {
    if (s.tick <= this.lastTick) return;
    this.lastTick = s.tick;
    const o = performance.now() - s.t;
    this.off = this.off == null ? o : this.off * 0.98 + o * 0.02;
    this.latest = s;
    this.snaps.push(s); if (this.snaps.length > 40) this.snaps.shift();
    s.ev.forEach((e) => this.pending.push(e));
    s.log.forEach((l) => this.logs.push(l));
  }

  sample(now: number): Sample | null {
    const L = this.snaps;
    if (!L.length || this.off == null) return null;
    const rt = now - this.off - INTERP_DELAY;
    let a = L[0]!, b = L[0]!;
    for (let i = L.length - 1; i >= 0; i--) if (L[i]!.t <= rt) { a = L[i]!; b = L[i + 1] ?? L[i]!; break; }
    const f = b.t > a.t ? Math.min(1, Math.max(0, (rt - a.t) / (b.t - a.t))) : 0;
    const pl: Record<number, PlayerSnap> = {};
    const last = L[L.length - 1]!;
    for (const pb of b.players) {
      const pa = a.players.find((p) => p.id === pb.id) ?? pb;
      let s = pa.s + (pb.s - pa.s) * f;
      if (b === last && rt > b.t) s += pb.v * Math.min(0.12, (rt - b.t) / 1000); // ngoại suy ngắn khi thiếu snapshot
      pl[pb.id] = { ...pb, s, x: pa.x + (pb.x - pa.x) * f };
    }
    return { rt, pl, latest: this.latest! };
  }
}

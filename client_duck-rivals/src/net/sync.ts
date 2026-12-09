import type { SyncRequest, SyncResponse } from '@duck-rivals/lib-game-core';
import { db } from '../storage/db';
import { toRecord, unsyncedFor } from '../storage/repo';
import { markLost, ping, SERVER_URL } from './connectivity';
import type { PingReason } from './connectivity';

export type SyncOutcome =
  | { status: 'ok'; accepted: number; duplicates: number }
  | { status: 'nothing' }
  | { status: 'offline'; pending: number }
  | { status: 'name_taken'; pending: number };

/** Ping → đẩy các trận chưa đồng bộ lên server (idempotent theo matchId). */
export async function syncNow(sid: string, name: string, reason: Extract<PingReason, 'sync' | 'manual'>): Promise<SyncOutcome> {
  const pendingRows = await unsyncedFor(name);
  const online = await ping(reason);
  if (!online || !SERVER_URL) return { status: 'offline', pending: pendingRows.length };
  if (!pendingRows.length) return { status: 'nothing' };
  try {
    const body: SyncRequest = { sid, name, matches: pendingRows.map(toRecord) };
    const r = await fetch(`${SERVER_URL}/sync`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = (await r.json()) as SyncResponse;
    if (j.ok) { await db.markSynced(pendingRows.map((m) => m.key)); return { status: 'ok', accepted: j.accepted, duplicates: j.duplicates }; }
    if (j.error === 'name_taken') return { status: 'name_taken', pending: pendingRows.length };
    return { status: 'offline', pending: pendingRows.length };
  } catch {
    markLost(reason);
    return { status: 'offline', pending: pendingRows.length };
  }
}

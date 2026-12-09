import { createStore } from '../hooks/useStore';

export type PingReason = 'startup' | 'sync' | 'manual';
export type Badge = { kind: 'lost' | 'back'; id: number } | null;
export interface ConnState { mode: 'online' | 'standalone'; badge: Badge }

const HOUR = 60 * 60 * 1000;
const BADGE_MS = 5000;
const PING_TIMEOUT_MS = 2500;

const raw = (import.meta.env.VITE_SERVER_URL ?? '').trim().replace(/\/+$/, '');
/** Không cấu hình server (vd. bản GitHub Pages chưa có server) → luôn standalone, hoàn toàn im lặng. */
export const SERVER_URL: string | null = raw || null;
export const wsUrl = () => (SERVER_URL ? SERVER_URL.replace(/^http/, 'ws') + '/ws' : null);

export const connectivity = createStore<ConnState>({ mode: 'standalone', badge: null });

let lostFlag = false;        // lần ping gần nhất thất bại
let lastLostBadgeAt = 0;     // lần cuối đã hiện badge "mất kết nối"
let badgeSeq = 0;
let badgeTimer: ReturnType<typeof setTimeout> | undefined;

function showBadge(kind: 'lost' | 'back') {
  clearTimeout(badgeTimer);
  const id = ++badgeSeq;
  connectivity.set({ badge: { kind, id } });
  badgeTimer = setTimeout(() => { if (connectivity.get().badge?.id === id) connectivity.set({ badge: null }); }, BADGE_MS);
}

/** Báo mất kết nối. Badge vàng chỉ hiện 1 lần / giờ truy cập liên tục; ping thủ công (user chủ động) luôn hiện. */
export function markLost(reason: PingReason | 'match') {
  connectivity.set({ mode: 'standalone' });
  const first = !lostFlag;
  lostFlag = true;
  const now = Date.now();
  if (reason === 'manual' || now - lastLostBadgeAt >= HOUR || (first && lastLostBadgeAt === 0)) {
    lastLostBadgeAt = now;
    showBadge('lost');
  }
}
function markOnline() {
  connectivity.set({ mode: 'online' });
  if (lostFlag) { lostFlag = false; lastLostBadgeAt = 0; showBadge('back'); } // kết nối lại → badge xanh, và cho phép báo mất lần sau
}

/** Ping thử server. CHỈ được gọi ở 3 trường hợp: khởi động, đồng bộ sau trận, đồng bộ thủ công. */
export async function ping(reason: PingReason): Promise<boolean> {
  if (!SERVER_URL) { connectivity.set({ mode: 'standalone' }); return false; }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), PING_TIMEOUT_MS);
  try {
    const r = await fetch(`${SERVER_URL}/ping`, { signal: ctl.signal, cache: 'no-store' });
    const j = (await r.json()) as { ok?: boolean };
    if (!r.ok || !j.ok) throw new Error('bad ping');
    markOnline();
    return true;
  } catch {
    markLost(reason);
    return false;
  } finally { clearTimeout(timer); }
}

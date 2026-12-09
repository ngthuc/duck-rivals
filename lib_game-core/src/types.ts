import type { CHAR_IDS, KART_IDS } from './constants.js';

export type Mode = 'solo' | 'team';
export type TeamId = 'A' | 'B';
export type CharId = (typeof CHAR_IDS)[number];
export type KartId = (typeof KART_IDS)[number];
export type RoomState = 'WAITING' | 'COUNTDOWN' | 'RUNNING' | 'FINISHED' | 'SETTLED';
/** Chướng ngại: rock/crate/duckie = va chạm; peel (vỏ chuối) / husk (râu bắp) = gây trơn, xoay xe 3 vòng. */
export type ObstacleType = 'peel' | 'husk' | 'rock' | 'crate' | 'duckie';
/** Vật phẩm tăng tốc: chuối, bắp (bắp mạnh và lâu hơn). */
export type PickupKind = 'banana' | 'corn';
export interface Pickup { id: number; s: number; lane: number; kind: PickupKind }

export interface Cosmetics { char: CharId; kart: KartId }
export interface Obstacle { id: number; s: number; lane: number; type: ObstacleType }

export interface RosterEntry { id: number; name: string; team?: TeamId; bot: boolean; cfg: Cosmetics }
export interface PlayerSnap {
  id: number; s: number; x: number; v: number;
  st: 0 | 1; fin: 0 | 1; dash: 0 | 1; rank: number;
  /** 1 = đang tăng tốc nhờ vật phẩm. */
  bo: 0 | 1;
  /** Đang trượt: phần thời gian trượt còn lại 0..1 (0 = không trượt). Client xoay xe 3 vòng theo giá trị này. */
  sl: number;
}

export type GameEvent =
  | { k: 'hit'; id: number; type: ObstacleType; s: number; x: number; t: number }
  | { k: 'bump'; a: number; v: number; s: number; x: number; strong: boolean; t: number }
  | { k: 'pickup'; id: number; item: number; kind: PickupKind; s: number; x: number; t: number }
  | { k: 'dash'; id: number; t: number }
  | { k: 'finish'; id: number; rank: number; t: number };

export interface ResultRow { id: number; name: string; rank: number; time: number; pts: number; dnf: boolean; team?: TeamId; bot: boolean }
export interface RaceResult {
  raceId: string; mode: Mode; order: ResultRow[]; hash: string;
  teams?: Record<TeamId, number>; winner?: TeamId;
}

/** Snapshot server → client mỗi tick. */
export interface Snapshot {
  tick: number; t: number; state: RoomState; cd: number; rt: number; mode: Mode;
  players: PlayerSnap[]; roster: RosterEntry[]; ev: GameEvent[]; log: string[];
  result: RaceResult | null;
  /** Nút buff đội: bf = giây còn lại của đợt đang mở (0 = đóng), bn = giây tới đợt mở kế tiếp. */
  bf: number; bn: number;
}

/** Ý định của client – server không tin bất cứ thứ gì khác (vị trí, tốc độ…). */
export type InputMsg =
  | { k: 'lane'; d: -1 | 1 }
  | { k: 'dash' }
  | { k: 'team'; t: TeamId };

/** Bản ghi một trận của một người chơi – dùng để lưu IndexedDB và đồng bộ lên server. */
export interface MatchRecord {
  matchId: string; mode: Mode; name: string; rank: number; pts: number; time: number;
  team?: TeamId; win: boolean; playedAt: number;
}

export interface SyncRequest { sid: string; name: string; matches: MatchRecord[] }
export type SyncResponse =
  | { ok: true; accepted: number; duplicates: number }
  | { ok: false; error: 'name_taken' | 'bad_request' };

export interface LeaderboardEntry { name: string; pts: number; wins: number; races: number }

/** Giao thức WebSocket. */
export type ClientMsg =
  | { t: 'hello'; sid: string; name: string }
  | { t: 'join'; mode: Mode; cfg: Cosmetics }
  | { t: 'input'; m: InputMsg };
export type ServerMsg =
  | { t: 'hello_ok' }
  | { t: 'name_taken' }
  | { t: 'joined'; pid: number; obstacles: Obstacle[]; pickups: Pickup[] }
  | { t: 'snap'; s: Snapshot }
  | { t: 'error'; msg: string };
